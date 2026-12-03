-- ADMIN-003. Development deployment requires separate Lead approval.
begin;
set local lock_timeout = '5s';

alter table cep_core.rbac_audit_logs add column reason text;

create or replace function cep_core.audit_rbac() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into cep_core.rbac_audit_logs(actor_id, database_role, entity, action, old_value, new_value, reason)
  values (auth.uid(), coalesce(nullif(current_setting('role', true), 'none'), session_user),
    tg_table_name, tg_op,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end,
    case when tg_table_name = 'user_roles' then nullif(current_setting('cep_core.role_change_reason', true), '') end);
  return null;
end;
$$;

-- Retire the reasonless signature so direct RPC callers must use the audited contract.
drop function public.set_user_role(uuid,text,boolean);
create function public.set_user_role(target_user uuid, target_role text, grant_role boolean, reason text, confirmed boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare changed boolean; previous_reason text := current_setting('cep_core.role_change_reason', true);
begin
  -- Serialize with ADMIN-002 account locking and existing RBAC bootstrap.
  perform pg_catalog.pg_advisory_xact_lock(204002, 1);
  perform cep_core.require_account_admin();
  if target_user is null or target_user = auth.uid() or target_role = 'student'
     or not exists (select 1 from cep_core.account_directory where id = target_user)
     or (grant_role and not cep_core.is_eligible(target_user)) then
    raise exception 'Role change not allowed for this account' using errcode = '42501';
  end if;
  if confirmed is distinct from true or grant_role is null
     or not exists (select 1 from cep_core.roles where code = target_role) then
    raise exception 'Role and confirmation required' using errcode = '22023';
  end if;
  perform cep_core.validate_account_reason(reason);
  if not grant_role and target_role = 'super_admin'
     and exists (select 1 from cep_core.user_roles where user_id = target_user and role_code = target_role)
     and not exists (select 1 from cep_core.user_roles where user_id <> target_user
       and role_code = 'super_admin' and cep_core.is_eligible(user_id)) then
    raise exception 'Last eligible Super Admin' using errcode = '42501';
  end if;

  perform set_config('cep_core.role_change_reason', btrim(reason), true);
  if grant_role then
    insert into cep_core.user_roles(user_id, role_code) values (target_user, target_role) on conflict do nothing;
  else
    delete from cep_core.user_roles where user_id = target_user and role_code = target_role;
  end if;
  changed := found;
  perform set_config('cep_core.role_change_reason', coalesce(previous_reason, ''), true);
  return changed;
end;
$$;

create function public.admin_role_catalog(selected_role text, page_number integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform cep_core.require_account_admin();
  if page_number is null or page_number not between 1 and 100000
     or not exists (select 1 from cep_core.roles where code = selected_role) then
    raise exception 'Invalid role or page' using errcode = '22023';
  end if;
  with assigned as (
    select r.role_code, a.code, a.display_name
    from cep_core.user_roles r join cep_core.account_directory a on a.id = r.user_id
  ), counts as (
    select role_code, count(*) as total from assigned group by role_code
  ), catalog as (
    select r.code, coalesce(c.total, 0) as total,
      array(select p.permission_code from cep_core.role_permissions p
        where p.role_code = r.code order by p.permission_code) as permissions
    from cep_core.roles r left join counts c on c.role_code = r.code
  ), users as (
    select code, display_name from assigned where role_code = selected_role
    order by code collate "C" limit 20 offset (page_number - 1) * 20
  )
  select jsonb_build_object('roles', (select jsonb_agg(to_jsonb(catalog) order by code) from catalog),
    'users', coalesce((select jsonb_agg(to_jsonb(users) order by code collate "C") from users), '[]'::jsonb)) into result;
  return result;
end;
$$;

create function public.admin_audit_history(search text, source_filter text, event_filter text,
  role_filter text, outcome_filter text, page_number integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform cep_core.require_account_admin();
  if page_number is null or page_number not between 1 and 100000 or char_length(coalesce(search,'')) > 254
     or source_filter is null or source_filter not in ('','rbac','account')
     or event_filter is null or event_filter not in ('','grant','revoke','INSERT','UPDATE','DELETE','profile_update','lock','unlock','create','recovery')
     or role_filter is null or (role_filter <> '' and not exists (select 1 from cep_core.roles where code = role_filter))
     or outcome_filter is null or outcome_filter not in ('','pending','success','failed') then
    raise exception 'Invalid audit filters' using errcode = '22023';
  end if;

  with hidden_users as (
    select user_id from cep_core.excluded_users
    union select id from auth.users where raw_app_meta_data->>'cep_account_type' = 'development_preview'
  ), rbac as (
    select a.id, a.actor_id, a.entity, a.action, a.created_at, a.reason, coalesce(a.new_value,a.old_value) as payload
    from cep_core.rbac_audit_logs a where source_filter in ('','rbac') and a.entity <> 'excluded_users'
  ), projected as (
    select a.id, 'rbac'::text as source, a.entity,
      case when a.entity = 'user_roles' and a.action = 'INSERT' then 'grant'
           when a.entity = 'user_roles' and a.action = 'DELETE' then 'revoke' else a.action end as event,
      a.actor_id, (a.payload->>'user_id')::uuid as target_id,
      coalesce(a.payload->>'role_code', case when a.entity = 'roles' then a.payload->>'code' end) as role_code,
      coalesce(a.payload->>'permission_code', case when a.entity = 'permissions' then a.payload->>'code' end) as permission_code,
      '{}'::text[] as fields, a.reason, 'success'::text as outcome, a.created_at
    from rbac a
    union all
    select a.id, 'account', 'accounts', a.action, a.actor_id, a.target_id,
      null, null, a.fields, a.reason, a.outcome, a.created_at
    from cep_core.account_audit a where source_filter in ('','account')
  ), matched as (
    select p.id, p.source, p.entity, p.event, actor.code as actor_code, target.code as target_code,
      p.role_code, p.permission_code, p.fields, p.reason, p.outcome, p.created_at
    from projected p
    left join cep_core.account_directory actor on actor.id = p.actor_id and actor.created_at <= p.created_at
    left join cep_core.account_directory target on target.id = p.target_id and target.created_at <= p.created_at
    where not exists (select 1 from hidden_users h where h.user_id in (p.actor_id, p.target_id))
      and (event_filter = '' or p.event = event_filter)
      and (role_filter = '' or p.role_code = role_filter)
      and (outcome_filter = '' or p.outcome = outcome_filter)
      and (coalesce(search,'') = '' or strpos(lower(concat_ws(' ', actor.code, target.code,
        p.event, p.entity, p.role_code, p.permission_code, p.reason)), lower(search)) > 0)
  ), page_rows as (
    select * from matched order by created_at desc, source, id desc limit 20 offset (page_number - 1) * 20
  )
  select jsonb_build_object('total', (select count(*) from matched), 'items', coalesce((
    select jsonb_agg(to_jsonb(page_rows) order by created_at desc, source, id desc) from page_rows
  ), '[]'::jsonb)) into result;
  return result;
end;
$$;

revoke all on function public.set_user_role(uuid,text,boolean,text,boolean), public.admin_role_catalog(text,integer),
  public.admin_audit_history(text,text,text,text,text,integer) from public, anon, authenticated, service_role;
grant execute on function public.set_user_role(uuid,text,boolean,text,boolean), public.admin_role_catalog(text,integer),
  public.admin_audit_history(text,text,text,text,text,integer) to authenticated;
notify pgrst, 'reload schema';
commit;
