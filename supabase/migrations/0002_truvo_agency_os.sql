-- TRUVO Agency OS: Phase 2 additive schema expansion (non-destructive).
-- Preserves all existing tables, rows, organizations, and memberships.

-- 1. Departments
create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  description text,
  lead_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, name)
);

-- 2. Extend existing tables safely
alter table public.profiles
  add column if not exists job_title text,
  add column if not exists department_id uuid references public.departments(id) on delete set null,
  add column if not exists skills text[] not null default '{}',
  add column if not exists hourly_rate numeric(10,2),
  add column if not exists availability_status text not null default 'available',
  add column if not exists weekly_capacity_hours numeric(5,2) not null default 40;

alter table public.clients
  add column if not exists logo_url text,
  add column if not exists address text,
  add column if not exists account_manager_id uuid references public.profiles(id) on delete set null,
  add column if not exists contract_value numeric(14,2),
  add column if not exists contract_start date,
  add column if not exists contract_end date;

alter table public.projects
  add column if not exists department_id uuid references public.departments(id) on delete set null,
  add column if not exists archived boolean not null default false;

alter table public.tasks
  add column if not exists tags text[] not null default '{}',
  add column if not exists recurring_rule text,
  add column if not exists depends_on_task_id uuid references public.tasks(id) on delete set null,
  add column if not exists position integer not null default 0;

alter table public.campaigns
  add column if not exists target_audience text,
  add column if not exists strategy text,
  add column if not exists channels text[] not null default '{}',
  add column if not exists kpis jsonb not null default '{}'::jsonb,
  add column if not exists progress integer not null default 0,
  add column if not exists assigned_to uuid references public.profiles(id) on delete set null;

alter table public.creative_approvals
  add column if not exists version integer not null default 1,
  add column if not exists client_id uuid references public.clients(id) on delete set null,
  add column if not exists content_type text,
  add column if not exists approved_at timestamptz;

alter table public.project_files
  add column if not exists client_id uuid references public.clients(id) on delete set null,
  add column if not exists department_id uuid references public.departments(id) on delete set null,
  add column if not exists folder text not null default 'general',
  add column if not exists tags text[] not null default '{}',
  add column if not exists version integer not null default 1,
  add column if not exists is_approved_asset boolean not null default false;

alter table public.time_entries
  add column if not exists project_id uuid references public.projects(id) on delete set null,
  add column if not exists started_at timestamptz,
  add column if not exists ended_at timestamptz,
  add column if not exists is_running boolean not null default false,
  add column if not exists approval_status text not null default 'pending';

alter table public.invoices
  add column if not exists project_id uuid references public.projects(id) on delete set null,
  add column if not exists tax_rate numeric(5,2) not null default 0,
  add column if not exists discount_amount numeric(14,2) not null default 0,
  add column if not exists notes text;

alter table public.expenses
  add column if not exists project_id uuid references public.projects(id) on delete set null,
  add column if not exists vendor text;

alter table public.calendar_events
  add column if not exists client_id uuid references public.clients(id) on delete set null,
  add column if not exists project_id uuid references public.projects(id) on delete set null,
  add column if not exists recurring_rule text;

alter table public.automations
  add column if not exists conditions jsonb not null default '{}'::jsonb;

-- 3. New Agency OS tables
create table if not exists public.client_contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null,
  role text,
  email text,
  phone text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.client_services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null,
  description text,
  billing_type text not null default 'retainer' check (billing_type in ('retainer','project','hourly','one_time')),
  monthly_fee numeric(14,2) not null default 0,
  currency text not null default 'LKR',
  status text not null default 'active' check (status in ('active','paused','pending_renewal','completed','cancelled')),
  start_date date,
  end_date date,
  renewal_date date,
  deliverables_summary text,
  additional_charges numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.client_communications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  channel text not null default 'email',
  subject text not null,
  summary text not null,
  logged_by uuid references public.profiles(id) on delete set null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_role text not null default 'contributor',
  created_at timestamptz not null default now(),
  unique (project_id, user_id)
);

create table if not exists public.project_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  description text,
  default_tasks jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.task_checklists (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  title text not null,
  completed boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.content_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  title text not null,
  content_type text not null default 'social_post',
  platform text not null default 'instagram',
  caption text,
  hashtags text,
  description text,
  asset_url text,
  status text not null default 'draft',
  publish_date date,
  designer_id uuid references public.profiles(id) on delete set null,
  copywriter_id uuid references public.profiles(id) on delete set null,
  version integer not null default 1,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.approval_revisions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  approval_id uuid not null references public.creative_approvals(id) on delete cascade,
  version integer not null default 1,
  asset_url text,
  notes text,
  decision text not null default 'submitted',
  decided_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  leave_type text not null default 'annual',
  start_date date not null,
  end_date date not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reason text,
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null,
  quantity numeric(10,2) not null default 1,
  unit_price numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount numeric(14,2) not null,
  currency text not null default 'LKR',
  payment_method text not null default 'bank_transfer',
  reference text,
  paid_at date not null default current_date,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  automation_id uuid references public.automations(id) on delete set null,
  trigger_event text not null,
  status text not null default 'success' check (status in ('success','failed','skipped')),
  summary text,
  error_message text,
  executed_at timestamptz not null default now()
);

create table if not exists public.knowledge_articles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  category text not null default 'sop',
  content text not null,
  tags text[] not null default '{}',
  author_id uuid references public.profiles(id) on delete set null,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'New Conversation',
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  provider text not null,
  name text not null,
  category text not null default 'analytics',
  status text not null default 'disconnected' check (status in ('disconnected','configured','connected','error')),
  config jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (organization_id, provider)
);

create table if not exists public.client_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  submitted_by uuid references public.profiles(id) on delete set null,
  title text not null,
  description text not null,
  priority text not null default 'medium',
  status text not null default 'submitted' check (status in ('submitted','reviewing','accepted','in_progress','completed','declined')),
  created_at timestamptz not null default now()
);

-- Updated-at triggers on new tables with updated_at
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['content_items','knowledge_articles','ai_conversations'] LOOP
    EXECUTE format('create trigger set_%I_updated_at before update on public.%I for each row execute procedure public.set_updated_at()', t, t);
  END LOOP;
END $$;

-- Grants for authenticated role only (revoke anon)
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- Enable RLS on all new tables
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['departments','client_contacts','client_services','client_communications','project_members','project_templates','task_checklists','content_items','approval_revisions','leave_requests','invoice_items','payments','automation_runs','knowledge_articles','ai_conversations','integrations','client_requests'] LOOP
    EXECUTE format('alter table public.%I enable row level security', t);
  END LOOP;
END $$;

-- Standard internal agency CRUD policies for new operational tables
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['departments','client_contacts','client_services','client_communications','project_members','project_templates','task_checklists','content_items','approval_revisions','leave_requests','automation_runs','knowledge_articles','client_requests'] LOOP
    EXECUTE format('create policy "%I read org" on public.%I for select to authenticated using (public.is_internal_org_member(organization_id))', t, t);
    EXECUTE format('create policy "%I insert org" on public.%I for insert to authenticated with check (public.is_internal_org_member(organization_id))', t, t);
    EXECUTE format('create policy "%I update org" on public.%I for update to authenticated using (public.is_internal_org_member(organization_id)) with check (public.is_internal_org_member(organization_id))', t, t);
    EXECUTE format('create policy "%I delete admins" on public.%I for delete to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'']))', t, t);
  END LOOP;
END $$;

-- Finance-restricted policies for invoice_items and payments
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['invoice_items','payments'] LOOP
    EXECUTE format('create policy "%I finance read" on public.%I for select to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'',''finance_manager'']))', t, t);
    EXECUTE format('create policy "%I finance insert" on public.%I for insert to authenticated with check (public.has_org_role(organization_id, array[''owner'',''admin'',''finance_manager'']))', t, t);
    EXECUTE format('create policy "%I finance update" on public.%I for update to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'',''finance_manager''])) with check (public.has_org_role(organization_id, array[''owner'',''admin'',''finance_manager'']))', t, t);
    EXECUTE format('create policy "%I finance delete" on public.%I for delete to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'']))', t, t);
  END LOOP;
END $$;

-- Integrations: readable by internal org members, manageable by owner/admin
create policy "integrations read org" on public.integrations
  for select to authenticated
  using (public.is_internal_org_member(organization_id));
create policy "integrations insert admins" on public.integrations
  for insert to authenticated
  with check (public.has_org_role(organization_id, array['owner','admin']));
create policy "integrations update admins" on public.integrations
  for update to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']))
  with check (public.has_org_role(organization_id, array['owner','admin']));
create policy "integrations delete admins" on public.integrations
  for delete to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']));

-- AI conversations: strictly user-private within their organization
create policy "ai conversations read own" on public.ai_conversations
  for select to authenticated
  using (user_id = (select auth.uid()) and public.is_org_member(organization_id));
create policy "ai conversations insert own" on public.ai_conversations
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_org_member(organization_id));
create policy "ai conversations update own" on public.ai_conversations
  for update to authenticated
  using (user_id = (select auth.uid()) and public.is_org_member(organization_id))
  with check (user_id = (select auth.uid()) and public.is_org_member(organization_id));
create policy "ai conversations delete own" on public.ai_conversations
  for delete to authenticated
  using (user_id = (select auth.uid()) and public.is_org_member(organization_id));

-- Client portal isolated access policies (clients see ONLY their own linked client_id records)
create policy "client requests client read" on public.client_requests
  for select to authenticated
  using (public.is_client_user(client_id));
create policy "client requests client insert" on public.client_requests
  for insert to authenticated
  with check (public.is_client_user(client_id) and submitted_by = (select auth.uid()));

create policy "approvals client read" on public.creative_approvals
  for select to authenticated
  using (
    (client_id is not null and public.is_client_user(client_id))
    or exists(
      select 1 from public.projects p
      where p.id = creative_approvals.project_id
        and p.client_id is not null
        and public.is_client_user(p.client_id)
    )
  );

create policy "approvals client review update" on public.creative_approvals
  for update to authenticated
  using (
    (client_id is not null and public.is_client_user(client_id))
    or exists(
      select 1 from public.projects p
      where p.id = creative_approvals.project_id
        and p.client_id is not null
        and public.is_client_user(p.client_id)
    )
  )
  with check (
    (client_id is not null and public.is_client_user(client_id))
    or exists(
      select 1 from public.projects p
      where p.id = creative_approvals.project_id
        and p.client_id is not null
        and public.is_client_user(p.client_id)
    )
  );

create policy "invoices client read" on public.invoices
  for select to authenticated
  using (client_id is not null and public.is_client_user(client_id));

create policy "payments client read" on public.payments
  for select to authenticated
  using (
    exists(
      select 1 from public.invoices i
      where i.id = payments.invoice_id
        and i.client_id is not null
        and public.is_client_user(i.client_id)
    )
  );

create policy "project files client read" on public.project_files
  for select to authenticated
  using (
    (client_id is not null and public.is_client_user(client_id))
    or exists(
      select 1 from public.projects p
      where p.id = project_files.project_id
        and p.client_id is not null
        and public.is_client_user(p.client_id)
    )
  );

-- Performance indexes for new tables and key lookups
create index if not exists idx_departments_org on public.departments(organization_id);
create index if not exists idx_client_contacts_client on public.client_contacts(client_id);
create index if not exists idx_client_services_client on public.client_services(client_id, status);
create index if not exists idx_client_comms_client on public.client_communications(client_id, occurred_at desc);
create index if not exists idx_project_members_project on public.project_members(project_id);
create index if not exists idx_task_checklists_task on public.task_checklists(task_id, position);
create index if not exists idx_content_items_org_pub on public.content_items(organization_id, publish_date);
create index if not exists idx_approval_revisions_app on public.approval_revisions(approval_id, version desc);
create index if not exists idx_leave_requests_org on public.leave_requests(organization_id, start_date);
create index if not exists idx_invoice_items_inv on public.invoice_items(invoice_id);
create index if not exists idx_payments_inv on public.payments(invoice_id, paid_at desc);
create index if not exists idx_automation_runs_org on public.automation_runs(organization_id, executed_at desc);
create index if not exists idx_knowledge_articles_org on public.knowledge_articles(organization_id, category);
create index if not exists idx_ai_conversations_user on public.ai_conversations(user_id, updated_at desc);
create index if not exists idx_client_requests_client on public.client_requests(client_id, created_at desc);
create index if not exists idx_memberships_user on public.memberships(user_id);
create index if not exists idx_tasks_project on public.tasks(project_id, status);
create index if not exists idx_time_entries_user_date on public.time_entries(user_id, work_date desc);

notify pgrst, 'reload schema';
