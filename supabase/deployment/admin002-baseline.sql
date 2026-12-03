-- Read-only Development baseline, shared by backup capture and migration preflight.
do $$
begin
  if current_database() <> 'postgres' or current_user <> 'postgres'
     or current_setting('server_version_num')::int / 10000 <> 17
     or to_regclass('cep_wiki.preview_users') is null
     or to_regclass('auth.users') is null or to_regclass('public.profiles') is null
     or to_regclass('cep_core.user_roles') is null
     or to_regclass('cep_core.excluded_users') is null
     or to_regprocedure('cep_core.is_eligible(uuid)') is null
     or to_regprocedure('public.admin_dashboard_metrics(boolean)') is null then
    raise exception 'Expected pre-ADMIN-002 Development schema';
  end if;
  if (select array_agg(version || ':' || name order by version) from supabase_migrations.schema_migrations)
     is distinct from array['20261130063458:university_wiki','20261130074003:development_preview',
                              '20261201090000:shared_profile_rbac','20261202090000:admin_dashboard_metrics'] then
    raise exception 'Unexpected pre-ADMIN-002 Development migration history';
  end if;
  if to_regclass('cep_core.accounts') is not null or to_regclass('cep_core.account_directory') is not null
     or to_regclass('cep_core.account_code_seq') is not null or to_regclass('cep_core.account_audit') is not null
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'public' and p.proname in ('admin_accounts','admin_account',
                'admin_account_update','admin_account_lock','admin_account_request','admin_account_finish')) then
    raise exception 'ADMIN-002 objects already exist';
  end if;
end;
$$;
