begin;

create schema cep_wiki;

-- Staff roles are provisioned by the database administrator, independently of the Admin UI.
create table cep_wiki.staff_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('editor', 'publisher')),
  primary key (user_id, role)
);

create function cep_wiki.has_staff_role(required_role text default null) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from cep_wiki.staff_roles
    where user_id = auth.uid() and (required_role is null or role = required_role)
  );
$$;

create function cep_wiki.valid_localized(value jsonb) returns boolean
language sql immutable strict set search_path = ''
as $$
  select case when jsonb_typeof(value) = 'object' and value <> '{}'::jsonb then
    not exists (
      select 1 from jsonb_each(value) as entry(locale, label)
      where locale not in ('vi', 'en', 'zh-cn') or jsonb_typeof(label) <> 'string'
        or btrim(label #>> '{}') = ''
    )
  else false end;
$$;

create type public.university_revision_status as enum (
  'draft', 'pending_review', 'published', 'rejected', 'archived'
);

create table public.provinces (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  names jsonb not null check (cep_wiki.valid_localized(names))
);

create table public.cities (
  id uuid primary key default gen_random_uuid(),
  province_id uuid not null references public.provinces(id),
  code text not null unique check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  names jsonb not null check (cep_wiki.valid_localized(names))
);

create table public.majors (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  names jsonb not null check (cep_wiki.valid_localized(names))
);

create table public.universities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  published_revision_id uuid,
  created_at timestamptz not null default now()
);

create table public.university_revisions (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id),
  version_no integer not null check (version_no > 0),
  status public.university_revision_status not null default 'draft',
  city_id uuid not null references public.cities(id),
  institution_type text not null check (institution_type in ('public', 'private')),
  classification_codes text[] not null default '{}'
    check (classification_codes <@ array['985', '211', 'double']::text[]),
  official_website text check (official_website ~ '^https?://[^[:space:]]+$'),
  founded_year integer check (founded_year > 0),
  display_order integer check (display_order >= 0),
  featured_rank integer check (featured_rank > 0),
  development_sample boolean not null default false,
  -- Preserve legacy filter values in Dev without inventing any program or scholarship rows.
  sample_filters jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (university_id, version_no),
  unique (university_id, id),
  check (sample_filters is null or (development_sample and jsonb_typeof(sample_filters) = 'object')),
  check (not development_sample or status <> 'published'),
  check (
    (status in ('published', 'archived') and published_at is not null)
    or (status in ('draft', 'pending_review', 'rejected') and published_at is null)
  )
);

alter table public.universities add constraint universities_published_revision_fk
  foreign key (id, published_revision_id) references public.university_revisions(university_id, id);

create unique index university_revisions_one_published
  on public.university_revisions (university_id) where status = 'published';
create index university_revisions_city_idx on public.university_revisions (city_id);
create index university_revisions_status_idx on public.university_revisions (status, updated_at desc);
create index university_revisions_featured_idx on public.university_revisions (featured_rank)
  where status = 'published' and featured_rank is not null;
create index university_revisions_display_idx on public.university_revisions (display_order, university_id)
  where status = 'published';
create index cities_province_idx on public.cities (province_id);

create table public.university_translations (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  locale text not null check (locale in ('vi', 'en', 'zh-cn')),
  name text not null check (btrim(name) <> ''),
  overview text check (btrim(overview) <> ''),
  student_life text check (btrim(student_life) <> ''),
  unique (revision_id, locale)
);

create table public.content_sources (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  url text not null check (url ~ '^https?://[^[:space:]]+$'),
  title jsonb check (cep_wiki.valid_localized(title)),
  applicable_year integer check (applicable_year between 1900 and 9999),
  verified_at timestamptz,
  unique (revision_id, id),
  unique (revision_id, url)
);

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  major_id uuid not null references public.majors(id),
  source_id uuid,
  name jsonb not null check (cep_wiki.valid_localized(name)),
  degree_code text not null check (degree_code in ('language', 'bachelor', 'master', 'doctorate')),
  instruction_codes text[] not null check (
    cardinality(instruction_codes) > 0 and instruction_codes <@ array['chinese', 'english']::text[]
  ),
  duration_months integer check (duration_months > 0),
  unique (revision_id, id),
  foreign key (revision_id, source_id) references public.content_sources(revision_id, id)
);
create index programs_major_idx on public.programs (major_id, degree_code);
create index programs_revision_degree_idx on public.programs (revision_id, degree_code);

create table public.admission_cycles (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  program_id uuid,
  source_id uuid,
  admission_year integer not null check (admission_year between 1900 and 9999),
  label jsonb not null check (cep_wiki.valid_localized(label)),
  opens_on date,
  closes_on date,
  check (opens_on is null or closes_on is null or opens_on <= closes_on),
  unique (revision_id, id),
  foreign key (revision_id, program_id) references public.programs(revision_id, id),
  foreign key (revision_id, source_id) references public.content_sources(revision_id, id)
);
create index admission_cycles_revision_program_idx on public.admission_cycles (revision_id, program_id);

create table public.admission_requirements (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  cycle_id uuid not null,
  source_id uuid,
  requirement jsonb not null check (cep_wiki.valid_localized(requirement)),
  foreign key (revision_id, cycle_id) references public.admission_cycles(revision_id, id),
  foreign key (revision_id, source_id) references public.content_sources(revision_id, id)
);
create index admission_requirements_cycle_idx on public.admission_requirements (revision_id, cycle_id);

create table public.scholarships (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  cycle_id uuid,
  source_id uuid,
  type_code text not null check (type_code in ('csc', 'provincial', 'university', 'other')),
  name jsonb not null check (cep_wiki.valid_localized(name)),
  details jsonb check (cep_wiki.valid_localized(details)),
  foreign key (revision_id, cycle_id) references public.admission_cycles(revision_id, id),
  foreign key (revision_id, source_id) references public.content_sources(revision_id, id)
);
create index scholarships_revision_type_idx on public.scholarships (revision_id, type_code);
create index scholarships_cycle_idx on public.scholarships (revision_id, cycle_id) where cycle_id is not null;

create table public.cost_items (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  cycle_id uuid,
  source_id uuid,
  category text not null check (category in ('tuition', 'application', 'housing', 'insurance', 'living', 'other')),
  label jsonb not null check (cep_wiki.valid_localized(label)),
  amount numeric(14, 2) not null check (amount >= 0 and amount <> 'NaN'::numeric),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  period text check (period in ('once', 'month', 'semester', 'year')),
  foreign key (revision_id, cycle_id) references public.admission_cycles(revision_id, id),
  foreign key (revision_id, source_id) references public.content_sources(revision_id, id)
);
create index cost_items_cycle_idx on public.cost_items (revision_id, cycle_id);

create table public.housing_options (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  source_id uuid,
  name jsonb not null check (cep_wiki.valid_localized(name)),
  details jsonb check (cep_wiki.valid_localized(details)),
  foreign key (revision_id, source_id) references public.content_sources(revision_id, id)
);
create index housing_options_revision_idx on public.housing_options (revision_id);

create table public.required_documents (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  cycle_id uuid,
  source_id uuid,
  name jsonb not null check (cep_wiki.valid_localized(name)),
  details jsonb check (cep_wiki.valid_localized(details)),
  foreign key (revision_id, cycle_id) references public.admission_cycles(revision_id, id),
  foreign key (revision_id, source_id) references public.content_sources(revision_id, id)
);
create index required_documents_cycle_idx on public.required_documents (revision_id, cycle_id);

create table public.university_media (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  source_id uuid,
  kind text not null check (kind in ('cover', 'wide_cover', 'gallery')),
  asset_url text not null check (asset_url ~ '^(https?://[^[:space:]]+|/images/[^[:space:]]+)$'),
  is_illustrative boolean not null default false,
  position integer not null default 0 check (position >= 0),
  alt_text jsonb check (cep_wiki.valid_localized(alt_text)),
  unique (revision_id, kind, position),
  foreign key (revision_id, source_id) references public.content_sources(revision_id, id)
);
create unique index university_media_unique_cover on public.university_media (revision_id, kind)
  where kind in ('cover', 'wide_cover');

create table public.content_reviews (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.university_revisions(id),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('created', 'inserted', 'updated', 'deleted', 'transition')),
  from_status public.university_revision_status,
  to_status public.university_revision_status,
  entity_table text,
  entity_id uuid,
  note text,
  created_at timestamptz not null default clock_timestamp(),
  check (
    (action = 'transition' and from_status is not null and to_status is not null and from_status <> to_status
      and entity_table is null and entity_id is null)
    or (action <> 'transition' and from_status is null and to_status is null
      and entity_table is not null and entity_id is not null)
  )
);
create index content_reviews_revision_idx on public.content_reviews (revision_id, created_at, id);
create index content_reviews_actor_idx on public.content_reviews (actor_id);

create function cep_wiki.is_published_revision(target_revision uuid) returns boolean
language sql stable strict security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.university_revisions r
    join public.universities u on u.id = r.university_id and u.published_revision_id = r.id
    where r.id = target_revision and r.status = 'published' and not r.development_sample
  );
$$;

create function cep_wiki.can_edit_revision(target_revision uuid) returns boolean
language sql stable strict security definer set search_path = ''
as $$
  select cep_wiki.has_staff_role('editor') and exists (
    select 1 from public.university_revisions where id = target_revision and status = 'draft'
  );
$$;

create function cep_wiki.assign_version() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if current_setting('role', true) = 'authenticated' and not cep_wiki.has_staff_role('editor') then
    raise exception 'University Wiki editor access required' using errcode = '42501';
  end if;

  perform 1 from public.universities where id = new.university_id for update;
  if not found then
    raise exception 'University does not exist' using errcode = '23503';
  end if;

  select coalesce(max(version_no), 0) + 1 into new.version_no
  from public.university_revisions where university_id = new.university_id;
  return new;
end;
$$;

create function cep_wiki.touch_revision() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

create function cep_wiki.audit_revision() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then return null; end if;

  if tg_op = 'INSERT' then
    insert into public.content_reviews (revision_id, actor_id, action, entity_table, entity_id)
    values (new.id, actor, 'created', tg_table_name, new.id);
  elsif new.status = old.status and (to_jsonb(new) - 'updated_at') <> (to_jsonb(old) - 'updated_at') then
    insert into public.content_reviews (revision_id, actor_id, action, entity_table, entity_id)
    values (new.id, actor, 'updated', tg_table_name, new.id);
  end if;
  return null;
end;
$$;

-- Row locks serialize draft edits with review and publication. Related content cannot move
-- into another revision or change after submission.
create function cep_wiki.guard_revision_content() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  target uuid;
begin
  if current_setting('role', true) = 'authenticated' and not cep_wiki.has_staff_role('editor') then
    raise exception 'University Wiki editor access required' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and (new.revision_id <> old.revision_id or new.id <> old.id) then
    raise exception 'Revision and row identifiers are immutable' using errcode = '23514';
  end if;

  target := case when tg_op = 'DELETE' then old.revision_id else new.revision_id end;
  perform 1 from public.university_revisions where id = target and status = 'draft' for update;
  if not found then
    raise exception 'Only draft content is editable' using errcode = '55000';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create function cep_wiki.audit_revision_content() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  target uuid := case when tg_op = 'DELETE' then old.revision_id else new.revision_id end;
  row_id uuid := case when tg_op = 'DELETE' then old.id else new.id end;
  event text := case tg_op when 'INSERT' then 'inserted' when 'UPDATE' then 'updated' else 'deleted' end;
begin
  if tg_op = 'UPDATE' and new is not distinct from old then return null; end if;

  update public.university_revisions set updated_at = clock_timestamp() where id = target;
  if actor is not null then
    insert into public.content_reviews (revision_id, actor_id, action, entity_table, entity_id)
    values (target, actor, event, tg_table_name, row_id);
  end if;
  return null;
end;
$$;

create trigger university_revisions_assign_version before insert on public.university_revisions
  for each row execute function cep_wiki.assign_version();
create trigger university_revisions_touch before update on public.university_revisions
  for each row execute function cep_wiki.touch_revision();
create trigger university_revisions_audit after insert or update on public.university_revisions
  for each row execute function cep_wiki.audit_revision();

create function public.transition_university_revision(
  target_revision uuid,
  next_status public.university_revision_status,
  review_note text default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  school public.universities%rowtype;
  revision public.university_revisions%rowtype;
begin
  if actor is null or not cep_wiki.has_staff_role() then
    raise exception 'University Wiki staff access required' using errcode = '42501';
  end if;

  select u.* into school
  from public.universities u
  join public.university_revisions r on r.university_id = u.id
  where r.id = target_revision
  for update of u;

  if not found then
    raise exception 'University revision does not exist' using errcode = 'P0002';
  end if;

  select * into strict revision from public.university_revisions where id = target_revision for update;
  case next_status
    when 'pending_review' then
      if not cep_wiki.has_staff_role('editor') or revision.status <> 'draft' then
        raise exception 'An editor can submit a draft for review' using errcode = '42501';
      end if;
    when 'published', 'rejected' then
      if not cep_wiki.has_staff_role('publisher') or revision.status <> 'pending_review' then
        raise exception 'A publisher can decide a pending review' using errcode = '42501';
      end if;
    when 'archived' then
      if not cep_wiki.has_staff_role('publisher') or revision.status <> 'published' then
        raise exception 'A publisher can archive a published revision' using errcode = '42501';
      end if;
    else
      raise exception 'Unsupported review transition' using errcode = '22023';
  end case;

  if next_status = 'published' then
    if revision.development_sample then
      raise exception 'Development samples cannot be published' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.university_translations where revision_id = target_revision and locale = 'vi'
    ) or not exists (
      select 1 from public.content_sources where revision_id = target_revision and verified_at is not null
    ) then
      raise exception 'A Vietnamese title and at least one verified source are required for publication'
        using errcode = '23514';
    end if;

    if school.published_revision_id is not null then
      update public.university_revisions set status = 'archived' where id = school.published_revision_id;
      insert into public.content_reviews (revision_id, actor_id, action, from_status, to_status)
      values (school.published_revision_id, actor, 'transition', 'published', 'archived');
    end if;
  end if;

  update public.university_revisions
  set status = next_status,
      published_at = case when next_status = 'published' then clock_timestamp() else revision.published_at end
  where id = target_revision;

  if next_status = 'published' then
    update public.universities set published_revision_id = target_revision where id = school.id;
  elsif next_status = 'archived' then
    update public.universities set published_revision_id = null where id = school.id;
  end if;

  insert into public.content_reviews (revision_id, actor_id, action, from_status, to_status, note)
  values (target_revision, actor, 'transition', revision.status, next_status, nullif(btrim(review_note), ''));
end;
$$;

revoke all on schema cep_wiki from public, anon, authenticated, service_role;
revoke all on cep_wiki.staff_roles from public, anon, authenticated, service_role;
revoke all on all functions in schema cep_wiki from public, anon, authenticated, service_role;
alter table cep_wiki.staff_roles enable row level security;
grant usage on schema cep_wiki to anon, authenticated;
grant execute on function cep_wiki.is_published_revision(uuid) to anon, authenticated;
grant execute on function cep_wiki.has_staff_role(text), cep_wiki.can_edit_revision(uuid),
  cep_wiki.valid_localized(jsonb) to authenticated;

revoke all on type public.university_revision_status from public, anon, authenticated, service_role;
grant usage on type public.university_revision_status to anon, authenticated;
revoke all on function public.transition_university_revision(uuid, public.university_revision_status, text)
  from public, anon, authenticated, service_role;
grant execute on function public.transition_university_revision(uuid, public.university_revision_status, text)
  to authenticated;

-- Clear Supabase default grants only for the tables created in this migration.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'provinces', 'cities', 'majors', 'universities', 'university_revisions', 'content_reviews',
    'university_translations', 'programs', 'admission_cycles', 'admission_requirements',
    'scholarships', 'cost_items', 'housing_options', 'required_documents', 'university_media', 'content_sources'
  ] loop
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', table_name);
    execute format('alter table public.%I enable row level security', table_name);
  end loop;

  foreach table_name in array array['provinces', 'cities', 'majors'] loop
    execute format('grant select on public.%I to anon, authenticated', table_name);
    execute format('create policy staff_read on public.%I for select to authenticated
      using ((select cep_wiki.has_staff_role()))', table_name);
  end loop;

  foreach table_name in array array[
    'university_translations', 'programs', 'admission_cycles', 'admission_requirements',
    'scholarships', 'cost_items', 'housing_options', 'required_documents', 'university_media', 'content_sources'
  ] loop
    execute format('grant select on public.%I to anon, authenticated', table_name);
    execute format('grant insert, update, delete on public.%I to authenticated', table_name);
    execute format('create policy read_published on public.%I for select to anon, authenticated
      using (cep_wiki.is_published_revision(revision_id))', table_name);
    execute format('create policy staff_read on public.%I for select to authenticated
      using ((select cep_wiki.has_staff_role()))', table_name);
    execute format('create policy editor_insert on public.%I for insert to authenticated
      with check (cep_wiki.can_edit_revision(revision_id))', table_name);
    execute format('create policy editor_update on public.%I for update to authenticated
      using (cep_wiki.can_edit_revision(revision_id)) with check (cep_wiki.can_edit_revision(revision_id))', table_name);
    execute format('create policy editor_delete on public.%I for delete to authenticated
      using (cep_wiki.can_edit_revision(revision_id))', table_name);
    execute format('create trigger guard_revision_content before insert or update or delete on public.%I
      for each row execute function cep_wiki.guard_revision_content()', table_name);
    execute format('create trigger audit_revision_content after insert or update or delete on public.%I
      for each row execute function cep_wiki.audit_revision_content()', table_name);
  end loop;
end;
$$;

create policy read_published on public.provinces for select to anon, authenticated
  using (exists (select 1 from public.cities c where c.province_id = provinces.id));
create policy read_published on public.cities for select to anon, authenticated
  using (exists (
    select 1 from public.university_revisions r where r.city_id = cities.id and cep_wiki.is_published_revision(r.id)
  ));
create policy read_published on public.majors for select to anon, authenticated
  using (exists (
    select 1 from public.programs p where p.major_id = majors.id and cep_wiki.is_published_revision(p.revision_id)
  ));

grant select on public.universities, public.university_revisions to anon, authenticated;
grant insert (slug) on public.universities to authenticated;
grant insert (university_id, city_id, institution_type, classification_codes, official_website, founded_year, display_order, featured_rank)
  on public.university_revisions to authenticated;
grant update (city_id, institution_type, classification_codes, official_website, founded_year, display_order, featured_rank)
  on public.university_revisions to authenticated;
grant select on public.content_reviews to authenticated;

create policy read_published on public.universities for select to anon, authenticated
  using (cep_wiki.is_published_revision(published_revision_id));
create policy staff_read on public.universities for select to authenticated
  using ((select cep_wiki.has_staff_role()));
create policy editor_insert on public.universities for insert to authenticated
  with check ((select cep_wiki.has_staff_role('editor')) and published_revision_id is null);

create policy read_published on public.university_revisions for select to anon, authenticated
  using (cep_wiki.is_published_revision(id));
create policy staff_read on public.university_revisions for select to authenticated
  using ((select cep_wiki.has_staff_role()));
create policy editor_insert on public.university_revisions for insert to authenticated
  with check ((select cep_wiki.has_staff_role('editor')) and status = 'draft' and not development_sample);
create policy editor_update on public.university_revisions for update to authenticated
  using ((select cep_wiki.has_staff_role('editor')) and status = 'draft')
  with check ((select cep_wiki.has_staff_role('editor')) and status = 'draft');

create policy staff_read on public.content_reviews for select to authenticated
  using ((select cep_wiki.has_staff_role()));

commit;
