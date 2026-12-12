-- Read-only baseline reused from the reviewed WIKI-001 deployment package.
do $$
begin
  if current_database() <> 'postgres' or current_user <> 'postgres'
    or to_regclass('cep_wiki.preview_users') is null
    or to_regprocedure('public.set_user_role(uuid,text,boolean,text,boolean)') is null
    or to_regprocedure('public.admin_dashboard_metrics(boolean)') is null
    or to_regprocedure('public.admin_account(text)') is null
    or to_regprocedure('public.transition_university_revision(uuid,public.university_revision_status,text)') is null
    or to_regprocedure('public.wiki_save_draft(text,uuid,timestamptz,jsonb,jsonb)') is not null
    or (select array_agg(version || ':' || name order by version) from supabase_migrations.schema_migrations)
      is distinct from array['20261130063458:university_wiki', '20261130074003:development_preview',
        '20261201090000:shared_profile_rbac', '20261202090000:admin_dashboard_metrics',
        '20261202150000:admin_accounts', '20261203100000:admin_roles_audit'] then
    raise exception 'Unexpected pre-WIKI-001 Development baseline';
  end if;
end;
$$;
