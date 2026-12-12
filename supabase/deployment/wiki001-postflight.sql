-- Read-only WIKI-001 Development postflight.
begin read only;
set local search_path = pg_catalog;
do $$
declare
  signature text;
begin
  foreach signature in array array[
    'public.wiki_save_draft(text,uuid,timestamptz,jsonb,jsonb)', 'public.wiki_copy_draft(text,uuid)',
    'public.wiki_add_reference(text,text,jsonb,uuid)', 'public.wiki_list_universities(text,text,uuid,integer)',
    'public.wiki_get_revision(text,uuid)', 'public.wiki_review_revision(uuid,timestamptz,text,text)',
    'public.transition_university_revision(uuid,public.university_revision_status,text)'
  ] loop
    if not exists (select 1 from pg_proc p where p.oid = to_regprocedure(signature)
      and p.proowner = current_user::regrole and p.proconfig = array['search_path=""']
      and has_function_privilege('authenticated', p.oid, 'execute')
      and not has_function_privilege('anon', p.oid, 'execute')
      and not has_function_privilege('service_role', p.oid, 'execute')
      and not exists (select 1 from aclexplode(p.proacl) acl
        where acl.privilege_type = 'EXECUTE' and acl.grantee not in (p.proowner, 'authenticated'::regrole))) then
      raise exception 'Unexpected Wiki endpoint settings: %', signature;
    end if;
  end loop;
  if has_function_privilege('authenticated',
    'cep_wiki.transition_university_revision(uuid,public.university_revision_status,text)', 'execute')
    or exists (select 1 from public.university_revisions where development_sample and status = 'published') then
    raise exception 'Unexpected Wiki editorial boundary';
  end if;
end;
$$;
do $$
begin
  if current_database() <> 'postgres' or current_user <> 'postgres'
    or to_regclass('cep_wiki.preview_users') is null
    or (select array_agg(version || ':' || name order by version) from supabase_migrations.schema_migrations)
      is distinct from array['20261130063458:university_wiki','20261130074003:development_preview',
        '20261201090000:shared_profile_rbac','20261202090000:admin_dashboard_metrics',
        '20261202150000:admin_accounts','20261203100000:admin_roles_audit','20261207100000:wiki_cms']
    or (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname in ('universities','university_revisions','university_translations',
        'content_sources','programs','admission_cycles','admission_requirements','scholarships','cost_items',
        'housing_options','required_documents','university_media','content_reviews','cities','provinces','majors')
        and c.relrowsecurity) <> 16
    or exists (select 1 from cep_core.user_roles r join cep_core.excluded_users e using(user_id))
    or to_regprocedure('public.set_user_role(uuid,text,boolean,text,boolean)') is null
    or to_regprocedure('public.admin_account(text)') is null then
    raise exception 'Unexpected WIKI-001 Development postflight';
  end if;
end;
$$;
select version,name,cardinality(statements) as statement_count from supabase_migrations.schema_migrations order by version;
select count(*) as universities,(select count(*) from public.university_revisions where development_sample) as demo_revisions,
  (select count(*) from public.university_revisions where development_sample and status='published') as published_demos
from public.universities;
rollback;
