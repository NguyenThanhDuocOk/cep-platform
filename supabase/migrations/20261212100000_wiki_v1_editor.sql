begin;

alter table public.university_revisions add column translation_state jsonb not null default '{}'
  check (jsonb_typeof(translation_state) = 'object');
create table public.university_rankings (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  source_id uuid not null,
  publisher_name text not null check (btrim(publisher_name) <> ''),
  ranking_year integer not null check (ranking_year between 1900 and 9999),
  rank_value text not null check (btrim(rank_value) <> ''),
  scope jsonb not null check (cep_wiki.valid_localized(scope)),
  verified_at timestamptz not null,
  foreign key (revision_id, source_id) references public.content_sources(revision_id, id),
  unique (revision_id, publisher_name, ranking_year, rank_value)
);
alter table public.university_rankings enable row level security;
revoke all on public.university_rankings from public, anon, authenticated, service_role;
grant select on public.university_rankings to anon, authenticated;
grant insert, update, delete on public.university_rankings to authenticated;
create policy read_published on public.university_rankings for select to anon, authenticated
  using (cep_wiki.is_published_revision(revision_id));
create policy staff_read on public.university_rankings for select to authenticated
  using ((select cep_wiki.has_staff_role()));
create policy editor_insert on public.university_rankings for insert to authenticated
  with check (cep_wiki.can_edit_revision(revision_id));
create policy editor_update on public.university_rankings for update to authenticated
  using (cep_wiki.can_edit_revision(revision_id)) with check (cep_wiki.can_edit_revision(revision_id));
create policy editor_delete on public.university_rankings for delete to authenticated
  using (cep_wiki.can_edit_revision(revision_id));
create trigger guard_revision_content before insert or update or delete on public.university_rankings
  for each row execute function cep_wiki.guard_revision_content();
create trigger audit_revision_content after insert or update or delete on public.university_rankings
  for each row execute function cep_wiki.audit_revision_content();

create or replace function cep_wiki.cms_tables() returns text[]
language sql immutable set search_path = '' as $$
  select array['university_translations', 'content_sources', 'programs', 'admission_cycles',
    'admission_requirements', 'scholarships', 'cost_items', 'housing_options', 'required_documents', 'university_media', 'university_rankings'];
$$;

-- Old callers can omit the new collection. Explicit data continues through the
-- same transaction, revision lock and optimistic timestamp check.
alter function public.wiki_save_draft(text, uuid, timestamptz, jsonb, jsonb) rename to wiki_save_draft_legacy;
revoke all on function public.wiki_save_draft_legacy(text, uuid, timestamptz, jsonb, jsonb) from public, anon, authenticated, service_role;
create function public.wiki_save_draft(school_slug text, target uuid, expected_updated_at timestamptz, fields jsonb, content jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare saved jsonb;
begin
  if not cep_wiki.has_staff_role('editor') then
    raise exception 'Wiki editor access required' using errcode = '42501';
  end if;
  -- Preserve new rows on saves from an older client without this collection.
  if not (content ? 'university_rankings') then
    content := content || jsonb_build_object('university_rankings', coalesce(cep_wiki.cms_content(target)->'university_rankings', '[]'));
  end if;
  saved := public.wiki_save_draft_legacy(school_slug, target, expected_updated_at, fields, content);
  if fields ? 'translation_state' then
    update public.university_revisions set translation_state = (fields->>'translation_state')::jsonb
      where id = (saved->>'id')::uuid;
  end if;
  return (select jsonb_build_object('id', id, 'updated_at', updated_at)
    from public.university_revisions where id = (saved->>'id')::uuid);
end;
$$;
revoke all on function public.wiki_save_draft(text,uuid,timestamptz,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.wiki_save_draft(text,uuid,timestamptz,jsonb,jsonb) to authenticated;

create function public.wiki_v1_capabilities() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select case when cep_wiki.has_staff_role() then jsonb_build_object('rankings', true, 'translation', true) else null end;
$$;
revoke all on function public.wiki_v1_capabilities() from public,anon,authenticated,service_role;
grant execute on function public.wiki_v1_capabilities() to authenticated;

create or replace function public.wiki_copy_draft(school_slug text, source_revision uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  school_id uuid;
  previous public.university_revisions;
  draft_id uuid;
  source_content jsonb;
  copied jsonb := '{}';
  id_map jsonb;
  table_name text;
  items jsonb;
begin
  if not cep_wiki.has_staff_role('editor') then
    raise exception 'Wiki editor access required' using errcode = '42501';
  end if;
  select id into school_id from public.universities where slug = school_slug for update;
  select * into previous from public.university_revisions where university_id = school_id order by version_no desc limit 1 for update;
  if not found or exists (select 1 from public.university_revisions where university_id = school_id and development_sample) then
    raise exception 'Real Wiki university required' using errcode = '42501';
  end if;
  if previous.id is distinct from source_revision or exists (
    select 1 from public.university_revisions where university_id = school_id and status in ('draft', 'pending_review')
  ) then
    raise exception 'A newer revision or active draft exists' using errcode = '40001';
  end if;

  insert into public.university_revisions (university_id, city_id, institution_type, classification_codes,
    official_website, founded_year, display_order, featured_rank)
  values (school_id, previous.city_id, previous.institution_type, previous.classification_codes,
    previous.official_website, previous.founded_year, previous.display_order, previous.featured_rank)
  returning id into draft_id;

  source_content := cep_wiki.cms_content(previous.id);
  select jsonb_object_agg(item->>'id', gen_random_uuid()) into id_map
  from jsonb_each(source_content) collections
  cross join lateral jsonb_array_elements(collections.value) as rows(item)
  ;
  -- Only foreign key targets need a shared ID map. All other rows get a fresh ID.
  foreach table_name in array cep_wiki.cms_tables() loop
    select coalesce(jsonb_agg((select jsonb_object_agg(field,
      case when field = 'id' then coalesce(id_map->(value #>> '{}'), to_jsonb(gen_random_uuid()))
           when field in ('source_id', 'program_id', 'cycle_id') then coalesce(id_map->(value #>> '{}'), 'null')
           else value end)
      from jsonb_each(item) as fields(field, value))), '[]') into items
    from jsonb_array_elements(source_content->table_name) as rows(item);
    copied := copied || jsonb_build_object(table_name, items);
  end loop;
  perform cep_wiki.cms_replace_content(draft_id, copied);
  update public.university_revisions set translation_state = coalesce((
    select jsonb_object_agg(
      coalesce((select replace(entry.key, ids.key, ids.value #>> '{}')
        from jsonb_each(id_map) ids where strpos(entry.key, ids.key) > 0 limit 1), entry.key), entry.value)
      from jsonb_each(previous.translation_state) entry), '{}') where id = draft_id;
  return draft_id;
end;
$$;

create table cep_wiki.translation_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_hash text not null,
  started_at timestamptz not null default clock_timestamp(),
  result jsonb,
  primary key(user_id,request_hash)
);
revoke all on cep_wiki.translation_requests from public,anon,authenticated,service_role;
create function public.wiki_translation_request(request_hash text, characters integer, completed jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare existing cep_wiki.translation_requests;
begin
  if not cep_wiki.has_staff_role('editor') then raise exception 'Wiki editor required' using errcode='42501'; end if;
  if request_hash !~ '^[a-f0-9]{64}$' or characters not between 1 and 20000 then
    raise exception 'Invalid translation request' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 20261212));
  select * into existing from cep_wiki.translation_requests r where r.user_id=auth.uid() and r.request_hash=wiki_translation_request.request_hash for update;
  if completed is not null then
    if not found then raise exception 'Translation reservation missing' using errcode='42501'; end if;
    update cep_wiki.translation_requests r set result=completed where r.user_id=auth.uid() and r.request_hash=wiki_translation_request.request_hash;
    return jsonb_build_object('completed',true);
  end if;
  if existing.result is not null and existing.started_at > now()-interval '1 day' then
    return jsonb_build_object('cached',existing.result); end if;
  if existing.user_id is not null and existing.started_at > now()-interval '90 seconds' and existing.result is null then
    raise exception 'Translation already running' using errcode='55000'; end if;
  if (select count(*) from cep_wiki.translation_requests r where r.user_id=auth.uid() and r.started_at>now()-interval '1 minute') >= 10 then
    raise exception 'Translation rate limit' using errcode='54000'; end if;
  insert into cep_wiki.translation_requests as r(user_id,request_hash) values(auth.uid(),wiki_translation_request.request_hash)
    on conflict on constraint translation_requests_pkey do update set started_at=clock_timestamp(),result=null;
  return jsonb_build_object('reserved',true);
end;
$$;
revoke all on function public.wiki_translation_request(text,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.wiki_translation_request(text,integer,jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
