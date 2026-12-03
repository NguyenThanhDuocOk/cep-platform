-- Read-only Development baseline shared by backup capture and deployment.
do $$
begin
  if current_database() <> 'postgres' or current_user <> 'postgres'
     or current_setting('server_version_num')::int / 10000 <> 17
     or to_regclass('cep_wiki.preview_users') is null
     or to_regclass('cep_core.accounts') is null or to_regclass('cep_core.account_directory') is null
     or to_regclass('cep_core.account_audit') is null or to_regclass('cep_core.rbac_audit_logs') is null
     or to_regclass('cep_core.user_roles') is null or to_regclass('cep_core.role_permissions') is null
     or to_regprocedure('cep_core.require_account_admin(uuid)') is null
     or to_regprocedure('cep_core.validate_account_reason(text)') is null
     or to_regprocedure('cep_core.is_eligible(uuid)') is null
     or to_regprocedure('cep_core.audit_rbac()') is null
     or to_regprocedure('public.set_user_role(uuid,text,boolean)') is null
     or to_regprocedure('public.admin_dashboard_metrics(boolean)') is null
     or to_regprocedure('public.admin_accounts(text,text,text,text,text,integer)') is null
     or to_regprocedure('public.admin_account(text)') is null
     or to_regprocedure('public.admin_account_lock(text,boolean,text)') is null then
    raise exception 'Expected pre-ADMIN-003 Development schema';
  end if;
  if (select array_agg(version || ':' || name order by version) from supabase_migrations.schema_migrations)
     is distinct from array['20261130063458:university_wiki','20261130074003:development_preview',
       '20261201090000:shared_profile_rbac','20261202090000:admin_dashboard_metrics','20261202150000:admin_accounts']
     or not exists (select 1 from supabase_migrations.schema_migrations
       where version = '20261202150000' and cardinality(statements) = 31) then
    raise exception 'Unexpected pre-ADMIN-003 Development migration history';
  end if;
  if exists (select 1 from pg_attribute where attrelid = 'cep_core.rbac_audit_logs'::regclass
              and attname = 'reason' and not attisdropped)
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and (p.proname in ('admin_role_catalog','admin_audit_history')
         or (p.proname = 'set_user_role' and p.oid <> 'public.set_user_role(uuid,text,boolean)'::regprocedure))) then
    raise exception 'ADMIN-003 objects already exist';
  end if;
  if not exists (select 1 from cep_core.user_roles r where r.role_code = 'super_admin' and cep_core.is_eligible(r.user_id))
     or (select count(*) from cep_core.role_permissions where role_code = 'super_admin'
         and permission_code in ('admin.access','core.roles.manage')) <> 2
     or exists (select 1 from cep_core.user_roles r join cep_core.excluded_users e using (user_id))
     or exists (select 1 from cep_wiki.preview_users v join cep_core.accounts a using (user_id)) then
    raise exception 'Unexpected Super Admin or Preview baseline';
  end if;
end;
$$;
