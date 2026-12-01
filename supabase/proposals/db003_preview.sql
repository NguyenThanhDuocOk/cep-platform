-- DB-003: Development only. Lead-approved and applied to ljsdatzmtqltlevobzif
-- as remote migration 20261130074003_development_preview on 2026-11-30.
-- Keep separate from Production migrations; do not reapply to this project.
-- Provision a dedicated Auth account separately; add its UUID as a DB administrator.
-- Never assign that account a staff role. No anonymous draft policies or write grants.
begin;
create table cep_wiki.preview_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table cep_wiki.preview_users enable row level security;
revoke all on cep_wiki.preview_users from public, anon, authenticated, service_role;

create function cep_wiki.is_preview_user() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from cep_wiki.preview_users where user_id = auth.uid())
    and not cep_wiki.has_staff_role();
$$;
create function cep_wiki.can_preview_revision(target uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select cep_wiki.is_preview_user() and exists (
    select 1 from public.university_revisions
    where id = target and development_sample and status = 'draft'
  );
$$;
revoke all on function cep_wiki.is_preview_user(), cep_wiki.can_preview_revision(uuid)
  from public, anon, authenticated, service_role;
grant execute on function cep_wiki.is_preview_user(), cep_wiki.can_preview_revision(uuid)
  to authenticated;

create policy preview_sample on public.university_revisions for select to authenticated
  using (cep_wiki.can_preview_revision(id));
create policy preview_sample on public.universities for select to authenticated
  using (exists (select 1 from public.university_revisions r
    where r.university_id = universities.id and cep_wiki.can_preview_revision(r.id)));
create policy preview_sample on public.cities for select to authenticated
  using (exists (select 1 from public.university_revisions r
    where r.city_id = cities.id and cep_wiki.can_preview_revision(r.id)));
create policy preview_sample on public.provinces for select to authenticated
  using (exists (select 1 from public.cities c join public.university_revisions r on r.city_id = c.id
    where c.province_id = provinces.id and cep_wiki.can_preview_revision(r.id)));
create policy preview_sample on public.majors for select to authenticated
  using (exists (select 1 from public.university_revisions r
    where cep_wiki.can_preview_revision(r.id) and (r.sample_filters->'major') ? majors.code)
    or exists (select 1 from public.programs p
      where p.major_id = majors.id and cep_wiki.can_preview_revision(p.revision_id)));

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'university_translations', 'programs', 'admission_cycles', 'admission_requirements',
    'scholarships', 'cost_items', 'housing_options', 'required_documents',
    'university_media', 'content_sources'
  ] loop
    execute format('create policy preview_sample on public.%I for select to authenticated
      using (cep_wiki.can_preview_revision(revision_id))', table_name);
  end loop;
end;
$$;
commit;
-- After approval and Auth account creation, administrator inserts only the actual account UUID.
-- To revoke preview access, administrator removes that membership.
