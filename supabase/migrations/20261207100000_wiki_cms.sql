begin;

-- Approval is a distinct audit event on an immutable pending revision.
alter table public.content_reviews drop constraint content_reviews_action_check;
alter table public.content_reviews add constraint content_reviews_action_check
  check (action in ('created', 'inserted', 'updated', 'deleted', 'transition', 'approved'));
create unique index content_reviews_one_approval on public.content_reviews (revision_id) where action = 'approved';

create function cep_wiki.cms_tables() returns text[]
language sql immutable set search_path = '' as $$
  select array['university_translations', 'content_sources', 'programs', 'admission_cycles',
    'admission_requirements', 'scholarships', 'cost_items', 'housing_options', 'required_documents', 'university_media'];
$$;

create function cep_wiki.cms_content(target uuid) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  table_name text;
  items jsonb;
  result jsonb := '{}';
begin
  foreach table_name in array cep_wiki.cms_tables() loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t) - ''revision_id'' order by id), ''[]'')
      from public.%I t where revision_id = $1', table_name) into items using target;
    result := result || jsonb_build_object(table_name, items);
  end loop;
  return result;
end;
$$;

create function cep_wiki.cms_replace_content(target uuid, content jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  tables text[] := cep_wiki.cms_tables();
  table_name text;
begin
  -- Delete in reverse FK order and restore in dependency order. A failed row rolls back
  -- the entire save, including the original rows and their audit events.
  for i in reverse cardinality(tables)..1 loop
    execute format('delete from public.%I where revision_id = $1', tables[i]) using target;
  end loop;
  foreach table_name in array tables loop
    if jsonb_typeof(content->table_name) is distinct from 'array' then
      raise exception 'Invalid revision collection' using errcode = '22023';
    end if;
    execute format('insert into public.%1$I select r.* from jsonb_array_elements($1) j(item)
      cross join lateral jsonb_populate_record(null::public.%1$I,
        j.item || jsonb_build_object(''revision_id'', $2)) r', table_name)
      using content->table_name, target;
  end loop;
end;
$$;

create function public.wiki_save_draft(school_slug text, target uuid, expected_updated_at timestamptz, fields jsonb, content jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  school_id uuid;
  draft public.university_revisions;
  input public.university_revisions;
begin
  if not cep_wiki.has_staff_role('editor') then
    raise exception 'Wiki editor access required' using errcode = '42501';
  end if;
  input := jsonb_populate_record(null::public.university_revisions, fields);
  if target is null then
    insert into public.universities (slug) values (school_slug) returning id into school_id;
    insert into public.university_revisions (university_id, city_id, institution_type, classification_codes,
      official_website, founded_year, display_order, featured_rank)
    values (school_id, input.city_id, input.institution_type, input.classification_codes,
      input.official_website, input.founded_year, input.display_order, input.featured_rank)
    returning * into draft;
  else
    select id into school_id from public.universities where slug = school_slug for update;
    select * into draft from public.university_revisions where id = target and university_id = school_id for update;
    if not found or draft.status <> 'draft' or exists (
      select 1 from public.university_revisions where university_id = school_id and development_sample
    ) then
      raise exception 'Editable Wiki draft required' using errcode = '42501';
    end if;
    if expected_updated_at is distinct from draft.updated_at then
      raise exception 'Revision was changed' using errcode = '40001';
    end if;
    update public.university_revisions set city_id = input.city_id, institution_type = input.institution_type,
      classification_codes = input.classification_codes, official_website = input.official_website,
      founded_year = input.founded_year, display_order = input.display_order, featured_rank = input.featured_rank
    where id = target;
  end if;
  if content is distinct from cep_wiki.cms_content(draft.id) then
    perform cep_wiki.cms_replace_content(draft.id, content);
  end if;
  return (select jsonb_build_object('id', id, 'updated_at', updated_at) from public.university_revisions where id = draft.id);
end;
$$;

create function public.wiki_copy_draft(school_slug text, source_revision uuid) returns uuid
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
  where collections.key in ('content_sources', 'programs', 'admission_cycles');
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
  return draft_id;
end;
$$;

create function public.wiki_add_reference(kind text, reference_code text, reference_names jsonb, parent uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  new_id uuid;
begin
  if not cep_wiki.has_staff_role('editor') then
    raise exception 'Wiki editor access required' using errcode = '42501';
  end if;
  case kind
    when 'province' then
      insert into public.provinces (code, names) values (reference_code, reference_names) returning id into new_id;
    when 'city' then
      insert into public.cities (code, names, province_id) values (reference_code, reference_names, parent) returning id into new_id;
    when 'major' then
      insert into public.majors (code, names) values (reference_code, reference_names) returning id into new_id;
    else raise exception 'Invalid Wiki reference type' using errcode = '22023';
  end case;
  return new_id;
end;
$$;

create function public.wiki_list_universities(search text, state text, city uuid, requested_page integer) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  result jsonb;
begin
  if not cep_wiki.has_staff_role() then
    raise exception 'Wiki staff access required' using errcode = '42501';
  end if;
  with latest as (
    select u.slug, u.published_revision_id, r.id, r.status, r.city_id, r.updated_at, r.version_no,
      exists (select 1 from public.content_reviews e where e.revision_id = r.id and e.action = 'approved') as approved,
      coalesce((select jsonb_object_agg(t.locale, t.name) from public.university_translations t where t.revision_id = r.id), '{}') as names
    from public.universities u
    cross join lateral (select * from public.university_revisions r where r.university_id = u.id order by r.version_no desc limit 1) r
    where not exists (select 1 from public.university_revisions s where s.university_id = u.id and s.development_sample)
  ), filtered as (
    select * from latest l
    where (city is null or l.city_id = city)
      and (state is null or state = case when l.status = 'pending_review' and l.approved then 'approved' else l.status::text end)
      and (nullif(btrim(search), '') is null or strpos(lower(l.slug), lower(btrim(search))) > 0
        or exists (select 1 from jsonb_each_text(l.names) n where strpos(lower(n.value), lower(btrim(search))) > 0))
  ), paging as (
    select count(*) as total, least(greatest(coalesce(requested_page, 1), 1), greatest(1, (count(*) + 19) / 20)) as page
    from filtered
  )
  select jsonb_build_object('total', p.total, 'page', p.page, 'items', coalesce((
    select jsonb_agg(to_jsonb(f) order by f.updated_at desc, f.slug)
    from (select * from filtered order by updated_at desc, slug limit 20 offset ((p.page - 1) * 20)) f
  ), '[]')) into result from paging p;
  return result;
end;
$$;

create function public.wiki_get_revision(school_slug text, revision uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  school public.universities;
  selected public.university_revisions;
  versions jsonb;
  history jsonb;
begin
  if not cep_wiki.has_staff_role() then
    raise exception 'Wiki staff access required' using errcode = '42501';
  end if;
  select * into school from public.universities u where u.slug = school_slug
    and not exists (select 1 from public.university_revisions r where r.university_id = u.id and r.development_sample);
  if not found then return null; end if;
  select * into selected from public.university_revisions
    where university_id = school.id and (revision is null or id = revision) order by version_no desc limit 1;
  if not found then return null; end if;
  select jsonb_agg(jsonb_build_object('id', r.id, 'status', r.status, 'version_no', r.version_no,
    'approved', exists (select 1 from public.content_reviews e where e.revision_id = r.id and e.action = 'approved'))
    order by r.version_no desc) into versions from public.university_revisions r where r.university_id = school.id;
  select coalesce(jsonb_agg(to_jsonb(e) order by e.created_at desc, e.id), '[]') into history
  from public.content_reviews e where e.revision_id = selected.id;
  return jsonb_build_object('revision', to_jsonb(selected), 'versions', versions, 'history', history,
    'content', cep_wiki.cms_content(selected.id), 'published', school.published_revision_id,
    'contributor', exists (select 1 from public.content_reviews e where e.revision_id = selected.id
      and e.actor_id = auth.uid() and (e.action in ('created', 'inserted', 'updated', 'deleted') or e.to_status = 'pending_review')));
end;
$$;

-- Keep the existing transition logic and signature while requiring approval for publication,
-- including calls made outside the Admin Center.
alter function public.transition_university_revision(uuid, public.university_revision_status, text) set schema cep_wiki;
revoke all on function cep_wiki.transition_university_revision(uuid, public.university_revision_status, text)
  from public, anon, authenticated, service_role;

create function public.transition_university_revision(target_revision uuid, next_status public.university_revision_status, review_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not cep_wiki.has_staff_role() then
    raise exception 'Wiki staff access required' using errcode = '42501';
  end if;
  if next_status in ('published', 'rejected') then
    if not cep_wiki.has_staff_role('publisher') then
      raise exception 'Wiki publisher access required' using errcode = '42501';
    end if;
    perform 1 from public.universities u join public.university_revisions r on r.university_id = u.id
      where r.id = target_revision for update of u;
    if exists (select 1 from public.content_reviews where revision_id = target_revision and actor_id = auth.uid()
      and (action in ('created', 'inserted', 'updated', 'deleted') or to_status = 'pending_review')) then
      raise exception 'Contributors cannot decide their own revision' using errcode = '42501';
    end if;
    if next_status = 'published'
      and not exists (select 1 from public.content_reviews where revision_id = target_revision and action = 'approved') then
      raise exception 'The revision needs editorial approval' using errcode = '55000';
    end if;
  end if;
  perform cep_wiki.transition_university_revision(target_revision, next_status, review_note);
end;
$$;

create function public.wiki_review_revision(target uuid, expected_updated_at timestamptz, operation text, note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  selected public.university_revisions;
begin
  if not cep_wiki.has_staff_role(case when operation = 'submit' then 'editor' else 'publisher' end) then
    raise exception 'Wiki editorial access required' using errcode = '42501';
  end if;
  if operation not in ('submit', 'approve', 'reject', 'publish') or operation is null
    or length(coalesce(note, '')) > 500 then
    raise exception 'Invalid review decision' using errcode = '22023';
  end if;
  perform 1 from public.universities u join public.university_revisions r on r.university_id = u.id
    where r.id = target for update of u;
  select * into selected from public.university_revisions where id = target for update;
  if not found or exists (
    select 1 from public.university_revisions where university_id = selected.university_id and development_sample
  ) then
    raise exception 'Real Wiki revision required' using errcode = '42501';
  end if;
  if expected_updated_at is distinct from selected.updated_at then
    raise exception 'Revision was changed' using errcode = '40001';
  end if;
  if operation in ('approve', 'reject', 'publish') and exists (
    select 1 from public.content_reviews where revision_id = target and actor_id = auth.uid()
      and (action in ('created', 'inserted', 'updated', 'deleted') or to_status = 'pending_review')
  ) then
    raise exception 'Contributors cannot decide their own revision' using errcode = '42501';
  end if;
  if operation in ('submit', 'approve') and (
    not exists (select 1 from public.university_translations where revision_id = target and locale = 'vi')
    or not exists (select 1 from public.content_sources where revision_id = target and verified_at is not null)
  ) then
    raise exception 'A Vietnamese name and a verified source are required' using errcode = '23514';
  end if;
  if operation = 'approve' then
    if selected.status <> 'pending_review' then
      raise exception 'Pending review is required' using errcode = '55000';
    end if;
    insert into public.content_reviews (revision_id, actor_id, action, entity_table, entity_id, note)
      values (target, auth.uid(), 'approved', 'university_revisions', target, nullif(btrim(note), ''));
    update public.university_revisions set updated_at = clock_timestamp() where id = target;
  else
    perform public.transition_university_revision(target, (case operation
      when 'submit' then 'pending_review' when 'reject' then 'rejected' when 'publish' then 'published'
    end)::public.university_revision_status, note);
  end if;
end;
$$;

revoke all on function cep_wiki.cms_tables(), cep_wiki.cms_content(uuid), cep_wiki.cms_replace_content(uuid, jsonb),
  public.wiki_save_draft(text, uuid, timestamptz, jsonb, jsonb), public.wiki_copy_draft(text, uuid),
  public.wiki_add_reference(text, text, jsonb, uuid), public.wiki_list_universities(text, text, uuid, integer),
  public.wiki_get_revision(text, uuid), public.wiki_review_revision(uuid, timestamptz, text, text),
  public.transition_university_revision(uuid, public.university_revision_status, text)
  from public, anon, authenticated, service_role;
grant execute on function public.wiki_save_draft(text, uuid, timestamptz, jsonb, jsonb), public.wiki_copy_draft(text, uuid),
  public.wiki_add_reference(text, text, jsonb, uuid), public.wiki_list_universities(text, text, uuid, integer),
  public.wiki_get_revision(text, uuid), public.wiki_review_revision(uuid, timestamptz, text, text),
  public.transition_university_revision(uuid, public.university_revision_status, text) to authenticated;

notify pgrst, 'reload schema';
commit;
