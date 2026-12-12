begin;
create table cep_wiki.media_assets (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id),
  uploaded_by uuid references auth.users(id) on delete set null,
  object_path text not null unique,
  width integer not null check(width between 1 and 1920),
  height integer not null check(height between 1 and 1920),
  usage_rights text not null check(usage_rights in ('owned','licensed','permission','public_domain')),
  attribution text not null check(btrim(attribution)<>''),
  source_url text not null check(source_url ~ '^https?://[^[:space:]]+$'),
  ready boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
alter table cep_wiki.media_assets enable row level security;
revoke all on cep_wiki.media_assets from public,anon,authenticated,service_role;
alter table public.university_media add column asset_id uuid references cep_wiki.media_assets(id);
alter table public.university_media add column attribution text;
alter table public.university_media add column usage_rights text check(usage_rights in ('owned','licensed','permission','public_domain'));
alter table public.university_media drop constraint university_media_kind_check;
alter table public.university_media add constraint university_media_kind_check check(kind in ('logo','cover','wide_cover','gallery'));
alter table public.university_media drop constraint university_media_asset_url_check;
alter table public.university_media add constraint university_media_asset_url_check
  check(asset_url ~ '^(https?://[^[:space:]]+|/images/[^[:space:]]+|/api/wiki/media/[0-9a-f-]{36}/)$');
create unique index university_media_unique_logo on public.university_media(revision_id) where kind='logo';

create function public.wiki_register_media(target uuid, width integer, height integer, usage_rights text, attribution text, source_url text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare university uuid; asset uuid:=gen_random_uuid(); path text;
begin
  if not cep_wiki.can_edit_revision(target) then raise exception 'Editable Wiki draft required' using errcode='42501'; end if;
  select university_id into university from public.university_revisions where id=target and status='draft' for update;
  if not found or exists(select 1 from public.university_revisions where university_id=university and development_sample) then
    raise exception 'Real Wiki draft required' using errcode='42501'; end if;
  path:=university::text||'/'||asset::text||'.webp';
  insert into cep_wiki.media_assets(id,university_id,uploaded_by,object_path,width,height,usage_rights,attribution,source_url)
    values(asset,university,auth.uid(),path,width,height,usage_rights,attribution,source_url);
  return jsonb_build_object('id',asset,'path',path);
end;
$$;
create function public.wiki_finish_media(asset uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not cep_wiki.has_staff_role('editor') then raise exception 'Wiki editor required' using errcode='42501'; end if;
  if not exists(select 1 from storage.objects o join cep_wiki.media_assets a on a.object_path=o.name
    where a.id=asset and a.uploaded_by=auth.uid() and o.bucket_id='wiki-media') then
    raise exception 'Verified media upload missing' using errcode='55000'; end if;
  update cep_wiki.media_assets set ready=true where id=asset and uploaded_by=auth.uid();
end;
$$;
create function cep_wiki.can_read_media_path(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from cep_wiki.media_assets a where a.object_path=path and a.ready and (
    cep_wiki.has_staff_role() or exists(select 1 from public.university_media m where m.asset_id=a.id and cep_wiki.is_published_revision(m.revision_id))));
$$;
create function public.wiki_media_asset(asset uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('path',a.object_path,'attribution',a.attribution,'usage_rights',a.usage_rights,'source_url',a.source_url)
    from cep_wiki.media_assets a where a.id=asset and cep_wiki.can_read_media_path(a.object_path);
$$;
create function cep_wiki.guard_media_asset() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.asset_id is not null then
    if not exists(select 1 from cep_wiki.media_assets a join public.university_revisions r on r.university_id=a.university_id
      where r.id=new.revision_id and a.id=new.asset_id and a.ready)
      or new.asset_url <> '/api/wiki/media/'||new.asset_id::text||'/' then
      raise exception 'Invalid university media reference' using errcode='23514'; end if;
  elsif new.asset_url like '/api/wiki/media/%' then raise exception 'Media asset required' using errcode='23514';
  end if;
  return new;
end;
$$;
create trigger guard_media_asset before insert or update on public.university_media for each row execute function cep_wiki.guard_media_asset();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('wiki-media','wiki-media',false,8388608,array['image/webp']) on conflict(id) do nothing;
do $$ begin
  if exists(select 1 from storage.buckets where id='wiki-media' and public) then
    raise exception 'Wiki media bucket must be private'; end if;
end; $$;
create policy wiki_media_read on storage.objects for select to anon,authenticated
  using(bucket_id='wiki-media' and cep_wiki.can_read_media_path(name));

create policy wiki_media_restrict_read on storage.objects as restrictive for select to anon,authenticated
  using(bucket_id <> 'wiki-media' or cep_wiki.can_read_media_path(name));
create policy wiki_media_restrict_insert on storage.objects as restrictive for insert to anon,authenticated with check(bucket_id <> 'wiki-media');
create policy wiki_media_restrict_update on storage.objects as restrictive for update to anon,authenticated using(bucket_id <> 'wiki-media') with check(bucket_id <> 'wiki-media');
create policy wiki_media_restrict_delete on storage.objects as restrictive for delete to anon,authenticated using(bucket_id <> 'wiki-media');

-- Upload and deletion remain server-only. Only the validated server upload path
-- uses the Storage admin key. Revision asset references are immutable after review.
revoke all on function public.wiki_register_media(uuid,integer,integer,text,text,text), public.wiki_finish_media(uuid),
  cep_wiki.can_read_media_path(text), public.wiki_media_asset(uuid), cep_wiki.guard_media_asset() from public,anon,authenticated,service_role;
grant execute on function public.wiki_register_media(uuid,integer,integer,text,text,text),public.wiki_finish_media(uuid) to authenticated;
grant execute on function cep_wiki.can_read_media_path(text),public.wiki_media_asset(uuid) to anon,authenticated;
create or replace function public.wiki_v1_capabilities() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select case when cep_wiki.has_staff_role() then jsonb_build_object('rankings', true, 'translation', true, 'media', true) else null end;
$$;
notify pgrst, 'reload schema';
commit;
