-- TRUVO Workspace: Forward-only Security, Authorization & Performance Hardening Migration
-- Purely additive (zero destructive statements, zero dropped tables or policies).

-- 1. Attendance update guard: prevent non-managers from self-approving or altering ownership
create or replace function public.guard_attendance_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_mgr boolean;
begin
  if current_user in ('postgres', 'service_role') or (select auth.uid()) is null then
    return new;
  end if;

  if new.organization_id is distinct from old.organization_id or new.user_id is distinct from old.user_id then
    raise exception 'Cannot reassign attendance ownership.';
  end if;

  is_mgr := public.has_org_role(
    old.organization_id,
    array['owner', 'admin', 'department_manager', 'project_manager']
  );

  if not is_mgr then
    if new.approval_status is distinct from old.approval_status
       and new.approval_status in ('approved', 'rejected') then
      raise exception 'Only managers can approve or reject attendance corrections.';
    end if;
    if new.approved_by is distinct from old.approved_by then
      raise exception 'Only managers can set attendance approver.';
    end if;
    if old.clock_out_at is not null and (
      new.clock_in_at is distinct from old.clock_in_at
      or new.clock_out_at is distinct from old.clock_out_at
      or new.worked_minutes is distinct from old.worked_minutes
    ) then
      raise exception 'Completed attendance shifts require manager correction approval.';
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_guard_attendance_update
  before update on public.attendance_records
  for each row execute procedure public.guard_attendance_update();

-- 2. Time entries update guard: prevent non-managers from approving timesheets or editing others' entries
create or replace function public.guard_time_entry_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_mgr boolean;
begin
  if current_user in ('postgres', 'service_role') or (select auth.uid()) is null then
    return new;
  end if;

  if new.organization_id is distinct from old.organization_id or new.user_id is distinct from old.user_id then
    raise exception 'Cannot reassign time entry ownership.';
  end if;

  is_mgr := public.has_org_role(
    old.organization_id,
    array['owner', 'admin', 'department_manager', 'project_manager']
  );

  if not is_mgr then
    if old.user_id <> (select auth.uid()) then
      raise exception 'You can only modify your own time entries.';
    end if;
    if new.approval_status is distinct from old.approval_status then
      raise exception 'Only managers can change timesheet approval status.';
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_guard_time_entry_update
  before update on public.time_entries
  for each row execute procedure public.guard_time_entry_update();

-- 3. Leave requests update guard: prevent employees from approving/rejecting leave requests
create or replace function public.guard_leave_request_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_mgr boolean;
begin
  if current_user in ('postgres', 'service_role') or (select auth.uid()) is null then
    return new;
  end if;

  if new.organization_id is distinct from old.organization_id or new.user_id is distinct from old.user_id then
    raise exception 'Cannot reassign leave request ownership.';
  end if;

  is_mgr := public.has_org_role(
    old.organization_id,
    array['owner', 'admin', 'department_manager', 'project_manager']
  );

  if not is_mgr then
    if old.user_id <> (select auth.uid()) then
      raise exception 'You can only update your own leave requests.';
    end if;
    if new.status is distinct from old.status or new.approved_by is distinct from old.approved_by then
      raise exception 'Only managers can approve or reject leave requests.';
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_guard_leave_request_update
  before update on public.leave_requests
  for each row execute procedure public.guard_leave_request_update();

-- 4. Client requests tenant consistency guard: client_id must belong to organization_id
create or replace function public.guard_client_request_org()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  client_org uuid;
begin
  select c.organization_id into client_org
  from public.clients c
  where c.id = new.client_id;

  if client_org is null or client_org <> new.organization_id then
    raise exception 'Client request organization mismatch.';
  end if;

  return new;
end;
$$;

create trigger trg_guard_client_request_org
  before insert or update on public.client_requests
  for each row execute procedure public.guard_client_request_org();

-- 5. Creative approvals client update guard: restrict client users to review decision fields only
create or replace function public.guard_creative_approval_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'service_role') or (select auth.uid()) is null then
    return new;
  end if;

  if not public.is_internal_org_member(old.organization_id) then
    if new.organization_id is distinct from old.organization_id
       or new.client_id is distinct from old.client_id
       or new.project_id is distinct from old.project_id
       or new.title is distinct from old.title
       or new.asset_url is distinct from old.asset_url then
      raise exception 'Clients can only submit review decisions and feedback.';
    end if;
    if new.status not in ('approved', 'revision_requested') then
      raise exception 'Clients can only approve or request revisions.';
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_guard_creative_approval_update
  before update on public.creative_approvals
  for each row execute procedure public.guard_creative_approval_update();

-- 6. Notifications update guard: non-admins can only mark their own notifications read
create or replace function public.guard_notification_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'service_role') or (select auth.uid()) is null then
    return new;
  end if;

  if old.user_id <> (select auth.uid())
     and not public.has_org_role(old.organization_id, array['owner', 'admin']) then
    raise exception 'You can only update your own notifications.';
  end if;

  return new;
end;
$$;

create trigger trg_guard_notification_update
  before update on public.notifications
  for each row execute procedure public.guard_notification_update();

-- 7. Justified covering indexes for hot dashboard, search, and operational queries
create index if not exists idx_projects_org_status on public.projects(organization_id, status);
create index if not exists idx_projects_client on public.projects(client_id);
create index if not exists idx_tasks_org_assignee_status on public.tasks(organization_id, assignee_id, status);
create index if not exists idx_tasks_org_due_date on public.tasks(organization_id, due_date);
create index if not exists idx_time_entries_org_work_date on public.time_entries(organization_id, work_date desc);
create index if not exists idx_time_entries_project on public.time_entries(project_id);
create index if not exists idx_invoices_org_status on public.invoices(organization_id, status);
create index if not exists idx_expenses_org_project on public.expenses(organization_id, project_id);
create index if not exists idx_notifications_org_user_created on public.notifications(organization_id, user_id, created_at desc);
create index if not exists idx_activity_logs_org_created on public.activity_logs(organization_id, created_at desc);
create index if not exists idx_creative_approvals_org_status on public.creative_approvals(organization_id, status);
create index if not exists idx_milestones_project on public.milestones(project_id);
create index if not exists idx_leave_requests_org_dates on public.leave_requests(organization_id, start_date, end_date);

notify pgrst, 'reload schema';
