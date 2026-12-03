-- ADMIN-002. Development deployment requires separate Lead approval.
begin;
set local lock_timeout = '5s';
lock table auth.users in share row exclusive mode;
create sequence cep_core.account_code_seq as bigint no cycle;
create table cep_core.accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  number bigint not null unique default nextval('cep_core.account_code_seq'),
  locked boolean not null default false
);
create table cep_core.account_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null, target_id uuid, action text not null,
  fields text[] not null, reason text not null,
  outcome text not null default 'success' check (outcome in ('pending','success','failed')),
  created_at timestamptz not null default clock_timestamp()
);
alter table cep_core.accounts enable row level security;
alter table cep_core.account_audit enable row level security;
revoke all on cep_core.accounts, cep_core.account_audit from public, anon, authenticated, service_role;
revoke all on sequence cep_core.account_code_seq from public, anon, authenticated, service_role;
create index account_audit_target on cep_core.account_audit(target_id,id desc);

create function cep_core.account_code(n bigint) returns text
language sql immutable strict set search_path = '' as $$
  select 'CEP-USR-' || lpad(n::text, greatest(6,length(n::text)), '0')
$$;
create function cep_core.provision_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if nullif(new.email,'') is not null
    and (new.raw_app_meta_data->>'cep_account_type') is distinct from 'development_preview'
    and not exists(select 1 from cep_core.excluded_users where user_id=new.id) then
    insert into cep_core.accounts(user_id) values(new.id) on conflict(user_id) do nothing;
  end if;
  return new;
end;
$$;
insert into cep_core.accounts(user_id)
select u.id from auth.users u where nullif(u.email,'') is not null
  and (u.raw_app_meta_data->>'cep_account_type') is distinct from 'development_preview'
  and not exists(select 1 from cep_core.excluded_users e where e.user_id=u.id)
order by u.created_at,u.id;
create trigger cep_account_provision after insert or update of email on auth.users
for each row execute function cep_core.provision_account();
create function cep_core.guard_account_code() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.number is distinct from old.number or new.user_id is distinct from old.user_id then
    raise exception 'Immutable account code' using errcode='42501';
  end if;
  return new;
end;
$$;
create trigger immutable_account_code before update on cep_core.accounts
for each row execute function cep_core.guard_account_code();

create or replace function cep_core.is_eligible(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u where u.id=target and u.email_confirmed_at is not null
      and nullif(u.email,'') is not null and (u.banned_until is null or u.banned_until <= now())
      and (u.raw_app_meta_data->>'cep_account_type') is distinct from 'development_preview'
      and not exists(select 1 from cep_core.excluded_users e where e.user_id=u.id)
      and not exists(select 1 from cep_core.accounts a where a.user_id=u.id and a.locked)
  )
$$;

create function cep_core.require_account_admin(actor uuid default auth.uid()) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not cep_core.is_eligible(actor)
     or not exists(select 1 from cep_core.user_roles where user_id=actor and role_code='super_admin')
     or (select count(distinct p.permission_code) from cep_core.user_roles r
         join cep_core.role_permissions p on p.role_code=r.role_code
         where r.user_id=actor and p.permission_code in ('admin.access','core.roles.manage')) <> 2 then
    raise exception 'Super Admin required' using errcode='42501';
  end if;
end;
$$;
create view cep_core.account_directory as
select a.user_id as id, cep_core.account_code(a.number) as code, u.email, p.display_name, p.locale,
       u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null as verified,
       a.locked, (u.banned_until is not null and u.banned_until>now()) as auth_banned,
       array(select r.role_code from cep_core.user_roles r where r.user_id=u.id order by r.role_code) as roles
from cep_core.accounts a join auth.users u on u.id=a.user_id
left join public.profiles p on p.id=u.id
where nullif(u.email,'') is not null
  and (u.raw_app_meta_data->>'cep_account_type') is distinct from 'development_preview'
  and not exists(select 1 from cep_core.excluded_users e where e.user_id=u.id);
revoke all on cep_core.account_directory from public, anon, authenticated, service_role;

create function public.admin_accounts(search text, role_filter text, verification text, status_filter text, sort_order text, page_number integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform cep_core.require_account_admin();
  if page_number is null or page_number not between 1 and 100000 or length(coalesce(search,''))>254
    or verification is null or verification not in ('','verified','unverified')
    or status_filter is null or status_filter not in ('','active','locked')
    or sort_order is null or sort_order not in ('newest','oldest','name','code') then
    raise exception 'Invalid filters' using errcode='22023';
  end if;
  with matched as (
    select d.* from cep_core.account_directory d
    where (coalesce(search,'')='' or strpos(lower(d.code),lower(search))>0
      or strpos(lower(coalesce(d.display_name,'')),lower(search))>0 or strpos(lower(d.email),lower(search))>0)
    and (coalesce(role_filter,'')='' or role_filter=any(d.roles))
    and (verification='' or d.verified=(verification='verified'))
    and (status_filter='' or (d.locked or d.auth_banned)=(status_filter='locked'))
  ), paged as (
    select * from matched order by
      case when sort_order='name' then lower(coalesce(display_name,email)) end,
      case when sort_order='code' then length(code) end,
      case when sort_order='code' then code end,
      case when sort_order='oldest' then created_at end asc nulls last,
      case when sort_order='newest' then created_at end desc nulls last,
      id limit 20 offset ((page_number-1)*20)
  )
  select jsonb_build_object('total',(select count(*) from matched),
    'items',coalesce((select jsonb_agg(to_jsonb(paged) order by
      case when sort_order='name' then lower(coalesce(display_name,email)) end,
      case when sort_order='code' then length(code) end,
      case when sort_order='code' then code end,
      case when sort_order='oldest' then created_at end asc nulls last,
      case when sort_order='newest' then created_at end desc nulls last, id) from paged),'[]'::jsonb)) into result;
  return result;
end;
$$;

create function public.admin_account(target_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb; target uuid;
begin
  perform cep_core.require_account_admin();
  select d.id,to_jsonb(d) into target,result from cep_core.account_directory d where d.code=target_code;
  if target is null then return null; end if;
  return result || jsonb_build_object('history',coalesce((
    select jsonb_agg(to_jsonb(h) order by h.id desc) from (
      select a.id,cep_core.account_code(actor.number) as actor_code,a.action,a.fields,a.reason,a.outcome,a.created_at
      from cep_core.account_audit a left join cep_core.accounts actor on actor.user_id=a.actor_id where a.target_id=target order by a.id desc limit 50
    ) h),'[]'::jsonb));
end;
$$;

create function cep_core.validate_account_reason(reason text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if reason is null or char_length(btrim(reason)) not between 3 and 500 or reason ~ '[[:cntrl:]]' then
    raise exception 'Reason required' using errcode='22023';
  end if;
end;
$$;
create function public.admin_account_update(target_code text, display_name text, locale text, reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare target uuid; previous public.profiles%rowtype; fields text[] := '{}';
begin
  perform pg_catalog.pg_advisory_xact_lock(204002,1);
  perform cep_core.require_account_admin();
  perform cep_core.validate_account_reason(reason);
  if locale is null or locale not in ('vi','en','zh-cn') or length(coalesce(display_name,''))>100
     or coalesce(display_name,'') ~ '[[:cntrl:]]' then raise exception 'Invalid profile' using errcode='22023'; end if;
  select id into strict target from cep_core.account_directory where code=target_code;
  select * into strict previous from public.profiles where id=target for update;
  if previous.display_name is distinct from nullif(btrim(display_name),'') then fields:=array_append(fields,'display_name'); end if;
  if previous.locale is distinct from locale then fields:=array_append(fields,'locale'); end if;
  if cardinality(fields)=0 then return; end if;
  update public.profiles p set display_name=nullif(btrim(admin_account_update.display_name),''),
    locale=admin_account_update.locale where p.id=target;
  insert into cep_core.account_audit(actor_id,target_id,action,fields,reason)
    values(auth.uid(),target,'profile_update',fields,btrim(reason));
end;
$$;

create function public.admin_account_lock(target_code text, lock_account boolean, reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare target uuid; previous boolean;
begin
  -- Serialize with the existing RBAC grant/revocation RPC.
  perform pg_catalog.pg_advisory_xact_lock(204002,1);
  perform cep_core.require_account_admin();
  perform cep_core.validate_account_reason(reason);
  select id into strict target from cep_core.account_directory where code=target_code;
  if lock_account is null or target=auth.uid() then raise exception 'Self lockout prohibited' using errcode='42501'; end if;
  if lock_account and exists(select 1 from cep_core.user_roles where user_id=target and role_code='super_admin')
    and not exists(select 1 from cep_core.user_roles where user_id<>target and role_code='super_admin'
      and cep_core.is_eligible(user_id)) then raise exception 'Last eligible Super Admin' using errcode='42501'; end if;
  select locked into strict previous from cep_core.accounts where user_id=target for update;
  if previous=lock_account then return; end if;
  update cep_core.accounts set locked=lock_account where user_id=target;
  insert into cep_core.account_audit(actor_id,target_id,action,fields,reason)
    values(auth.uid(),target,case when lock_account then 'lock' else 'unlock' end,array['locked'],btrim(reason));
end;
$$;

-- Reserve an audit event before an external Auth operation; finish only using trusted server credentials.
create function public.admin_account_request(actor uuid,operation text,target_code text,reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare target uuid; address text; language text; event_id bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(204002,1);
  perform cep_core.require_account_admin(actor);
  perform cep_core.validate_account_reason(reason);
  if operation='recovery' then
    select id,email,locale into target,address,language
    from cep_core.account_directory where code=target_code and not locked and not auth_banned;
    if target is null then raise exception 'Account unavailable' using errcode='42501'; end if;
    if address ~* '(@|\.)example\.(com|net|org)$|(@|\.)localhost$|\.(invalid|test|example)$' then
      raise exception 'Recovery mailbox unavailable' using errcode='P0001';
    end if;
  elsif operation is distinct from 'create' then
    raise exception 'Invalid operation' using errcode='22023';
  end if;
  insert into cep_core.account_audit(actor_id,target_id,action,fields,reason,outcome)
    values(actor,target,operation,case when operation='create' then array['email'] else '{}'::text[] end,btrim(reason),'pending')
    returning id into event_id;
  return jsonb_build_object('event_id',event_id::text,'target',target,'email',address,'locale',language);
end;
$$;
create function public.admin_account_finish(event_id bigint,actor uuid,target uuid,succeeded boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare entry cep_core.account_audit%rowtype;
begin
  select * into strict entry from cep_core.account_audit where id=event_id and actor_id=actor for update;
  if succeeded is null or entry.action not in ('create','recovery')
     or (entry.action='recovery' and target is distinct from entry.target_id)
     or (entry.action='create' and succeeded and not exists(select 1 from cep_core.account_directory where id=target)) then
    raise exception 'Invalid audit completion' using errcode='22023';
  end if;
  if entry.outcome <> 'pending' then
    if entry.outcome = (case when succeeded then 'success' else 'failed' end) and entry.target_id is not distinct from target then
      return;
    end if;
    raise exception 'Audit event already completed' using errcode='22023';
  end if;
  update cep_core.account_audit set target_id=coalesce(entry.target_id,target),outcome=case when succeeded then 'success' else 'failed' end
    where id=event_id;
end;
$$;

revoke all on function cep_core.account_code(bigint),cep_core.provision_account(),cep_core.guard_account_code(),
 cep_core.require_account_admin(uuid),cep_core.validate_account_reason(text) from public,anon,authenticated,service_role;
revoke all on function public.admin_accounts(text,text,text,text,text,integer),public.admin_account(text),
 public.admin_account_update(text,text,text,text),public.admin_account_lock(text,boolean,text),
 public.admin_account_request(uuid,text,text,text),public.admin_account_finish(bigint,uuid,uuid,boolean)
 from public,anon,authenticated,service_role;
grant execute on function public.admin_accounts(text,text,text,text,text,integer),public.admin_account(text),
 public.admin_account_update(text,text,text,text),public.admin_account_lock(text,boolean,text) to authenticated;
grant execute on function public.admin_account_request(uuid,text,text,text),
 public.admin_account_finish(bigint,uuid,uuid,boolean) to service_role;
commit;
