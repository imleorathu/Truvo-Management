-- TRUVO Agency OS: multi-tenant schema and hardened RLS.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  owner_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','project_manager','department_manager','account_manager','finance_manager','member','freelancer','client')),
  department text,
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create or replace function public.is_org_member(org_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.memberships m
    where m.organization_id = org_id and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_internal_org_member(org_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.memberships m
    where m.organization_id = org_id
      and m.user_id = (select auth.uid())
      and m.role <> 'client'
  );
$$;

create or replace function public.has_org_role(org_id uuid, allowed_roles text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.memberships m
    where m.organization_id = org_id
      and m.user_id = (select auth.uid())
      and m.role = any(allowed_roles)
  );
$$;

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  company text,
  email text,
  phone text,
  industry text,
  status text not null default 'prospect',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.client_users (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (client_id, user_id)
);

create table if not exists public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('admin','project_manager','department_manager','account_manager','finance_manager','member','freelancer','client')),
  token_hash text not null unique,
  client_id uuid references public.clients(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create or replace function public.is_client_user(target_client_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.client_users cu
    where cu.client_id = target_client_id and cu.user_id = (select auth.uid())
  );
$$;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  title text not null,
  description text,
  status text not null default 'planning',
  priority text not null default 'medium',
  manager_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  start_date date,
  due_date date,
  budget numeric(14,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  due_date date,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  parent_task_id uuid references public.tasks(id) on delete set null,
  title text not null,
  description text,
  status text not null default 'todo',
  priority text not null default 'medium',
  assignee_id uuid references public.profiles(id) on delete set null,
  reviewer_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  start_date date,
  due_date date,
  estimated_hours numeric(8,2),
  actual_hours numeric(8,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  name text not null,
  objective text,
  channel text,
  status text not null default 'planning',
  start_date date,
  end_date date,
  budget numeric(14,2),
  created_at timestamptz not null default now()
);

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  event_type text not null default 'internal',
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.creative_assets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  asset_type text,
  asset_url text,
  status text not null default 'draft',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.creative_approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  asset_url text,
  status text not null default 'pending_internal',
  feedback text,
  reviewer_id uuid references public.profiles(id) on delete set null,
  submitted_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  file_name text not null,
  storage_path text not null,
  mime_type text,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.time_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null,
  description text,
  duration_minutes integer not null default 0,
  billable boolean not null default true,
  work_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  invoice_number text not null,
  amount numeric(14,2) not null,
  currency text not null default 'LKR',
  status text not null default 'draft',
  due_date date,
  issued_at date,
  created_at timestamptz not null default now(),
  unique (organization_id, invoice_number)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  category text not null,
  description text not null,
  amount numeric(14,2) not null,
  currency text not null default 'LKR',
  incurred_on date not null default current_date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.automations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  trigger_event text not null,
  action_type text not null,
  enabled boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  user_id uuid references public.profiles(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  summary text,
  created_at timestamptz not null default now()
);

-- Signup bootstrap: each new user joins an invited workspace or creates a new workspace as owner.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare
  new_org_id uuid;
  org_name text;
  org_slug text;
  invite_row public.workspace_invites%rowtype;
  invite_token text;
begin
  insert into public.profiles(id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', 'TRUVO User'))
  on conflict (id) do nothing;

  invite_token := new.raw_user_meta_data->>'invite_token';
  if invite_token is not null and invite_token <> '' then
    select * into invite_row
    from public.workspace_invites
    where token_hash = encode(extensions.digest(invite_token, 'sha256'), 'hex')
      and lower(email) = lower(new.email)
      and accepted_at is null
      and expires_at > now()
    limit 1;

    if not found then
      raise exception 'Invalid, expired, or email-mismatched workspace invitation.';
    end if;

    insert into public.memberships(organization_id, user_id, role)
    values (invite_row.organization_id, new.id, invite_row.role);

    if invite_row.client_id is not null then
      insert into public.client_users(organization_id, client_id, user_id)
      values (invite_row.organization_id, invite_row.client_id, new.id);
    end if;

    update public.workspace_invites set accepted_at = now() where id = invite_row.id;
    return new;
  end if;

  org_name := coalesce(nullif(new.raw_user_meta_data->>'organization_name', ''), 'TRUVO Workspace');
  org_slug := lower(regexp_replace(org_name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(replace(new.id::text, '-', ''), 1, 6);
  insert into public.organizations(name, slug, owner_id)
  values (org_name, org_slug, new.id)
  returning id into new_org_id;

  insert into public.memberships(organization_id, user_id, role)
  values (new_org_id, new.id, 'owner');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_truvo on auth.users;
create trigger on_auth_user_created_truvo
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Backfill any auth.users accounts created before this migration was applied.
DO $$
DECLARE
  u record;
  new_org_id uuid;
  org_name text;
  org_slug text;
BEGIN
  FOR u IN
    SELECT au.id, au.raw_user_meta_data
    FROM auth.users au
    WHERE NOT EXISTS (SELECT 1 FROM public.memberships m WHERE m.user_id = au.id)
  LOOP
    INSERT INTO public.profiles(id, full_name)
    VALUES (u.id, coalesce(nullif(u.raw_user_meta_data->>'full_name', ''), 'TRUVO User'))
    ON CONFLICT (id) DO NOTHING;

    org_name := coalesce(nullif(u.raw_user_meta_data->>'organization_name', ''), 'TRUVO Workspace');
    org_slug := lower(regexp_replace(org_name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(replace(u.id::text, '-', ''), 1, 6);

    INSERT INTO public.organizations(name, slug, owner_id)
    VALUES (org_name, org_slug, u.id)
    ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
    RETURNING id INTO new_org_id;

    INSERT INTO public.memberships(organization_id, user_id, role)
    VALUES (new_org_id, u.id, 'owner')
    ON CONFLICT (organization_id, user_id) DO NOTHING;
  END LOOP;
END $$;

-- Updated-at helper with fixed search_path.
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','clients','projects','tasks'] LOOP
    EXECUTE format('drop trigger if exists set_%I_updated_at on public.%I', t, t);
    EXECUTE format('create trigger set_%I_updated_at before update on public.%I for each row execute procedure public.set_updated_at()', t, t);
  END LOOP;
END $$;

-- Lock down SECURITY DEFINER functions so anon/PUBLIC cannot call them directly.
revoke all on function public.is_org_member(uuid) from public, anon;
revoke all on function public.is_internal_org_member(uuid) from public, anon;
revoke all on function public.has_org_role(uuid, text[]) from public, anon;
revoke all on function public.is_client_user(uuid) from public, anon;
revoke all on function public.handle_new_user() from public, anon, authenticated;

grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.is_internal_org_member(uuid) to authenticated;
grant execute on function public.has_org_role(uuid, text[]) to authenticated;
grant execute on function public.is_client_user(uuid) to authenticated;

-- Explicit Data API grants for authenticated role (RLS enforces row-level access).
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- RLS enablement on every exposed table.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','organizations','memberships','workspace_invites','clients','client_users','projects','milestones','tasks','campaigns','calendar_events','creative_assets','creative_approvals','project_files','time_entries','invoices','expenses','automations','notifications','comments','activity_logs'] LOOP
    EXECUTE format('alter table public.%I enable row level security', t);
  END LOOP;
END $$;

-- Profiles: users can read profiles in their workspace; own profile is editable.
drop policy if exists "profiles read self or workspace" on public.profiles;
create policy "profiles read self or workspace" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists(
      select 1 from public.memberships mine
      join public.memberships theirs on theirs.organization_id = mine.organization_id
      where mine.user_id = (select auth.uid()) and theirs.user_id = profiles.id
    )
  );

drop policy if exists "profiles update self" on public.profiles;
create policy "profiles update self" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "organizations read member" on public.organizations;
create policy "organizations read member" on public.organizations
  for select to authenticated
  using (public.is_org_member(id));

drop policy if exists "organizations update admins" on public.organizations;
create policy "organizations update admins" on public.organizations
  for update to authenticated
  using (public.has_org_role(id, array['owner','admin']))
  with check (public.has_org_role(id, array['owner','admin']));

drop policy if exists "memberships read org" on public.memberships;
create policy "memberships read org" on public.memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_internal_org_member(organization_id));

drop policy if exists "memberships manage admins" on public.memberships;
create policy "memberships manage admins" on public.memberships
  for all to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']))
  with check (public.has_org_role(organization_id, array['owner','admin']));

drop policy if exists "workspace invites read admins" on public.workspace_invites;
create policy "workspace invites read admins" on public.workspace_invites
  for select to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']));

drop policy if exists "workspace invites create admins" on public.workspace_invites;
create policy "workspace invites create admins" on public.workspace_invites
  for insert to authenticated
  with check (public.has_org_role(organization_id, array['owner','admin']));

drop policy if exists "workspace invites revoke admins" on public.workspace_invites;
create policy "workspace invites revoke admins" on public.workspace_invites
  for delete to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']));

-- Standard internal agency CRUD policies (excludes 'client' role from cross-client org access).
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['clients','projects','milestones','tasks','campaigns','calendar_events','creative_assets','creative_approvals','project_files','time_entries','automations','notifications','comments','activity_logs'] LOOP
    EXECUTE format('drop policy if exists "%I read org" on public.%I', t, t);
    EXECUTE format('drop policy if exists "%I insert org" on public.%I', t, t);
    EXECUTE format('drop policy if exists "%I update org" on public.%I', t, t);
    EXECUTE format('drop policy if exists "%I delete admins" on public.%I', t, t);

    EXECUTE format('create policy "%I read org" on public.%I for select to authenticated using (public.is_internal_org_member(organization_id))', t, t);
    EXECUTE format('create policy "%I insert org" on public.%I for insert to authenticated with check (public.is_internal_org_member(organization_id))', t, t);
    EXECUTE format('create policy "%I update org" on public.%I for update to authenticated using (public.is_internal_org_member(organization_id)) with check (public.is_internal_org_member(organization_id))', t, t);
    EXECUTE format('create policy "%I delete admins" on public.%I for delete to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'']))', t, t);
  END LOOP;
END $$;

-- Client user mappings: managed only by owners/admins; readable by own user or internal org members.
drop policy if exists "client_users read org" on public.client_users;
drop policy if exists "client_users insert org" on public.client_users;
drop policy if exists "client_users update org" on public.client_users;
drop policy if exists "client_users delete admins" on public.client_users;
drop policy if exists "client users read own link" on public.client_users;
create policy "client users read own link" on public.client_users
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_internal_org_member(organization_id));

drop policy if exists "client users manage admins" on public.client_users;
create policy "client users manage admins" on public.client_users
  for all to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']))
  with check (public.has_org_role(organization_id, array['owner','admin']));

-- Client users can read only their own linked client and its projects/tasks.
drop policy if exists "clients read linked client" on public.clients;
create policy "clients read linked client" on public.clients
  for select to authenticated
  using (public.is_client_user(id));

drop policy if exists "projects client read" on public.projects;
create policy "projects client read" on public.projects
  for select to authenticated
  using (client_id is not null and public.is_client_user(client_id));

drop policy if exists "tasks client read via project" on public.tasks;
create policy "tasks client read via project" on public.tasks
  for select to authenticated
  using (
    exists(
      select 1 from public.projects p
      where p.id = tasks.project_id
        and p.client_id is not null
        and public.is_client_user(p.client_id)
    )
  );

-- Finance is restricted to finance roles and owners/admins.
drop policy if exists "invoices finance read" on public.invoices;
create policy "invoices finance read" on public.invoices
  for select to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','finance_manager']));

drop policy if exists "invoices finance insert" on public.invoices;
create policy "invoices finance insert" on public.invoices
  for insert to authenticated
  with check (public.has_org_role(organization_id, array['owner','admin','finance_manager']));

drop policy if exists "invoices finance update" on public.invoices;
create policy "invoices finance update" on public.invoices
  for update to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','finance_manager']))
  with check (public.has_org_role(organization_id, array['owner','admin','finance_manager']));

drop policy if exists "invoices finance delete" on public.invoices;
create policy "invoices finance delete" on public.invoices
  for delete to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']));

drop policy if exists "expenses finance read" on public.expenses;
create policy "expenses finance read" on public.expenses
  for select to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','finance_manager']));

drop policy if exists "expenses finance insert" on public.expenses;
create policy "expenses finance insert" on public.expenses
  for insert to authenticated
  with check (public.has_org_role(organization_id, array['owner','admin','finance_manager']));

drop policy if exists "expenses finance update" on public.expenses;
create policy "expenses finance update" on public.expenses
  for update to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','finance_manager']))
  with check (public.has_org_role(organization_id, array['owner','admin','finance_manager']));

drop policy if exists "expenses finance delete" on public.expenses;
create policy "expenses finance delete" on public.expenses
  for delete to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']));

-- Private file bucket. Object path convention: organization_id/user_id/filename.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values (
  'truvo-files',
  'truvo-files',
  false,
  26214400,
  array[
    'image/*',
    'video/*',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do nothing;

drop policy if exists "truvo files read org" on storage.objects;
create policy "truvo files read org" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'truvo-files'
    and case
      when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then public.is_internal_org_member(((storage.foldername(name))[1])::uuid)
      else false
    end
  );

drop policy if exists "truvo files upload org" on storage.objects;
create policy "truvo files upload org" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'truvo-files'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and case
      when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then public.is_internal_org_member(((storage.foldername(name))[1])::uuid)
      else false
    end
  );

drop policy if exists "truvo files delete own or admin" on storage.objects;
create policy "truvo files delete own or admin" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'truvo-files'
    and (
      (storage.foldername(name))[2] = (select auth.uid())::text
      or case
        when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then public.has_org_role(((storage.foldername(name))[1])::uuid, array['owner','admin'])
        else false
      end
    )
  );

create index if not exists idx_projects_org_created on public.projects(organization_id, created_at desc);
create index if not exists idx_tasks_org_due on public.tasks(organization_id, due_date);
create index if not exists idx_tasks_assignee on public.tasks(assignee_id, status);
create index if not exists idx_clients_org on public.clients(organization_id);
create index if not exists idx_approvals_org_status on public.creative_approvals(organization_id, status);
create index if not exists idx_events_org_start on public.calendar_events(organization_id, starts_at);

notify pgrst, 'reload schema';
