-- Read-only preflight. Development only, immediately before a verified recovery point.
do $$
begin
  if current_database() <> 'postgres' or current_user <> 'postgres'
    or to_regclass('cep_wiki.preview_users') is null
    or to_regclass('storage.objects') is null
    or to_regclass('storage.buckets') is null
    or to_regprocedure('public.wiki_save_draft(text,uuid,timestamptz,jsonb,jsonb)') is null
    or to_regprocedure('public.admin_account(text)') is null
    or to_regprocedure('public.wiki_v1_capabilities()') is not null
    or (select array_agg(version || ':' || name order by version) from supabase_migrations.schema_migrations)
      is distinct from array['20261130063458:university_wiki', '20261130074003:development_preview',
        '20261201090000:shared_profile_rbac', '20261202090000:admin_dashboard_metrics',
        '20261202150000:admin_accounts', '20261203100000:admin_roles_audit', '20261207100000:wiki_cms']
    or exists(select 1 from public.university_revisions where development_sample and status='published') then
    raise exception 'Unexpected pre-Wiki-V1 Development baseline';
  end if;
end;
$$;
