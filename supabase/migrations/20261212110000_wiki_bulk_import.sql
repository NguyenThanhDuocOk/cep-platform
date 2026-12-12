begin;
create table cep_wiki.import_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  batch_hash text not null,
  slug text not null,
  revision_id uuid not null references public.university_revisions(id),
  created_at timestamptz not null default clock_timestamp(),
  primary key(user_id,batch_hash,slug)
);
revoke all on cep_wiki.import_receipts from public,anon,authenticated,service_role;
create function public.wiki_import_drafts(batch_hash text, records jsonb, allow_updates boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  selected public.university_revisions;
  school_id uuid;
  target_id uuid;
  expected timestamptz;
  saved jsonb;
  results jsonb := '[]';
  error_code text;
begin
  if not cep_wiki.has_staff_role('editor') then raise exception 'Wiki editor required' using errcode='42501'; end if;
  if batch_hash !~ '^[a-f0-9]{64}$' or jsonb_typeof(records) <> 'array' or jsonb_array_length(records)>200 then
    raise exception 'Invalid import batch' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||batch_hash,20261213));
  for item in select value from jsonb_array_elements(records) loop
    begin
      if not coalesce(item->>'action' in ('create','update'),false) or item->>'slug' is null then raise exception 'Invalid import action' using errcode='22023'; end if;
      if exists(select 1 from cep_wiki.import_receipts r where r.user_id=auth.uid() and r.batch_hash=wiki_import_drafts.batch_hash and r.slug=item->>'slug') then
        results:=results||jsonb_build_array(jsonb_build_object('slug',item->>'slug','status','skip')); continue;
      end if;
      target_id:=null; expected:=null; school_id:=null;
      select id into school_id from public.universities where slug=item->>'slug' for update;
      if item->>'action'='create' and school_id is not null then raise exception 'University already exists' using errcode='23505'; end if;
      if item->>'action'='update' then
        if not allow_updates or school_id is null or exists(select 1 from public.university_revisions where university_id=school_id and development_sample) then
          raise exception 'Import update not authorized' using errcode='42501'; end if;
        select * into selected from public.university_revisions where university_id=school_id order by version_no desc limit 1 for update;
        if not found or selected.id is distinct from (item->>'target')::uuid or selected.updated_at is distinct from (item->>'expected')::timestamptz then
          raise exception 'Import preview is outdated' using errcode='40001'; end if;
        if selected.status='pending_review' then raise exception 'Revision is in review' using errcode='55000'; end if;
        if selected.status='draft' then target_id:=selected.id; expected:=selected.updated_at;
        else
          target_id:=public.wiki_copy_draft(item->>'slug',selected.id);
          select updated_at into expected from public.university_revisions where id=target_id;
        end if;
      end if;
      saved:=public.wiki_save_draft(item->>'slug',target_id,expected,item->'fields',item->'content');
      insert into cep_wiki.import_receipts(user_id,batch_hash,slug,revision_id)
        values(auth.uid(),wiki_import_drafts.batch_hash,item->>'slug',(saved->>'id')::uuid);
      results:=results||jsonb_build_array(jsonb_build_object('slug',item->>'slug','status',item->>'action','revision',saved->>'id'));
    exception when others then
      get stacked diagnostics error_code=returned_sqlstate;
      results:=results||jsonb_build_array(jsonb_build_object('slug',item->>'slug','status','error','code',error_code));
    end;
  end loop;
  return results;
end;
$$;
revoke all on function public.wiki_import_drafts(text,jsonb,boolean) from public,anon,authenticated,service_role;
grant execute on function public.wiki_import_drafts(text,jsonb,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
