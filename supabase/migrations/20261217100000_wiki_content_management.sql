begin;

alter table public.universities add column cms_visibility text
  check (cms_visibility in ('hidden', 'trash'));
alter table public.universities add column cms_restore_revision_id uuid,
  add constraint wiki_restore_revision_fk foreign key (id,cms_restore_revision_id)
    references public.university_revisions(university_id,id),
  add constraint wiki_restore_pointer_in_trash check (cms_restore_revision_id is null or cms_visibility='trash');
alter table public.universities add constraint wiki_hidden_has_no_public_pointer
  check (cms_visibility is null or published_revision_id is null);

-- Keep all compatibility RPCs and existing RLS policies. The same draft guard
-- now excludes trash and demo content, including access through direct RLS writes.
create or replace function cep_wiki.can_edit_revision(target_revision uuid) returns boolean
language sql stable strict security definer set search_path = '' as $$
  select cep_wiki.has_staff_role('editor') and exists (
    select 1 from public.university_revisions r join public.universities u on u.id=r.university_id
    where r.id=target_revision and r.status='draft' and not r.development_sample
      and u.cms_visibility is distinct from 'trash'
  );
$$;

create function cep_wiki.guard_trashed_revision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from public.universities where id=new.university_id and cms_visibility='trash') then
    raise exception 'Restore the university before editing' using errcode='42501';
  end if;
  return new;
end;
$$;
create trigger wiki_guard_trashed_revision before insert or update on public.university_revisions
  for each row execute function cep_wiki.guard_trashed_revision();

create function cep_wiki.clear_hidden_on_publication() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.published_revision_id is not null and old.cms_visibility='hidden' then
    new.cms_visibility := null;
  end if;
  return new;
end;
$$;
create trigger wiki_clear_hidden_on_publication before update of published_revision_id on public.universities
  for each row execute function cep_wiki.clear_hidden_on_publication();

create function public.wiki_manage_university(school_slug text, target uuid,
  expected_updated_at timestamptz, operation text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  school public.universities;
  latest public.university_revisions;
begin
  if not cep_wiki.has_staff_role('editor') then
    raise exception 'Wiki editor required' using errcode='42501';
  end if;
  select * into school from public.universities where slug=school_slug for update;
  select * into latest from public.university_revisions where university_id=school.id order by version_no desc limit 1 for update;
  if not found or exists(select 1 from public.university_revisions where university_id=school.id and development_sample) then
    raise exception 'Real Wiki university required' using errcode='42501';
  end if;
  if target is distinct from latest.id or expected_updated_at is distinct from latest.updated_at then
    raise exception 'Revision changed' using errcode='40001';
  end if;
  if operation='restore' then
    if school.cms_visibility is distinct from 'trash' then raise exception 'University is not in Trash' using errcode='55000'; end if;
    update public.universities set cms_visibility=case when school.cms_restore_revision_id is null and exists(
      select 1 from public.university_revisions where university_id=school.id and published_at is not null
    ) then 'hidden' end,cms_restore_revision_id=null where id=school.id;
    if school.cms_restore_revision_id is not null then
      if not exists(select 1 from public.university_translations where revision_id=school.cms_restore_revision_id
        and locale='vi' and btrim(name)<>'') or not exists(select 1 from public.content_sources
        where revision_id=school.cms_restore_revision_id and verified_at is not null) then
        raise exception 'Archived version needs verified content' using errcode='23514';
      end if;
      update public.university_revisions set status='published' where id=school.cms_restore_revision_id and status='archived';
      if not found then raise exception 'Previous public version changed' using errcode='40001'; end if;
      update public.universities set published_revision_id=school.cms_restore_revision_id where id=school.id;
      insert into public.content_reviews(revision_id,actor_id,action,from_status,to_status,note)
        values(school.cms_restore_revision_id,auth.uid(),'transition','archived','published','wiki.restore');
    end if;
    update public.university_revisions set updated_at=clock_timestamp() where id=latest.id;
  elsif school.cms_visibility='trash' then
    raise exception 'Restore the university first' using errcode='42501';
  elsif operation='edit' then
    if latest.status='draft' then return latest.id; end if;
    if latest.status='pending_review' then
      -- Preserve the legacy submission and any approval as history before copying.
      update public.university_revisions set status='rejected' where id=latest.id;
      insert into public.content_reviews(revision_id,actor_id,action,from_status,to_status,note)
        values(latest.id,auth.uid(),'transition','pending_review','rejected','wiki.reopen');
    end if;
    return public.wiki_copy_draft(school_slug,latest.id);
  elsif operation in ('hide','trash') then
    if operation='hide' and school.published_revision_id is null then
      raise exception 'No public version to unpublish' using errcode='55000';
    end if;
    if school.published_revision_id is not null then
      update public.university_revisions set status='archived' where id=school.published_revision_id;
      insert into public.content_reviews(revision_id,actor_id,action,from_status,to_status,note)
        values(school.published_revision_id,auth.uid(),'transition','published','archived','wiki.'||operation);
    end if;
    update public.university_revisions set updated_at=clock_timestamp() where id=latest.id;
    update public.universities set published_revision_id=null,
      cms_visibility=case when operation='trash' then 'trash' else 'hidden' end,
      cms_restore_revision_id=case when operation='trash' then school.published_revision_id end where id=school.id;
  else
    raise exception 'Invalid Wiki action' using errcode='22023';
  end if;
  insert into public.content_reviews(revision_id,actor_id,action,entity_table,entity_id,note)
    values(latest.id,auth.uid(),'updated','university_revisions',latest.id,'wiki.'||operation);
  return latest.id;
end;
$$;

create function public.wiki_list_content(search text, state text, city uuid, requested_page integer) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  if not cep_wiki.has_staff_role() then raise exception 'Wiki staff required' using errcode='42501'; end if;
  with latest as (
    select u.slug,u.published_revision_id,r.id,r.status,r.city_id,r.updated_at,r.version_no,
      coalesce(u.cms_visibility,case when u.published_revision_id is not null then 'published'
        when r.status='archived' then 'hidden' else 'draft' end) as cms_state,
      coalesce((select jsonb_object_agg(t.locale,t.name) from public.university_translations t where t.revision_id=r.id),'{}') as names
    from public.universities u
    cross join lateral (select * from public.university_revisions r where r.university_id=u.id order by r.version_no desc limit 1) r
    where not exists(select 1 from public.university_revisions s where s.university_id=u.id and s.development_sample)
  ), filtered as (
    select * from latest l where (city is null or l.city_id=city)
      and case when state is null then l.cms_state<>'trash' else l.cms_state=state end
      and (nullif(btrim(search),'') is null or strpos(lower(l.slug),lower(btrim(search)))>0
        or exists(select 1 from jsonb_each_text(l.names) n where strpos(lower(n.value),lower(btrim(search)))>0))
  ), paging as (
    select count(*) as total, least(greatest(coalesce(requested_page,1),1),greatest(1,(count(*)+19)/20)) as page from filtered
  )
  select jsonb_build_object('total',p.total,'page',p.page,'items',coalesce((
    select jsonb_agg(to_jsonb(f) order by f.updated_at desc,f.slug)
    from (select * from filtered order by updated_at desc,slug limit 20 offset ((p.page-1)*20)) f
  ),'[]')) into result from paging p;
  return result;
end;
$$;

create function public.wiki_content_visibility(school_slug text) returns text
language sql stable security invoker set search_path = '' as $$
  select cms_visibility from public.universities where slug=school_slug and cep_wiki.has_staff_role();
$$;

revoke all on function cep_wiki.guard_trashed_revision(),cep_wiki.clear_hidden_on_publication(),
  public.wiki_manage_university(text,uuid,timestamptz,text),public.wiki_list_content(text,text,uuid,integer),
  public.wiki_content_visibility(text) from public,anon,authenticated,service_role;
grant execute on function public.wiki_manage_university(text,uuid,timestamptz,text),
  public.wiki_list_content(text,text,uuid,integer),public.wiki_content_visibility(text) to authenticated;

alter table cep_wiki.media_assets add column cms_managed boolean not null default false,
  add column cleanup_pending boolean not null default false;

create function public.wiki_register_managed_media(target uuid,width integer,height integer,
  usage_rights text,attribution text,source_url text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare reservation jsonb;
begin
  reservation := public.wiki_register_media(target,width,height,usage_rights,attribution,source_url);
  update cep_wiki.media_assets set cms_managed=true where id=(reservation->>'id')::uuid;
  return reservation;
end;
$$;

create function public.wiki_attach_media(target uuid,expected_updated_at timestamptz,asset uuid,
  kind text,replace_row uuid,source uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  draft public.university_revisions;
  uploaded cep_wiki.media_assets;
  image public.university_media;
begin
  if not cep_wiki.can_edit_revision(target) then raise exception 'Editable Wiki draft required' using errcode='42501'; end if;
  perform 1 from public.universities u join public.university_revisions r on r.university_id=u.id
    where r.id=target and u.cms_visibility is distinct from 'trash' for update of u;
  if not found then raise exception 'Restore the university first' using errcode='42501'; end if;
  select * into draft from public.university_revisions where id=target and status='draft' for update;
  if not found or draft.updated_at is distinct from expected_updated_at then
    raise exception 'Draft changed' using errcode='40001';
  end if;
  select * into uploaded from cep_wiki.media_assets a where a.id=asset and a.university_id=draft.university_id
    and a.uploaded_by=auth.uid() and a.cms_managed and not a.cleanup_pending for update;
  if not found or not exists(select 1 from storage.objects where bucket_id='wiki-media' and name=uploaded.object_path) then
    raise exception 'Verified media upload missing' using errcode='55000';
  end if;
  if kind is null or kind not in ('logo','cover','gallery') or not exists(select 1 from public.content_sources
    where id=source and revision_id=target and url=uploaded.source_url) then
    raise exception 'Invalid image type or source' using errcode='22023';
  end if;
  update cep_wiki.media_assets set ready=true where id=asset;
  if replace_row is not null then
    update public.university_media m set asset_id=asset,asset_url='/api/wiki/media/'||asset::text||'/',
      attribution=uploaded.attribution,usage_rights=uploaded.usage_rights,source_id=source
      where m.id=replace_row and m.revision_id=target
        and (m.kind=wiki_attach_media.kind or (m.kind='wide_cover' and wiki_attach_media.kind='cover'))
      returning * into image;
    if not found then raise exception 'Image changed' using errcode='40001'; end if;
  else
    insert into public.university_media(revision_id,kind,asset_id,asset_url,position,attribution,usage_rights,source_id)
      values(target,kind,asset,'/api/wiki/media/'||asset::text||'/',
        (select coalesce(max(m.position),-1)+1 from public.university_media m where m.revision_id=target),
        uploaded.attribution,uploaded.usage_rights,source) returning * into image;
  end if;
  return jsonb_build_object('row',to_jsonb(image),'updated_at',
    (select updated_at from public.university_revisions where id=target));
end;
$$;

-- Make attachment and garbage collection mutually exclusive, including legacy saves.
create or replace function cep_wiki.guard_media_asset() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.asset_id is not null then
    perform 1 from cep_wiki.media_assets a join public.university_revisions r on r.university_id=a.university_id
      where r.id=new.revision_id and a.id=new.asset_id and a.ready and not a.cleanup_pending for share of a;
    if not found or new.asset_url <> '/api/wiki/media/'||new.asset_id::text||'/' then
      raise exception 'Invalid university media reference' using errcode='23514';
    end if;
  elsif new.asset_url like '/api/wiki/media/%' then
    raise exception 'Media asset required' using errcode='23514';
  end if;
  return new;
end;
$$;

-- Use Storage API for the physical deletion, never delete storage.objects directly.
-- Failed deletions remain claimed and can be retried. Historical references protect the asset.
create function public.wiki_claim_media_cleanup(failed_asset uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare candidate uuid; removed jsonb := '[]'; path text;
begin
  for candidate in select a.id from cep_wiki.media_assets a where a.cms_managed
    and (a.ready or a.cleanup_pending or a.created_at < clock_timestamp()-interval '1 hour' or a.id=failed_asset)
    and not exists(select 1 from public.university_media where asset_id=a.id)
    order by a.created_at limit 20 for update of a skip locked
  loop
    if not exists(select 1 from public.university_media where asset_id=candidate) then
      update cep_wiki.media_assets set ready=false,cleanup_pending=true where id=candidate returning object_path into path;
      removed := removed || jsonb_build_array(jsonb_build_object('id',candidate,'path',path));
    end if;
  end loop;
  return removed;
end;
$$;
create function public.wiki_complete_media_cleanup(asset uuid) returns void
language sql security definer set search_path = '' as $$
  delete from cep_wiki.media_assets a where a.id=asset and a.cleanup_pending
    and not exists(select 1 from storage.objects o where o.bucket_id='wiki-media' and o.name=a.object_path)
    and not exists(select 1 from public.university_media m where m.asset_id=a.id);
$$;
revoke all on function public.wiki_register_managed_media(uuid,integer,integer,text,text,text),
  public.wiki_attach_media(uuid,timestamptz,uuid,text,uuid,uuid),public.wiki_claim_media_cleanup(uuid),
  public.wiki_complete_media_cleanup(uuid) from public,anon,authenticated,service_role;
grant execute on function public.wiki_register_managed_media(uuid,integer,integer,text,text,text),
  public.wiki_attach_media(uuid,timestamptz,uuid,text,uuid,uuid) to authenticated;
grant execute on function public.wiki_claim_media_cleanup(uuid),public.wiki_complete_media_cleanup(uuid) to service_role;

create table cep_wiki.major_history (
  id uuid primary key default gen_random_uuid(), major_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('insert','update','delete')),
  before_value jsonb, after_value jsonb, created_at timestamptz not null default clock_timestamp()
);
alter table cep_wiki.major_history enable row level security;
revoke all on cep_wiki.major_history from public,anon,authenticated,service_role;
create function cep_wiki.audit_major() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into cep_wiki.major_history(major_id,actor_id,action,before_value,after_value)
    values(case when tg_op='DELETE' then old.id else new.id end,auth.uid(),lower(tg_op),
      case when tg_op<>'INSERT' then to_jsonb(old) end,case when tg_op<>'DELETE' then to_jsonb(new) end);
  return null;
end;
$$;
create trigger wiki_audit_major after insert or update or delete on public.majors
  for each row execute function cep_wiki.audit_major();

create function public.wiki_manage_major(major uuid,expected_names jsonb,new_names jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare previous jsonb;
begin
  if not cep_wiki.has_staff_role('editor') then raise exception 'Wiki editor required' using errcode='42501'; end if;
  select names into previous from public.majors where id=major for update;
  if not found or previous is distinct from expected_names then raise exception 'Major changed' using errcode='40001'; end if;
  -- Shared reference labels are part of historical and public university records.
  if exists(select 1 from public.programs where major_id=major) then
    raise exception 'This major is referenced by a university version' using errcode='23503';
  end if;
  if new_names is null then delete from public.majors where id=major;
  else update public.majors set names=new_names where id=major;
  end if;
end;
$$;
revoke all on function cep_wiki.audit_major(),public.wiki_manage_major(uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.wiki_manage_major(uuid,jsonb,jsonb) to authenticated;

create or replace function public.wiki_v1_capabilities() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select case when cep_wiki.has_staff_role() then jsonb_build_object('rankings',true,'translation',true,
    'media',true,'selfReview',true,'immediatePublish',true,'contentManagement',true) else null end;
$$;
notify pgrst,'reload schema';
commit;
