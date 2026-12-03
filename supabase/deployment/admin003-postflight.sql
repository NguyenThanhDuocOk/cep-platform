begin read only;

select version, name, cardinality(statements) as statement_count
from supabase_migrations.schema_migrations order by version;

select to_regprocedure('public.set_user_role(uuid,text,boolean)') is null as reasonless_rpc_retired,
       exists (select 1 from pg_attribute where attrelid = 'cep_core.rbac_audit_logs'::regclass
         and attname = 'reason' and atttypid = 'text'::regtype and not attisdropped) as audit_reason_present,
       (select count(*) from cep_core.user_roles where role_code = 'super_admin'
         and cep_core.is_eligible(user_id)) as eligible_super_admins;

with hidden as (
  select user_id from cep_core.excluded_users
  union select id from auth.users where raw_app_meta_data->>'cep_account_type' = 'development_preview'
)
select (select count(*) from cep_core.user_roles join hidden using (user_id)) as preview_assignments,
       (select count(*) from cep_core.account_directory a join hidden h on h.user_id = a.id) as preview_directory_rows,
       (select count(*) from cep_core.accounts) as accounts,
       (select count(*) from cep_core.user_roles) as memberships,
       (select count(*) from cep_core.rbac_audit_logs) as rbac_events,
       (select count(*) from cep_core.account_audit) as account_events;

select p.oid::regprocedure as endpoint, p.proowner::regrole as owner, p.provolatile, p.prosecdef, p.proconfig,
       has_function_privilege('anon', p.oid, 'execute') as guest_execute,
       has_function_privilege('authenticated', p.oid, 'execute') as member_execute,
       has_function_privilege('service_role', p.oid, 'execute') as service_execute
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('admin_role_catalog','admin_audit_history','set_user_role')
order by p.oid::regprocedure::text;

rollback;
