begin read only;

select version, name, cardinality(statements) as statement_count
from supabase_migrations.schema_migrations where version = '20261202150000';

with eligible as (
  select u.id from auth.users u
  where nullif(u.email, '') is not null
    and (u.raw_app_meta_data->>'cep_account_type') is distinct from 'development_preview'
    and not exists (select 1 from cep_core.excluded_users e where e.user_id = u.id)
)
select count(*) filter (where a.user_id is null) as missing_codes,
       count(*) filter (where e.id is null) as codes_outside_current_scope,
       count(a.user_id) as accounts,
       count(*) filter (where a.locked) as locked_accounts,
       (select count(*) from cep_core.account_audit) as audit_events
from eligible e full join cep_core.accounts a on a.user_id = e.id;

select p.oid::regprocedure as endpoint, p.proowner::regrole as owner, p.prosecdef, p.proconfig,
       has_function_privilege('anon', p.oid, 'execute') as guest_execute,
       has_function_privilege('authenticated', p.oid, 'execute') as member_execute,
       has_function_privilege('service_role', p.oid, 'execute') as server_execute
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('admin_accounts', 'admin_account',
  'admin_account_update', 'admin_account_lock', 'admin_account_request', 'admin_account_finish')
order by p.oid::regprocedure::text;

rollback;
