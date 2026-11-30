-- TRUVO Workspace: Attendance module table and RLS policies (additive, non-destructive).
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  work_date date not null default current_date,
  clock_in_at timestamptz not null default now(),
  clock_out_at timestamptz,
  break_started_at timestamptz,
  break_minutes integer not null default 0,
  worked_minutes integer not null default 0,
  status text not null default 'present' check (status in ('present','late','half_day','remote','absent','on_leave')),
  is_late boolean not null default false,
  timezone text not null default 'Asia/Colombo',
  notes text,
  correction_note text,
  approval_status text not null default 'approved' check (approval_status in ('approved','pending_correction','rejected')),
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id, work_date)
);

create trigger set_attendance_records_updated_at
  before update on public.attendance_records
  for each row execute procedure public.set_updated_at();

grant select, insert, update, delete on public.attendance_records to authenticated;
revoke all on public.attendance_records from anon;

alter table public.attendance_records enable row level security;

create policy "attendance read own or internal org" on public.attendance_records
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_internal_org_member(organization_id));

create policy "attendance insert own" on public.attendance_records
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_internal_org_member(organization_id));

create policy "attendance update own or manager" on public.attendance_records
  for update to authenticated
  using (
    (user_id = (select auth.uid()) and public.is_internal_org_member(organization_id))
    or public.has_org_role(organization_id, array['owner','admin','department_manager','project_manager'])
  )
  with check (
    (user_id = (select auth.uid()) and public.is_internal_org_member(organization_id))
    or public.has_org_role(organization_id, array['owner','admin','department_manager','project_manager'])
  );

create policy "attendance delete admins" on public.attendance_records
  for delete to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']));

create index if not exists idx_attendance_org_date on public.attendance_records(organization_id, work_date desc);
create index if not exists idx_attendance_user_date on public.attendance_records(user_id, work_date desc);

notify pgrst, 'reload schema';
