-- Migration 0009: Fix Owner-Invite Trigger Race & Repair Verified Missing Membership
-- 1. When a user is created via server-side Owner Invitation Acceptance (invited_via_owner_link = 'true'),
--    handle_new_user() creates/updates public.profiles ONLY and does NOT create a bogus standalone workspace.
-- 2. Reconciles any accepted workspace_invites row missing its corresponding public.memberships row.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = 'public', 'extensions'
as $$
declare
  new_org_id uuid;
  org_name text;
  org_slug text;
  invite_row public.workspace_invites%rowtype;
  invite_token text;
  normalized_email text;
begin
  normalized_email := lower(trim(coalesce(new.email, '')));

  insert into public.profiles(id, full_name)
  values (
    new.id,
    coalesce(
      nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), ''),
      nullif(split_part(normalized_email, '@', 1), ''),
      'TRUVO User'
    )
  )
  on conflict (id) do update
    set full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name);

  -- Server-side Owner-controlled invitation acceptance owns membership creation atomically.
  -- Do NOT create a standalone personal workspace when invited_via_owner_link = 'true'.
  if coalesce(new.raw_user_meta_data->>'invited_via_owner_link', 'false') = 'true' then
    return new;
  end if;

  if exists (select 1 from public.memberships where user_id = new.id) then
    return new;
  end if;

  invite_token := nullif(trim(coalesce(new.raw_user_meta_data->>'invite_token', '')), '');
  if invite_token in ('null', 'undefined') then
    invite_token := null;
  end if;

  if invite_token is not null then
    select * into invite_row
    from public.workspace_invites
    where token_hash = encode(extensions.digest(invite_token, 'sha256'), 'hex')
      and lower(trim(email)) = normalized_email
      and accepted_at is null
      and revoked_at is null
      and expires_at > now()
    limit 1;

    if not found then
      raise exception 'Invalid, expired, or email-mismatched workspace invitation.';
    end if;

    insert into public.memberships(organization_id, user_id, role)
    values (invite_row.organization_id, new.id, invite_row.role)
    on conflict (organization_id, user_id) do nothing;

    if invite_row.client_id is not null then
      insert into public.client_users(organization_id, client_id, user_id)
      values (invite_row.organization_id, invite_row.client_id, new.id)
      on conflict (client_id, user_id) do nothing;
    end if;

    update public.workspace_invites set accepted_at = now(), status = 'accepted' where id = invite_row.id;
    return new;
  end if;

  if normalized_email <> '' then
    select * into invite_row
    from public.workspace_invites
    where lower(trim(email)) = normalized_email
      and accepted_at is null
      and revoked_at is null
      and expires_at > now()
    order by created_at desc
    limit 1;

    if found then
      insert into public.memberships(organization_id, user_id, role)
      values (invite_row.organization_id, new.id, invite_row.role)
      on conflict (organization_id, user_id) do nothing;

      if invite_row.client_id is not null then
        insert into public.client_users(organization_id, client_id, user_id)
        values (invite_row.organization_id, invite_row.client_id, new.id)
        on conflict (client_id, user_id) do nothing;
      end if;

      update public.workspace_invites set accepted_at = now(), status = 'accepted' where id = invite_row.id;
      return new;
    end if;
  end if;

  org_name := coalesce(
    nullif(trim(coalesce(new.raw_user_meta_data->>'organization_name', '')), ''),
    'TRUVO Workspace'
  );
  org_slug := trim(both '-' from lower(regexp_replace(org_name, '[^a-zA-Z0-9]+', '-', 'g')));
  if org_slug = '' then
    org_slug := 'truvo';
  end if;
  org_slug := org_slug || '-' || replace(new.id::text, '-', '');

  insert into public.organizations(name, slug, owner_id)
  values (org_name, org_slug, new.id)
  returning id into new_org_id;

  insert into public.memberships(organization_id, user_id, role)
  values (new_org_id, new.id, 'owner')
  on conflict (organization_id, user_id) do nothing;

  return new;
end;
$$;

-- Idempotent reconciliation: attach any active user with an accepted owner-invite
-- who is missing their membership in the inviting organization.
insert into public.memberships (organization_id, user_id, role)
select distinct on (wi.organization_id, u.id)
  wi.organization_id,
  u.id,
  wi.role
from public.workspace_invites wi
join auth.users u on lower(trim(u.email)) = lower(trim(wi.email))
left join public.profiles p on p.id = u.id
where wi.status = 'accepted'
  and wi.accepted_at is not null
  and wi.revoked_at is null
  and u.banned_until is null
  and p.deleted_at is null
  and not exists (
    select 1 from public.memberships m
    where m.organization_id = wi.organization_id
      and m.user_id = u.id
  )
order by wi.organization_id, u.id, wi.accepted_at desc;

notify pgrst, 'reload schema';
