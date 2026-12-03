-- CORE-002B. Apply only after the read-only preflight and Lead approval.
begin;

create schema cep_core;
revoke all on schema cep_core from public, anon, authenticated, service_role;
grant usage on schema cep_core to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(btrim(display_name)) between 1 and 100),
  avatar_url text check (avatar_url is null or (char_length(avatar_url) <= 2048 and avatar_url ~ '^https://[^[:space:]]+$')),
  locale text not null default 'vi' check (locale in ('vi', 'en', 'zh-cn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table cep_core.roles (
  code text primary key
);
create table cep_core.permissions (
  code text primary key
);
create table cep_core.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role_code text not null references cep_core.roles(code),
  primary key (user_id, role_code)
);
create table cep_core.role_permissions (
  role_code text not null references cep_core.roles(code),
  permission_code text not null references cep_core.permissions(code),
  primary key (role_code, permission_code)
);
-- Permanent exclusion even after Development Preview membership is revoked.
create table cep_core.excluded_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table cep_core.rbac_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  database_role text not null,
  entity text not null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default clock_timestamp()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated, service_role;
grant select on public.profiles to authenticated;
grant update (display_name, avatar_url, locale) on public.profiles to authenticated;

do $$
declare name text;
begin
  foreach name in array array['roles','permissions','user_roles','role_permissions','excluded_users','rbac_audit_logs'] loop
    execute format('alter table cep_core.%I enable row level security', name);
    execute format('revoke all on cep_core.%I from public, anon, authenticated, service_role', name);
  end loop;
end;
$$;

create function cep_core.audit_rbac() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into cep_core.rbac_audit_logs(actor_id, database_role, entity, action, old_value, new_value)
  values (auth.uid(), coalesce(nullif(current_setting('role', true), 'none'), session_user),
    tg_table_name, tg_op,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end;
$$;
do $$
declare name text;
begin
  foreach name in array array['roles','permissions','user_roles','role_permissions','excluded_users'] loop
    execute format('create trigger audit_rbac after insert or update or delete on cep_core.%I for each row execute function cep_core.audit_rbac()', name);
  end loop;
end;
$$;

insert into cep_core.roles(code) values
 ('student'),('wiki_editor'),('wiki_publisher'),('learning_editor'),('learning_publisher'),
 ('cms_editor'),('cms_publisher'),('mentor'),('tracker_staff'),('super_admin');
insert into cep_core.permissions(code) values
 ('core.profile.read'),('core.profile.update'),('core.roles.manage'),('admin.access'),
 ('wiki.read_staff'),('wiki.edit'),('wiki.publish'),
 ('learning.study'),('learning.read_staff'),('learning.edit'),('learning.publish'),
 ('cms.read_staff'),('cms.edit'),('cms.publish'),
 ('mentor.book'),('mentor.manage_assigned'),('tracker.manage_own'),('tracker.manage_assigned');
insert into cep_core.role_permissions(role_code, permission_code) values
 ('student','core.profile.read'),('student','core.profile.update'),('student','learning.study'),
 ('student','mentor.book'),('student','tracker.manage_own'),
 ('wiki_editor','admin.access'),('wiki_editor','wiki.read_staff'),('wiki_editor','wiki.edit'),
 ('wiki_publisher','admin.access'),('wiki_publisher','wiki.read_staff'),('wiki_publisher','wiki.publish'),
 ('learning_editor','admin.access'),('learning_editor','learning.read_staff'),('learning_editor','learning.edit'),
 ('learning_publisher','admin.access'),('learning_publisher','learning.read_staff'),('learning_publisher','learning.publish'),
 ('cms_editor','admin.access'),('cms_editor','cms.read_staff'),('cms_editor','cms.edit'),
 ('cms_publisher','admin.access'),('cms_publisher','cms.read_staff'),('cms_publisher','cms.publish'),
 ('mentor','mentor.manage_assigned'),('tracker_staff','admin.access'),('tracker_staff','tracker.manage_assigned'),
 ('super_admin','admin.access'),('super_admin','core.roles.manage');

-- The approved Development-only membership table is absent in Production.
-- Lock provisioning sources during migration to prevent missing concurrent signups.
lock table auth.users in share row exclusive mode;
lock table cep_wiki.staff_roles in share row exclusive mode;
do $$
begin
  if to_regclass('cep_wiki.preview_users') is not null then
    execute 'lock table cep_wiki.preview_users in share row exclusive mode';
    execute 'insert into cep_core.excluded_users(user_id) select user_id from cep_wiki.preview_users on conflict do nothing';
  end if;
end;
$$;
-- app_metadata is writable only by the trusted Auth administrator.
insert into cep_core.excluded_users(user_id)
select id from auth.users where raw_app_meta_data->>'cep_account_type' = 'development_preview'
on conflict do nothing;
do $$
begin
  if exists (select 1 from cep_wiki.staff_roles s join cep_core.excluded_users e on e.user_id = s.user_id) then
    raise exception 'Preview/staff overlap: resolve membership before migration';
  end if;
end;
$$;

create function cep_core.is_eligible(target uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = target and u.email_confirmed_at is not null
      and nullif(u.email, '') is not null
      and (u.banned_until is null or u.banned_until <= now())
      and (u.raw_app_meta_data->>'cep_account_type') is distinct from 'development_preview'
      and not exists (select 1 from cep_core.excluded_users e where e.user_id = u.id)
  );
$$;

create function cep_core.has_permission(required_permission text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select cep_core.is_eligible(auth.uid()) and exists (
    select 1 from cep_core.user_roles ur
    join cep_core.role_permissions rp on rp.role_code = ur.role_code
    where ur.user_id = auth.uid() and rp.permission_code = required_permission
  );
$$;

create function cep_core.guard_membership() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from cep_core.excluded_users e where e.user_id = new.user_id)
    or exists (select 1 from auth.users u where u.id = new.user_id
      and u.raw_app_meta_data->>'cep_account_type' = 'development_preview') then
    raise exception 'Preview cannot receive CEP roles' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger guard_membership before insert or update on cep_core.user_roles
for each row execute function cep_core.guard_membership();

create function cep_core.provision_user(target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from auth.users u where u.id = target
    and u.raw_app_meta_data->>'cep_account_type' = 'development_preview') then
    insert into cep_core.excluded_users(user_id) values (target) on conflict do nothing;
  end if;
  if exists (select 1 from cep_core.excluded_users e where e.user_id = target) then return; end if;
  insert into public.profiles(id) values (target) on conflict do nothing;
  insert into cep_core.user_roles(user_id, role_code) values (target, 'student') on conflict do nothing;
end;
$$;

create function cep_core.on_auth_user_created() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform cep_core.provision_user(new.id);
  return new;
end;
$$;
create trigger cep_core_provision_user after insert on auth.users
for each row execute function cep_core.on_auth_user_created();

-- Prevent adding ordinary accounts to Preview after migration.
create function cep_core.guard_preview_membership() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from cep_core.excluded_users e where e.user_id = new.user_id)
    or exists (select 1 from public.profiles p where p.id = new.user_id)
    or exists (select 1 from cep_core.user_roles ur where ur.user_id = new.user_id) then
    raise exception 'Use a separately provisioned Preview account' using errcode = '42501';
  end if;
  return new;
end;
$$;
do $$
begin
  if to_regclass('cep_wiki.preview_users') is not null then
    execute 'create trigger cep_core_guard_preview before insert or update on cep_wiki.preview_users for each row execute function cep_core.guard_preview_membership()';
  end if;
end;
$$;

-- Do not use user_metadata for profile fields or access control.
do $$
declare target uuid;
begin
  for target in select id from auth.users loop
    perform cep_core.provision_user(target);
  end loop;
end;
$$;
insert into cep_core.user_roles(user_id, role_code)
select user_id, case role when 'editor' then 'wiki_editor' when 'publisher' then 'wiki_publisher' end
from cep_wiki.staff_roles;

create function cep_core.touch_profile() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
create trigger touch_profile before update on public.profiles
for each row execute function cep_core.touch_profile();

create policy own_profile_read on public.profiles for select to authenticated
using (id = (select auth.uid()) and (select cep_core.has_permission('core.profile.read')));
create policy own_profile_update on public.profiles for update to authenticated
using (id = (select auth.uid()) and (select cep_core.has_permission('core.profile.update')))
with check (id = (select auth.uid()) and (select cep_core.has_permission('core.profile.update')));

-- Self-only RPC for PostgREST. No exposed private schema or caller-supplied identity.
create function public.current_permissions() returns text[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(distinct rp.permission_code order by rp.permission_code), '{}'::text[])
  from cep_core.user_roles ur
  join cep_core.role_permissions rp on rp.role_code = ur.role_code
  where ur.user_id = auth.uid() and cep_core.is_eligible(auth.uid());
$$;

-- All runtime grants/revocations go through this RPC. Catalog changes are migration-only.
create function public.set_user_role(target_user uuid, target_role text, grant_role boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(204002, 1);
  if not cep_core.has_permission('core.roles.manage') or not exists (
    select 1 from cep_core.user_roles where user_id = auth.uid() and role_code = 'super_admin'
  ) then
    raise exception 'Super Admin required' using errcode = '42501';
  end if;
  if target_user is null or target_user = auth.uid() or grant_role is null or target_role is null or target_role = 'student' then
    raise exception 'Invalid role change' using errcode = '42501';
  end if;
  if grant_role then
    if not cep_core.is_eligible(target_user) then
      raise exception 'Target must be an eligible verified account' using errcode = '42501';
    end if;
    insert into cep_core.user_roles(user_id, role_code) values (target_user, target_role) on conflict do nothing;
  else
    delete from cep_core.user_roles where user_id = target_user and role_code = target_role;
  end if;
end;
$$;

-- One-time bootstrap by the DB owner after verifying the intended Auth UUID.
create function cep_core.bootstrap_super_admin(target_user uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(204002, 1);
  if exists (select 1 from cep_core.user_roles where role_code = 'super_admin') then
    raise exception 'Super Admin already provisioned' using errcode = '42501';
  end if;
  if not cep_core.is_eligible(target_user) or not exists (select 1 from public.profiles where id = target_user) then
    raise exception 'Verified normal account required' using errcode = '42501';
  end if;
  insert into cep_core.user_roles(user_id, role_code) values (target_user, 'super_admin');
end;
$$;

-- Compatibility keeps all existing Wiki grants, RLS and triggers on the same contract.
create or replace function cep_wiki.has_staff_role(required_role text default null) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when required_role is null then cep_core.has_permission('wiki.read_staff')
    when required_role = 'editor' then cep_core.has_permission('wiki.edit')
    when required_role = 'publisher' then cep_core.has_permission('wiki.publish')
    else false
  end;
$$;

-- Freeze legacy memberships as an immutable migration/recovery snapshot.
create function cep_core.reject_legacy_role_write() returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- Permit FK cascades on Auth deletion; no runtime authorization uses this table.
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then return old; end if;
  raise exception 'Legacy Wiki roles are frozen' using errcode = '42501';
end;
$$;
create trigger freeze_legacy_roles before insert or update or delete on cep_wiki.staff_roles
for each row execute function cep_core.reject_legacy_role_write();

revoke all on all functions in schema cep_core from public, anon, authenticated, service_role;
grant execute on function cep_core.has_permission(text) to authenticated;
revoke all on function public.current_permissions(), public.set_user_role(uuid,text,boolean)
from public, anon, authenticated, service_role;
grant execute on function public.current_permissions(), public.set_user_role(uuid,text,boolean) to authenticated;


create or replace function public.transition_university_revision(
  target_revision uuid,
  next_status public.university_revision_status,
  review_note text default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  school public.universities%rowtype;
  revision public.university_revisions%rowtype;
begin
  if actor is null or not cep_wiki.has_staff_role() then
    raise exception 'University Wiki staff access required' using errcode = '42501';
  end if;

  select u.* into school
  from public.universities u
  join public.university_revisions r on r.university_id = u.id
  where r.id = target_revision
  for update of u;

  if not found then
    raise exception 'University revision does not exist' using errcode = 'P0002';
  end if;

  select * into strict revision from public.university_revisions where id = target_revision for update;
  case next_status
    when 'pending_review' then
      if not cep_wiki.has_staff_role('editor') or revision.status <> 'draft' then
        raise exception 'An editor can submit a draft for review' using errcode = '42501';
      end if;
    when 'published', 'rejected' then
      if not cep_wiki.has_staff_role('publisher') or revision.status <> 'pending_review' then
        raise exception 'A publisher can decide a pending review' using errcode = '42501';
      end if;
    when 'archived' then
      if not cep_wiki.has_staff_role('publisher') or revision.status <> 'published' then
        raise exception 'A publisher can archive a published revision' using errcode = '42501';
      end if;
    else
      raise exception 'Unsupported review transition' using errcode = '22023';
  end case;

  if next_status = 'published' then
    -- Existing audit events record revision creation, draft edits and submission.
    if exists (
      select 1 from public.content_reviews cr
      where cr.revision_id = target_revision and cr.actor_id = actor
        and (cr.action in ('created', 'inserted', 'updated', 'deleted')
          or (cr.action = 'transition' and cr.to_status = 'pending_review'))
    ) then
      raise exception 'Contributors cannot publish their own revision' using errcode = '42501';
    end if;
    if revision.development_sample then
      raise exception 'Development samples cannot be published' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.university_translations where revision_id = target_revision and locale = 'vi'
    ) or not exists (
      select 1 from public.content_sources where revision_id = target_revision and verified_at is not null
    ) then
      raise exception 'A Vietnamese title and at least one verified source are required for publication'
        using errcode = '23514';
    end if;

    if school.published_revision_id is not null then
      update public.university_revisions set status = 'archived' where id = school.published_revision_id;
      insert into public.content_reviews (revision_id, actor_id, action, from_status, to_status)
      values (school.published_revision_id, actor, 'transition', 'published', 'archived');
    end if;
  end if;

  update public.university_revisions
  set status = next_status,
      published_at = case when next_status = 'published' then clock_timestamp() else revision.published_at end
  where id = target_revision;

  if next_status = 'published' then
    update public.universities set published_revision_id = target_revision where id = school.id;
  elsif next_status = 'archived' then
    update public.universities set published_revision_id = null where id = school.id;
  end if;

  insert into public.content_reviews (revision_id, actor_id, action, from_status, to_status, note)
  values (target_revision, actor, 'transition', revision.status, next_status, nullif(btrim(review_note), ''));
end;
$$;


commit;
