-- Run as postgres after all migrations. All fixtures and the extra trigger roll back.
\set ON_ERROR_STOP on
begin;

create trigger test_duplicate_signup_bootstrap
  after insert on auth.users
  for each row execute function public.handle_new_user();

do $$
declare
  owner_user uuid := gen_random_uuid();
  second_user uuid;
  invited_user uuid := gen_random_uuid();
  client_user uuid := gen_random_uuid();
  rejected_user uuid := gen_random_uuid();
  org_id uuid;
  client_id uuid := gen_random_uuid();
  token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  client_token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  rejected boolean := false;
begin
  -- Force the same eight-character UUID prefix and workspace name.
  second_user := (left(owner_user::text, 8) || substring(gen_random_uuid()::text from 9))::uuid;
  insert into auth.users(id, email, raw_user_meta_data) values
    (owner_user, owner_user || '@example.test', '{"organization_name":"Signup regression"}'),
    (second_user, second_user || '@example.test', '{"organization_name":"Signup regression"}');

  if (select count(*) from public.memberships where user_id in (owner_user, second_user) and role = 'owner') <> 2
     or (select count(*) from public.organizations where owner_id in (owner_user, second_user)) <> 2 then
    raise exception 'Workspace bootstrap must run exactly once per user';
  end if;
  select organization_id into strict org_id from public.memberships where user_id = owner_user;

  insert into public.workspace_invites(organization_id, email, role, token_hash)
  values (org_id, invited_user || '@example.test', 'member', encode(extensions.digest(token, 'sha256'), 'hex'));
  insert into auth.users(id, email, raw_user_meta_data)
  values (invited_user, invited_user || '@example.test', jsonb_build_object('invite_token', token));
  if not exists (select 1 from public.memberships where user_id = invited_user and organization_id = org_id and role = 'member')
     or not exists (select 1 from public.workspace_invites where token_hash = encode(extensions.digest(token, 'sha256'), 'hex') and accepted_at is not null) then
    raise exception 'Explicit invitation was not accepted';
  end if;

  insert into public.clients(id, organization_id, name) values (client_id, org_id, 'Signup regression client');
  insert into public.workspace_invites(organization_id, email, role, token_hash, client_id)
  values (org_id, client_user || '@example.test', 'client', encode(extensions.digest(client_token, 'sha256'), 'hex'), client_id);
  insert into auth.users(id, email, raw_user_meta_data)
  values (client_user, client_user || '@example.test', '{}');
  if not exists (select 1 from public.client_users where user_id = client_user and organization_id = org_id)
     or not exists (select 1 from public.memberships where user_id = client_user and role = 'client') then
    raise exception 'Pending email invitation did not link the client';
  end if;

  begin
    insert into auth.users(id, email, raw_user_meta_data)
    values (rejected_user, rejected_user || '@example.test', '{"invite_token":"invalid-token"}');
  exception when raise_exception then
    if sqlerrm <> 'Invalid, expired, or email-mismatched workspace invitation.' then
      raise;
    end if;
    rejected := true;
  end;
  if not rejected or exists (select 1 from public.profiles where id = rejected_user)
     or exists (select 1 from auth.users where id = rejected_user) then
    raise exception 'Invalid invitation must roll back the entire signup';
  end if;
end;
$$;

rollback;
