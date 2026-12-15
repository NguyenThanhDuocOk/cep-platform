import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import { connection } from 'next/server';
import { headers } from 'next/headers';
import { developmentProject, isLocalPreviewRequest, previewEnabled, previewIdentity, supabaseConfig } from '@/lib/supabase/config';
import type { University, Localized, UniversityDetails, Filter } from './catalog';
import { withLabelFallback } from './catalog';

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
type RevisionScope = { column: 'revision_id'; values: string[] };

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

async function getPreviewDb(url: string, key: string, identity: { id: string; email: string }, password: string) {
  if (previewSession && previewSession.expiresAt > Date.now() + 60_000) return previewSession.db;
  previewLogin ??= (async () => {
    const db = createDb(url, key);
    const { data, error } = await db.auth.signInWithPassword({ email: identity.email, password });
    if (error || !data.session?.expires_at || data.user?.id !== identity.id) {
      throw new Error('University Wiki preview authentication failed');
    }
    previewSession = { db, expiresAt: data.session.expires_at * 1000 };
    return previewSession;
  })().finally(() => { previewLogin = undefined; });
  return (await previewLogin).db;
}

const client = cache(async () => {
  await connection();
  const config = supabaseConfig();
  if (!config) throw new Error('Missing Supabase URL or publishable key');
  const { url, key } = config;
  if (previewEnabled() && new URL(url).origin === developmentProject && isLocalPreviewRequest(await headers())) {
    const identity = previewIdentity();
    const password = process.env.CEP_WIKI_PREVIEW_PASSWORD;
    if (identity && password) return { db: await getPreviewDb(url, key, identity, password), preview: true };
  }
  return { db: createDb(url, key), preview: false };
});

async function rows<T>(table: string, columns: string, filter?: { column: string; values: string[] }, optional = false): Promise<T[]> {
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
      if (error && optional && ['PGRST205', '42P01'].includes(error.code)) return [];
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

// Cards and filters don't use these tables. Detail and comparison retain the full record.
async function readDetailRows(scope: RevisionScope) {
  const [cycles, requirements, costs, housing, documents, sources, rankings] = await Promise.all([
    rows<Child<UniversityDetails['cycles'][number]>>('admission_cycles', 'id,revision_id,program_id,admission_year,label,opens_on,closes_on,source_id', scope),
    rows<Child<UniversityDetails['requirements'][number]>>('admission_requirements', 'id,revision_id,cycle_id,requirement,source_id', scope),
    rows<Child<UniversityDetails['costs'][number]>>('cost_items', 'id,revision_id,cycle_id,category,label,amount,currency,period,source_id', scope),
    rows<Child<UniversityDetails['housing'][number]>>('housing_options', 'id,revision_id,name,details,source_id', scope),
    rows<Child<UniversityDetails['documents'][number]>>('required_documents', 'id,revision_id,cycle_id,name,details,source_id', scope),
    rows<Child<UniversityDetails['sources'][number]>>('content_sources', 'id,revision_id,url,title,applicable_year,verified_at', scope),
    rows<Child<NonNullable<UniversityDetails['rankings']>[number]>>('university_rankings',
      'id,revision_id,publisher_name,ranking_year,rank_value,scope,verified_at,source_id', scope, true),
  ]);
  return { cycles, requirements, costs, housing, documents, sources, rankings };
}

async function load(slugs?: string[], includeDetail = !!slugs): Promise<University[]> {
  const { preview } = await client();
  const schools = await rows<SchoolRow>('universities', 'id,slug,published_revision_id', slugs ? { column: 'slug', values: slugs } : undefined);
  const revisionFields = 'id,university_id,city_id,institution_type,classification_codes,official_website,founded_year,display_order,featured_rank,development_sample,sample_filters,status,version_no';
  const revisions = await rows<Revision & { status: string; version_no: number }>('university_revisions', revisionFields, { column: 'university_id', values: schools.map(s => s.id) });
  const selected = schools.flatMap(s => {
    const published = revisions.find(r => r.id === s.published_revision_id && r.university_id === s.id
      && r.status === 'published' && !r.development_sample);
    const sample = () => revisions.filter(r => r.university_id === s.id && r.development_sample && r.status === 'draft')
      .sort((a, b) => b.version_no - a.version_no)[0];
    const revision = published ?? (preview ? sample() : undefined);
    return revision ? [{ school: s, revision }] : [];
  });
  if (!selected.length) return [];
  const scope: RevisionScope = { column: 'revision_id', values: selected.map(s => s.revision.id) };
  const [translations, cities, provinces, majors, programs, scholarships, media, detailRows, cardCosts] = await Promise.all([
    rows<Translation>('university_translations', 'id,revision_id,locale,name,overview,student_life', scope),
    rows<CityRow>('cities', 'id,code,names,province_id'),
    rows<NamedRow>('provinces', 'id,code,names'),
    rows<NamedRow>('majors', 'id,code,names'),
    rows<Child<UniversityDetails['programs'][number]>>('programs', 'id,revision_id,major_id,name,degree_code,instruction_codes,duration_months,source_id', scope),
    rows<Child<UniversityDetails['scholarships'][number]>>('scholarships', 'id,revision_id,cycle_id,type_code,name,details,source_id', scope),
    rows<Child<UniversityDetails['media'][number]>>('university_media', '*', scope),
    includeDetail ? readDetailRows(scope) : null,
    includeDetail ? [] : rows<Child<Pick<UniversityDetails['costs'][number],'amount'|'currency'|'period'|'category'>>>('cost_items','revision_id,amount,currency,period,category',scope),
  ]);
  return selected.sort((a,b) => (a.revision.display_order ?? Infinity) - (b.revision.display_order ?? Infinity) || a.school.slug.localeCompare(b.school.slug)).map(({ school, revision: r }) => {
    const forRevision = <T extends { revision_id: string },>(items: T[]) => items.filter(item => item.revision_id === r.id);
    const tx = forRevision(translations);
    const city = cities.find(c => c.id === r.city_id);
    const province = provinces.find(p => p.id === city?.province_id);
    const overview = localized(tx, 'overview');
    const schoolPrograms = forRevision(programs);
    const schoolScholarships = forRevision(scholarships);
    const schoolMedia = forRevision(media).sort((a,b) => a.position - b.position);
    const details: UniversityDetails | undefined = detailRows ? {
      overview, studentLife: localized(tx, 'student_life'), programs: schoolPrograms,
      cycles: forRevision(detailRows.cycles), requirements: forRevision(detailRows.requirements), scholarships: schoolScholarships,
      costs: forRevision(detailRows.costs), housing: forRevision(detailRows.housing), documents: forRevision(detailRows.documents),
      media: schoolMedia, sources: forRevision(detailRows.sources),
      rankings: forRevision(detailRows.rankings),
    } : undefined;
    const cover = schoolMedia.find(m => m.kind === 'cover');
    const wide = schoolMedia.find(m => m.kind === 'wide_cover');
    const majorCodes = unique(schoolPrograms.flatMap(p => majors.find(m => m.id === p.major_id)?.code ?? []));
    const filters = r.development_sample ? r.sample_filters : null;
    const labels: Partial<Record<Filter, Record<string, Localized>>> = {
      city: city ? { [city.code]: city.names } : {},
      province: province ? { [province.code]: province.names } : {},
      major: Object.fromEntries(majors.filter(m => (filters?.major ?? majorCodes).includes(m.code)).map(m => [m.code, m.names])),
    };
    return {
      slug: school.slug, name: withLabelFallback(localized(tx, 'name')), city: city?.code ?? '', province: province?.code ?? '',
      classification: r.classification_codes, institutionType: r.institution_type,
      degree: filters?.degree ?? unique(schoolPrograms.map(p => p.degree_code)),
      programCount:schoolPrograms.length,
      major: filters?.major ?? majorCodes,
      instruction: filters?.instruction ?? unique(schoolPrograms.flatMap(p => p.instruction_codes)),
      scholarshipType: filters?.scholarshipType ?? unique(schoolScholarships.map(s => s.type_code)),
      cover: 0, coverUrl: cover?.asset_url, wideCover: wide?.asset_url, illustrative: cover?.is_illustrative ?? false,
      logoUrl: schoolMedia.find(m => m.kind === 'logo')?.asset_url,
      website: r.official_website ?? undefined, description: overview.vi, foundedYear: r.founded_year ?? undefined,
      featuredRank: r.featured_rank ?? undefined, labels, ...(details ? { details } : { overview }),
      tuition: forRevision(detailRows?.costs??cardCosts).filter(cost=>cost.category==='tuition').map(({amount,currency,period})=>({amount,currency,period})),
      source: { status: r.development_sample ? 'sample' : 'published' },
    };
  });
}

export const list = cache(() => load());
export async function getFeatured() {
  return (await list()).filter(s => s.featuredRank !== undefined).sort((a,b) => a.featuredRank! - b.featuredRank!).slice(0, 3);
}
export const getBySlug = cache(async (slug: string) => (await load([slug]))[0]);
export const getCardsBySlugs = cache((slugs: string[]) => load(unique(slugs), false));
export async function getBySlugs(slugs: string[]) {
  const schools = await load(unique(slugs).slice(0, 3));
  return slugs.flatMap(slug => schools.find(s => s.slug === slug) ?? []).slice(0, 3);
}
