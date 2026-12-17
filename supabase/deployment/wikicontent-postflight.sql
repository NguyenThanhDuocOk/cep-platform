-- Run read-only after commit, using the verified Development connection.
do $$
declare signature text; caller text; endpoint record;
begin
  if (select array_agg(version || ':' || name order by version) from supabase_migrations.schema_migrations)
    is distinct from array['20261130063458:university_wiki', '20261130074003:development_preview',
      '20261201090000:shared_profile_rbac', '20261202090000:admin_dashboard_metrics',
      '20261202150000:admin_accounts', '20261203100000:admin_roles_audit', '20261207100000:wiki_cms',
      '20261212100000:wiki_v1_editor', '20261212110000:wiki_bulk_import',
      '20261212120000:wiki_media', '20261212130000:wiki_member_research', '20261215100000:wiki_self_review', '20261215110000:wiki_immediate_publish',
      '20261217100000:wiki_content_management'] then
    raise exception 'Unexpected Wiki V1 migration ledger';
  end if;
  for endpoint in select * from (values
    ('public.wiki_save_draft(text,uuid,timestamptz,jsonb,jsonb)',false),
    ('public.wiki_copy_draft(text,uuid)',false),
    ('public.wiki_translation_request(text,integer,jsonb)',false),
    ('public.wiki_import_drafts(text,jsonb,boolean)',false),
    ('public.wiki_register_media(uuid,integer,integer,text,text,text)',false),
    ('public.wiki_finish_media(uuid)',false),
    ('public.wiki_saved_universities()',false),
    ('public.wiki_save_university(text,text)',false),
    ('public.wiki_media_asset(uuid)',true)
  ) as rpc(signature,public_read) loop
    if not exists(select 1 from pg_proc p where p.oid=to_regprocedure(endpoint.signature)
      and p.prosecdef and p.proconfig=array['search_path=""']
      and p.proowner=current_user::regrole
      and has_function_privilege('authenticated',p.oid,'execute')
      and has_function_privilege('anon',p.oid,'execute')=endpoint.public_read
      and not has_function_privilege('service_role',p.oid,'execute')
      and not exists(select 1 from aclexplode(p.proacl) a where a.privilege_type='EXECUTE'
        and a.grantee not in(p.proowner,'authenticated'::regrole,
          case when endpoint.public_read then 'anon'::regrole else p.proowner end))) then
      raise exception 'Unexpected V1 endpoint grants/settings: %',endpoint.signature;
    end if;
  end loop;
  if exists(select 1 from pg_class where oid in('public.university_rankings'::regclass,
      'public.saved_universities'::regclass,'public.university_research'::regclass,
      'storage.objects'::regclass) and not relrowsecurity)
    or not exists(select 1 from storage.buckets where id='wiki-media' and not public
      and file_size_limit=8388608 and allowed_mime_types=array['image/webp'])
    or (select count(*) from pg_policy where polrelid='storage.objects'::regclass
      and polname in('wiki_media_restrict_read','wiki_media_restrict_insert',
        'wiki_media_restrict_update','wiki_media_restrict_delete') and not polpermissive) <> 4
    or has_function_privilege('authenticated','public.wiki_save_draft_legacy(text,uuid,timestamptz,jsonb,jsonb)','execute')
    or exists(select 1 from public.university_revisions where development_sample and status='published')
    or to_regprocedure('public.admin_account(text)') is null
    or to_regprocedure('public.current_permissions()') is null then
    raise exception 'Wiki V1 RLS, Storage or platform compatibility check failed';
  end if;
end;
$$;

do $$ begin
 if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('public.wiki_publish_draft(text,uuid,timestamptz,jsonb,jsonb)')
   and p.prosecdef and p.proconfig=array['search_path=""'] and p.proowner=current_user::regrole
   and has_function_privilege('authenticated',p.oid,'execute')
   and not has_function_privilege('anon',p.oid,'execute') and not has_function_privilege('service_role',p.oid,'execute')
   and not exists(select 1 from aclexplode(p.proacl) a where a.grantee not in(p.proowner,'authenticated'::regrole)))
 or has_function_privilege('authenticated','cep_wiki.transition_university_revision(uuid,public.university_revision_status,text)','execute')
 or not exists(select 1 from pg_proc where oid='public.wiki_v1_capabilities()'::regprocedure
   and prosrc like '%immediatePublish%' and prosrc like '%media%' and prosrc like '%selfReview%')
 then raise exception 'Wiki immediate publication grants/capabilities/private boundary failed'; end if;
end; $$;
select version,name,cardinality(statements) as statement_count from supabase_migrations.schema_migrations order by version;

do $$ declare signature text; begin
  foreach signature in array array['public.wiki_manage_university(text,uuid,timestamptz,text)',
    'public.wiki_register_managed_media(uuid,integer,integer,text,text,text)',
    'public.wiki_attach_media(uuid,timestamptz,uuid,text,uuid,uuid)', 'public.wiki_manage_major(uuid,jsonb,jsonb)'] loop
    if not exists (select 1 from pg_proc where oid=to_regprocedure(signature) and prosecdef
      and proconfig=array['search_path=""'] and proowner=current_user::regrole
      and has_function_privilege('authenticated',oid,'execute') and not has_function_privilege('anon',oid,'execute')
      and not has_function_privilege('service_role',oid,'execute')) then raise exception 'Invalid grants: %',signature; end if;
  end loop;
  foreach signature in array array['public.wiki_claim_media_cleanup(uuid)','public.wiki_complete_media_cleanup(uuid)'] loop
    if not has_function_privilege('service_role',signature,'execute') or has_function_privilege('authenticated',signature,'execute')
      or has_function_privilege('anon',signature,'execute') then raise exception 'Invalid cleanup grants: %',signature; end if;
  end loop;
  if not (select relrowsecurity from pg_class where oid='cep_wiki.major_history'::regclass)
    or not exists(select 1 from pg_proc where oid='public.wiki_v1_capabilities()'::regprocedure
      and prosrc like '%contentManagement%' and prosrc like '%media%') then
    raise exception 'Wiki management RLS or capabilities missing';
  end if;
end; $$;
