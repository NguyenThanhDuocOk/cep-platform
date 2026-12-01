import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import { connection } from 'next/server';
import type { University, Localized, UniversityDetails, Filter } from './catalog';

type SchoolRow = { id: string; slug: string; published_revision_id: string | null };
type NamedRow = { id: string; code: string; names: Localized };
type CityRow = NamedRow & { province_id: string };
type Revision = {
  id: string; university_id: string; city_id: string; institution_type: University['institutionType'];
  classification_codes: University['classification']; official_website: string | null;
  founded_year: number | null; display_order: number | null; featured_rank: number | null;
  development_sample: boolean; sample_filters: Partial<Pick<University, 'degree' | 'major' | 'instruction' | 'scholarshipType'>> | null;
};
type Translation = { revision_id: string; locale: keyof Localized; name: string; overview: string | null; student_life: string | null };
type Child<T> = T & { revision_id: string };

function createDb(url: string, key: string) {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}

// Reuse only the dedicated server-side preview session. RLS still checks each live query.
type PreviewSession = { db: ReturnType<typeof createDb>; expiresAt: number };
let previewSession: PreviewSession | undefined;
let previewLogin: Promise<PreviewSession> | undefined;

async function getPreviewDb(url: string, key: string, email: string, password: string) {
  if (previewSession && previewSession.expiresAt > Date.now() + 60_000) return previewSession.db;
  previewLogin ??= (async () => {
    const db = createDb(url, key);
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error || !data.session?.expires_at) throw new Error('University Wiki preview authentication failed');
    previewSession = { db, expiresAt: data.session.expires_at * 1000 };
    return previewSession;
  })().finally(() => { previewLogin = undefined; });
  return (await previewLogin).db;
}

const client = cache(async () => {
  await connection();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key?.startsWith('sb_publishable_')) throw new Error('Missing Supabase URL or publishable key');
  const preview = process.env.NODE_ENV === 'development' && process.env.CEP_WIKI_DEV_PREVIEW === '1';
  if (preview) {
    if (new URL(url).hostname !== 'ljsdatzmtqltlevobzif.supabase.co') throw new Error('Preview requires CEP Development');
    const email = process.env.CEP_WIKI_PREVIEW_EMAIL;
    const password = process.env.CEP_WIKI_PREVIEW_PASSWORD;
    if (!email || !password) throw new Error('Missing read-only preview credentials');
    return { db: await getPreviewDb(url, key, email, password), preview };
  }
  return { db: createDb(url, key), preview };
});

async function rows<T>(table: string, columns: string, filter?: { column: string; values: string[] }): Promise<T[]> {
  const { db } = await client();
  if (filter && !filter.values.length) return [];
  const result: T[] = [];
  // Batch identifiers and page through PostgREST's maximum response size.
  const batches = filter ? Array.from({ length: Math.ceil(filter.values.length / 100) }, (_, i) => filter.values.slice(i * 100, i * 100 + 100)) : [undefined];
  for (const batch of batches) {
    for (let offset = 0; ; offset += 500) {
      let query = db.from(table).select(columns).order('id').range(offset, offset + 499);
      if (filter && batch) query = query.in(filter.column, batch);
      const { data, error } = await query;
      if (error) throw new Error('University Wiki database query failed: ' + table + ' (' + error.code + ')');
      result.push(...(data as unknown as T[]));
      if (data.length < 500) break;
    }
  }
  return result;
}

const unique = <T,>(values: T[]) => [...new Set(values)];
const localized = (translations: Translation[], field: 'name' | 'overview' | 'student_life'): Localized => ({
  vi: translations.find(row => row.locale === 'vi')?.[field] ?? '',
  en: translations.find(row => row.locale === 'en')?.[field] ?? '',
  'zh-cn': translations.find(row => row.locale === 'zh-cn')?.[field] ?? '',
});

async function load(slugs?: string[]): Promise<University[]> {
  const { preview } = await client();
  const schools = await rows<SchoolRow>('universities', 'id,slug,published_revision_id', slugs ? { column: 'slug', values: slugs } : undefined);
  const revisionFields = 'id,university_id,city_id,institution_type,classification_codes,official_website,founded_year,display_order,featured_rank,development_sample,sample_filters,status,version_no';
  const revisions = await rows<Revision & { status: string; version_no: number }>('university_revisions', revisionFields, { column: 'university_id', values: schools.map(s => s.id) });
  const selected = schools.flatMap(s => {
    const revision = revisions.filter(r => r.university_id === s.id && (preview ? r.development_sample && r.status === 'draft' : r.id === s.published_revision_id && r.status === 'published' && !r.development_sample)).sort((a,b) => b.version_no - a.version_no)[0];
    return revision ? [{ school: s, revision }] : [];
  });
  if (!selected.length) return [];
  const scope = { column: 'revision_id', values: selected.map(s => s.revision.id) };
  const [translations, cities, provinces, majors, programs, cycles, requirements, scholarships, costs, housing, documents, media, sources] = await Promise.all([
    rows<Translation>('university_translations', 'id,revision_id,locale,name,overview,student_life', scope),
    rows<CityRow>('cities', 'id,code,names,province_id'),
    rows<NamedRow>('provinces', 'id,code,names'),
    rows<NamedRow>('majors', 'id,code,names'),
    rows<Child<UniversityDetails['programs'][number]>>('programs', 'id,revision_id,major_id,name,degree_code,instruction_codes,duration_months,source_id', scope),
    rows<Child<UniversityDetails['cycles'][number]>>('admission_cycles', 'id,revision_id,program_id,admission_year,label,opens_on,closes_on,source_id', scope),
    rows<Child<UniversityDetails['requirements'][number]>>('admission_requirements', 'id,revision_id,cycle_id,requirement,source_id', scope),
    rows<Child<UniversityDetails['scholarships'][number]>>('scholarships', 'id,revision_id,cycle_id,type_code,name,details,source_id', scope),
    rows<Child<UniversityDetails['costs'][number]>>('cost_items', 'id,revision_id,cycle_id,category,label,amount,currency,period,source_id', scope),
    rows<Child<UniversityDetails['housing'][number]>>('housing_options', 'id,revision_id,name,details,source_id', scope),
    rows<Child<UniversityDetails['documents'][number]>>('required_documents', 'id,revision_id,cycle_id,name,details,source_id', scope),
    rows<Child<UniversityDetails['media'][number]>>('university_media', 'id,revision_id,kind,asset_url,is_illustrative,position,alt_text,source_id', scope),
    rows<Child<UniversityDetails['sources'][number]>>('content_sources', 'id,revision_id,url,title,applicable_year,verified_at', scope),
  ]);
  return selected.sort((a,b) => (a.revision.display_order ?? Infinity) - (b.revision.display_order ?? Infinity) || a.school.slug.localeCompare(b.school.slug)).map(({ school, revision: r }) => {
    const forRevision = <T extends { revision_id: string },>(items: T[]) => items.filter(item => item.revision_id === r.id);
    const tx = forRevision(translations);
    const city = cities.find(c => c.id === r.city_id);
    const province = provinces.find(p => p.id === city?.province_id);
    const details: UniversityDetails = {
      overview: localized(tx, 'overview'), studentLife: localized(tx, 'student_life'),
      programs: forRevision(programs), cycles: forRevision(cycles), requirements: forRevision(requirements),
      scholarships: forRevision(scholarships), costs: forRevision(costs), housing: forRevision(housing),
      documents: forRevision(documents), media: forRevision(media).sort((a,b) => a.position - b.position), sources: forRevision(sources),
    };
    const cover = details.media.find(m => m.kind === 'cover');
    const wide = details.media.find(m => m.kind === 'wide_cover');
    const majorCodes = unique(details.programs.flatMap(p => majors.find(m => m.id === p.major_id)?.code ?? []));
    const filters = r.development_sample ? r.sample_filters : null;
    const labels: Partial<Record<Filter, Record<string, Localized>>> = {
      city: city ? { [city.code]: city.names } : {},
      province: province ? { [province.code]: province.names } : {},
      major: Object.fromEntries(majors.filter(m => (filters?.major ?? majorCodes).includes(m.code)).map(m => [m.code, m.names])),
    };
    return {
      slug: school.slug, name: localized(tx, 'name'), city: city?.code ?? '', province: province?.code ?? '',
      classification: r.classification_codes, institutionType: r.institution_type,
      degree: filters?.degree ?? unique(details.programs.map(p => p.degree_code)),
      major: filters?.major ?? majorCodes,
      instruction: filters?.instruction ?? unique(details.programs.flatMap(p => p.instruction_codes)),
      scholarshipType: filters?.scholarshipType ?? unique(details.scholarships.map(s => s.type_code)),
      cover: 0, coverUrl: cover?.asset_url, wideCover: wide?.asset_url, illustrative: cover?.is_illustrative ?? false,
      website: r.official_website ?? undefined, description: details.overview.vi, foundedYear: r.founded_year ?? undefined,
      featuredRank: r.featured_rank ?? undefined, labels, details,
      source: { status: r.development_sample ? 'sample' : 'published' },
    };
  });
}

export const list = cache(() => load());
export async function getFeatured() {
  return (await list()).filter(s => s.featuredRank !== undefined).sort((a,b) => a.featuredRank! - b.featuredRank!).slice(0, 3);
}
export const getBySlug = cache(async (slug: string) => (await load([slug]))[0]);
export async function getBySlugs(slugs: string[]) {
  const schools = await load(unique(slugs).slice(0, 3));
  return slugs.flatMap(slug => schools.find(s => s.slug === slug) ?? []).slice(0, 3);
}
