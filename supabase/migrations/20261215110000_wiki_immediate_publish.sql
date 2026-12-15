-- Authorized Wiki Editors can save and publish in one atomic operation.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

create function public.wiki_publish_draft(school_slug text, target uuid,
  expected_updated_at timestamptz, fields jsonb, content jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  selected public.university_revisions;
  school public.universities;
  saved jsonb;
begin
  if not cep_wiki.has_staff_role('editor') then
    raise exception 'Wiki editor access required' using errcode = '42501';
  end if;
  if target is not null then
    select * into school from public.universities where slug = school_slug for update;
    select * into selected from public.university_revisions where id = target and university_id = school.id for update;
    if not found or selected.status not in ('draft','pending_review') or exists (
      select 1 from public.university_revisions where university_id=school.id and development_sample
    ) then raise exception 'Real editable Wiki revision required' using errcode='42501'; end if;
    if expected_updated_at is distinct from selected.updated_at then
      raise exception 'Revision was changed' using errcode='40001';
    end if;
  end if;
  if target is null or selected.status = 'draft' then
    if fields is null or content is null then raise exception 'Draft content required' using errcode='22023'; end if;
    saved := public.wiki_save_draft(school_slug,target,expected_updated_at,fields,content);
    select * into strict selected from public.university_revisions where id=(saved->>'id')::uuid for update;
    select * into strict school from public.universities where id=selected.university_id for update;
  elsif fields is not null or content is not null then
    -- Pending review is read-only: publish its saved content, never overwrite it silently.
    raise exception 'Only saved review content can be published' using errcode='22023';
  end if;
  if selected.development_sample or not exists (
    select 1 from public.university_translations where revision_id=selected.id and locale='vi' and btrim(name)<>''
  ) or not exists (
    select 1 from public.content_sources where revision_id=selected.id and verified_at is not null
  ) then raise exception 'Vietnamese name and verified source required' using errcode='23514'; end if;
  if school.published_revision_id is not null then
    update public.university_revisions set status='archived' where id=school.published_revision_id;
    insert into public.content_reviews(revision_id,actor_id,action,from_status,to_status)
      values(school.published_revision_id,auth.uid(),'transition','published','archived');
  end if;
  update public.university_revisions set status='published',published_at=clock_timestamp() where id=selected.id;
  update public.universities set published_revision_id=selected.id where id=school.id;
  insert into public.content_reviews(revision_id,actor_id,action,from_status,to_status,note)
    values(selected.id,auth.uid(),'transition',selected.status,'published','Direct publication by Wiki Editor');
  return (select jsonb_build_object('id',id,'updated_at',updated_at) from public.university_revisions where id=selected.id);
end;
$$;
revoke all on function public.wiki_publish_draft(text,uuid,timestamptz,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.wiki_publish_draft(text,uuid,timestamptz,jsonb,jsonb) to authenticated;

create or replace function public.wiki_v1_capabilities() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select case when cep_wiki.has_staff_role() then jsonb_build_object(
    'rankings',true,'translation',true,'media',true,'selfReview',true,'immediatePublish',true) else null end;
$$;
notify pgrst,'reload schema';
commit;
