import { writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// Use Node 24 to load the TypeScript fixture and resolve its one runtime alias.
const catalogUrl = new URL('../src/features/universities/catalog.ts', import.meta.url);
const fixtureUrl = new URL('../src/data/mocks/universities.ts', import.meta.url);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolved = specifier === '@/features/universities/catalog' ? catalogUrl.href : specifier;
    return nextResolve(resolved, context);
  },
});

const [{ cities, provinces, majors }, { universitySamples }] = await Promise.all([
  import(catalogUrl.href),
  import(fixtureUrl.href),
]);
hooks.deregister();

const provinceByCity = new Map();
for (const school of universitySamples) {
  const existing = provinceByCity.get(school.city);
  if (existing && existing !== school.province) throw new Error(`Conflicting province for ${school.city}`);
  provinceByCity.set(school.city, school.province);
}

const labels = (catalog) => Object.entries(catalog).map(([code, names]) => ({ code, names }));
const cityRows = labels(cities).map((city) => {
  const province = provinceByCity.get(city.code);
  if (!province || !Object.hasOwn(provinces, province)) throw new Error(`Province missing for ${city.code}`);
  return { ...city, province };
});
const schools = universitySamples.map((school, index) => ({
  slug: school.slug,
  city: school.city,
  institution_type: school.institutionType,
  official_website: school.website ?? null,
  classification_codes: school.classification,
  display_order: index + 1,
  featured_rank: index < 3 ? index + 1 : null,
  sample_filters: {
    degree: school.degree,
    major: school.major,
    instruction: school.instruction,
    scholarshipType: school.scholarshipType,
  },
  names: school.name,
  overview_vi: school.description,
  cover: `/images/campus-${school.cover}.webp`,
  wide_cover: school.wideCover ?? null,
}));

const json = (value) => `'${JSON.stringify(value, null, 2).replaceAll("'", "''")}'::jsonb`;
const seed = `-- Generated from the existing TypeScript catalog and mock fixture.
-- Regenerate with: node scripts/generate-university-seed.mjs
-- Development only. All rows are unverified drafts. Academic and fee tables stay empty.
begin;

insert into public.provinces (code, names)
select code, names from jsonb_to_recordset(${json(labels(provinces))}) as fixture(code text, names jsonb)
on conflict (code) do nothing;

insert into public.cities (code, province_id, names)
select fixture.code, province.id, fixture.names
from jsonb_to_recordset(${json(cityRows)}) as fixture(code text, province text, names jsonb)
join public.provinces province on province.code = fixture.province
on conflict (code) do nothing;

insert into public.majors (code, names)
select code, names from jsonb_to_recordset(${json(labels(majors))}) as fixture(code text, names jsonb)
on conflict (code) do nothing;

create temporary table cep_seed_schools on commit drop as
select * from jsonb_to_recordset(${json(schools)}) as fixture(
  slug text, city text, institution_type text, official_website text, classification_codes text[],
  display_order integer, featured_rank integer, sample_filters jsonb, names jsonb, overview_vi text,
  cover text, wide_cover text
);

create temporary table cep_seed_new (id uuid primary key, slug text not null) on commit drop;
with new_universities as (
  insert into public.universities (slug)
  select slug from cep_seed_schools
  on conflict (slug) do nothing
  returning id, slug
)
insert into cep_seed_new (id, slug)
select id, slug from new_universities;

-- A rerun leaves existing fixtures and any editorial revisions untouched.
do $$
begin
  if exists (
    select 1 from cep_seed_schools fixture
    join public.universities school on school.slug = fixture.slug
    where not exists (select 1 from cep_seed_new fresh where fresh.id = school.id)
      and not exists (
        select 1 from public.university_revisions r
        where r.university_id = school.id and r.version_no = 1 and r.development_sample
      )
  ) then
    raise exception 'University seed conflicts with an existing non-fixture slug';
  end if;

  if exists (
    select 1 from cep_seed_schools fixture
    left join public.cities city on city.code = fixture.city
    where city.id is null
  ) then
    raise exception 'University seed references a missing city';
  end if;
end;
$$;

insert into public.university_revisions (
  university_id, city_id, institution_type, classification_codes, official_website,
  display_order, featured_rank, development_sample, sample_filters
)
select fresh.id, city.id, fixture.institution_type, fixture.classification_codes, fixture.official_website,
       fixture.display_order, fixture.featured_rank, true, fixture.sample_filters
from cep_seed_new fresh
join cep_seed_schools fixture on fixture.slug = fresh.slug
join public.cities city on city.code = fixture.city;

insert into public.university_translations (revision_id, locale, name, overview)
select r.id, translation.locale, translation.name,
       case when translation.locale = 'vi' then fixture.overview_vi end
from cep_seed_new fresh
join public.university_revisions r on r.university_id = fresh.id and r.version_no = 1
join cep_seed_schools fixture on fixture.slug = fresh.slug
cross join lateral jsonb_each_text(fixture.names) as translation(locale, name);

insert into public.university_media (revision_id, kind, asset_url, is_illustrative)
select r.id, media.kind, media.asset_url, true
from cep_seed_new fresh
join public.university_revisions r on r.university_id = fresh.id and r.version_no = 1
join cep_seed_schools fixture on fixture.slug = fresh.slug
cross join lateral (values ('cover', fixture.cover), ('wide_cover', fixture.wide_cover)) as media(kind, asset_url)
where media.asset_url is not null;

commit;
`;

writeFileSync(new URL('../supabase/seed.sql', import.meta.url), seed, 'utf8');
