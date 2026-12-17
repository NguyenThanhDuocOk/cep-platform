import { locales, type Locale } from '@/i18n/config';
import {
  classifications,
  degrees,
  institutionTypes,
  languages,
  scholarships,
} from '@/features/universities/catalog';

export const wikiSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const wikiId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const statuses = ['draft', 'pending_review', 'approved', 'published', 'rejected', 'archived'] as const;
export type WikiStatus = (typeof statuses)[number];
export type Labels = Partial<Record<Locale, string>>;
export type FieldValue = string | number | boolean | string[] | Labels | null;
export type Row = { id: string } & Record<string, FieldValue>;
export type Reference = { id: string; code: string; names: Labels };
export type References = Record<'city' | 'province' | 'major', Reference[]>;
export type Operation = 'submit' | 'approve' | 'publish' | 'reject';

type Field = {
  key: string;
  type: 'text' | 'localized' | 'multiline' | 'select' | 'checks' | 'number' | 'date' | 'boolean' | 'url';
  required?: boolean;
  options?: string[];
  reference?: keyof References | SectionKey;
  min?: number;
  max?: number;
  step?: number;
};
const options = (key: string, values: string[], required = true): Field => ({
  key,
  type: 'select',
  options: values,
  required,
});
const ref = (key: string, reference: Field['reference'], required = false): Field => ({
  key,
  type: 'select',
  reference,
  required,
});
const localized = (key: string, required = false, multiline = false): Field => ({
  key,
  type: multiline ? 'multiline' : 'localized',
  required,
});
const number = (key: string, min: number, max = 2147483647, required = false, step = 1): Field => ({
  key,
  type: 'number',
  min,
  max,
  required,
  step,
});
const url = (key: string, required = false): Field => ({ key, type: 'url', required });
const date = (key: string): Field => ({ key, type: 'date' });
const source = ref('source_id', 'content_sources');
const cycle = ref('cycle_id', 'admission_cycles');
const details = localized('details', false, true);
export const overviewFields = [
  ref('city_id', 'city', true),
  options('institution_type', Object.keys(institutionTypes)),
  { key: 'classification_codes', type: 'checks', options: Object.keys(classifications) } satisfies Field,
  url('official_website'),
  number('founded_year', 1, 9999),
  number('display_order', 0),
  number('featured_rank', 1),
];
export type SectionKey =
  | 'content_sources'
  | 'programs'
  | 'admission_cycles'
  | 'admission_requirements'
  | 'scholarships'
  | 'cost_items'
  | 'housing_options'
  | 'required_documents'
  | 'university_media'
  | 'university_rankings';
export const sections: { key: SectionKey; title: string; fields: Field[] }[] = [
  {
    key: 'content_sources',
    title: 'url',
    fields: [
      url('url', true),
      localized('title'),
      number('applicable_year', 1900, 9999),
      date('verified_at'),
    ],
  },
  {
    key: 'programs',
    title: 'name',
    fields: [
      localized('name', true),
      ref('major_id', 'major', true),
      options('degree_code', Object.keys(degrees)),
      { key: 'instruction_codes', type: 'checks', options: Object.keys(languages), required: true },
      number('duration_months', 1),
      source,
    ],
  },
  {
    key: 'admission_cycles',
    title: 'label',
    fields: [
      localized('label', true),
      number('admission_year', 1900, 9999, true),
      ref('program_id', 'programs'),
      date('opens_on'),
      date('closes_on'),
      source,
    ],
  },
  {
    key: 'admission_requirements',
    title: 'requirement',
    fields: [localized('requirement', true, true), { ...cycle, required: true }, source],
  },
  {
    key: 'scholarships',
    title: 'name',
    fields: [
      localized('name', true),
      options('type_code', Object.keys(scholarships)),
      details,
      cycle,
      source,
    ],
  },
  {
    key: 'cost_items',
    title: 'label',
    fields: [
      localized('label', true),
      number('amount', 0, 999999999999.99, true, 0.01),
      { key: 'currency', type: 'text', required: true },
      options('category', ['tuition', 'application', 'housing', 'insurance', 'living', 'other']),
      options('period', ['once', 'month', 'semester', 'year'], false),
      cycle,
      source,
    ],
  },
  { key: 'housing_options', title: 'name', fields: [localized('name', true), details, source] },
  { key: 'required_documents', title: 'name', fields: [localized('name', true), details, cycle, source] },
  {
    key: 'university_rankings',
    title: 'publisher_name',
    fields: [
      { key: 'publisher_name', type: 'text', required: true },
      number('ranking_year', 1900, 9999, true),
      { key: 'rank_value', type: 'text', required: true },
      localized('scope', true),
      { ...date('verified_at'), required: true },
      { ...source, required: true },
    ],
  },
  {
    key: 'university_media',
    title: 'asset_url',
    fields: [
      url('asset_url', true),
      options('kind', ['logo', 'cover', 'wide_cover', 'gallery']),
      number('position', 0, 2147483647, true),
      localized('alt_text'),
      { key: 'is_illustrative', type: 'boolean' },
      { key: 'attribution', type: 'text' },
      options('usage_rights', ['owned', 'licensed', 'permission', 'public_domain'], false),
      source,
    ],
  },
];

export type Translation = {
  id: string;
  locale: Locale;
  name: string;
  overview: string | null;
  student_life: string | null;
};
export type Content = Record<SectionKey, Row[]> & { university_translations: Translation[] };
export type Revision = Row & { status: WikiStatus; updated_at: string; version_no: number };
export type Version = Pick<Revision, 'id' | 'status' | 'version_no'> & { approved: boolean };
export type History = {
  id: string;
  action: 'created' | 'inserted' | 'updated' | 'deleted' | 'transition' | 'approved';
  to_status: WikiStatus | null;
  entity_table: string | null;
  from_status: WikiStatus | null;
  actor_id: string | null;
  created_at: string;
  note: string | null;
};
export type RecordDetail = {
  revision: Revision;
  content: Content;
  versions: Version[];
  history: History[];
  published: string | null;
  contributor: boolean;
};
export type ListItem = Version & {
  cms_state?: 'draft' | 'published' | 'hidden' | 'trash';
  slug: string;
  published_revision_id: string | null;
  names: Labels;
  city_id: string;
  updated_at: string;
};
export type ListResult = { items: ListItem[]; page: number; total: number };
export type Draft = { fields: Record<string, FieldValue>; content: Content };

export function label(value: FieldValue | undefined, locale: Locale) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value[locale] || locales.map((key) => value[key]).find(Boolean) || '';
  }
  return '';
}

export function versionStatus(version: Version): WikiStatus {
  return version.status === 'pending_review' && version.approved ? 'approved' : version.status;
}

export function emptyDraft(): Draft {
  return {
    fields: {
      city_id: null,
      institution_type: 'public',
      classification_codes: [],
      official_website: null,
      founded_year: null,
      display_order: null,
      featured_rank: null,
    },
    content: Object.assign(
      Object.fromEntries(sections.map(({ key }) => [key, [] as Row[]])) as Record<SectionKey, Row[]>,
      { university_translations: [] }
    ),
  };
}

export function suggestSlug(name: string) {
  return (
    name
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 100)
      .replace(/-$/g, '') || 'university'
  );
}

export function sectionMissing(section: (typeof sections)[number], rows: Row[]) {
  return rows.reduce(
    (total, row) =>
      total +
      section.fields.filter((field) => {
        try {
          parseField(field, row[field.key]);
          return false;
        } catch {
          return true;
        }
      }).length,
    0
  );
}

function parseField(field: Field, raw: FieldValue | undefined): FieldValue {
  const value = typeof raw === 'string' ? raw.trim() : (raw ?? null);
  const { type, key, required } = field;
  if (type === 'boolean') {
    if (typeof value !== 'boolean') throw new Error(key);
    return value;
  }
  if (type === 'checks') {
    if (
      !Array.isArray(value) ||
      (required && !value.length) ||
      value.some((code) => !field.options?.includes(code))
    )
      throw new Error(key);
    return [...new Set(value)];
  }
  if (type === 'localized' || type === 'multiline') {
    const text = Object.fromEntries(
      locales.flatMap((locale) => {
        const entry = value && typeof value === 'object' && !Array.isArray(value) ? value[locale] : undefined;
        return typeof entry === 'string' && entry.trim() ? [[locale, entry.trim()]] : [];
      })
    );
    if (Object.keys(text).length) return text;
    if (required) throw new Error(key);
    return null;
  }
  if (value === null || value === '') {
    if (required) throw new Error(key);
    return null;
  }
  if (type === 'number') {
    const n = Number(value);
    if (
      (typeof value !== 'number' && typeof value !== 'string') ||
      !Number.isFinite(n) ||
      n < field.min! ||
      n > field.max! ||
      (field.step === 1 && !Number.isInteger(n))
    )
      throw new Error(key);
    return n;
  }
  if (typeof value !== 'string') throw new Error(key);
  if (type === 'select' && !(field.reference ? wikiId.test(value) : field.options?.includes(value)))
    throw new Error(key);
  if (type === 'date' && !/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value)) throw new Error(key);
  if (key === 'currency' && !/^[A-Z]{3}$/.test(value)) throw new Error(key);
  if (
    type === 'url' &&
    !(key === 'asset_url' && /^(?:\/images\/[^\s?#]+|\/api\/wiki\/media\/[0-9a-f-]{36}\/)$/i.test(value))
  ) {
    const parsed = URL.parse(value);
    if (!/^https?:\/\/\S+$/.test(value) || !parsed?.hostname || parsed.username || parsed.password)
      throw new Error(key);
  }
  return value;
}

export function validateDraft(input: Draft): Draft {
  const readFields = (definitions: Field[], row: Record<string, FieldValue>) =>
    Object.fromEntries(definitions.map((field) => [field.key, parseField(field, row[field.key])]));
  const fields = readFields(overviewFields, input.fields);
  if (typeof input.fields.translation_state === 'string') {
    const state: unknown = JSON.parse(input.fields.translation_state);
    if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error('translation_state');
    fields.translation_state = input.fields.translation_state;
  }
  const content = {} as Content;
  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
  content.university_translations = input.content.university_translations
    .flatMap((row) => {
      const name = row.name.trim();
      const overview = row.overview?.trim() || null;
      const student_life = row.student_life?.trim() || null;
      if (!name && !overview && !student_life) return [];
      if (!wikiId.test(row.id) || !locales.includes(row.locale) || !name) throw new Error('name');
      return [{ id: row.id, locale: row.locale, name, overview, student_life }];
    })
    .sort(byId);
  for (const section of sections) {
    content[section.key] = input.content[section.key]
      .map((row) => {
        if (!wikiId.test(row.id)) throw new Error('id');
        const normalized: Row = { id: row.id, ...readFields(section.fields, row) };
        if (section.key === 'university_media' && row.asset_id) {
          if (typeof row.asset_id !== 'string' || !wikiId.test(row.asset_id)) throw new Error('asset_url');
          normalized.asset_id = row.asset_id;
        }
        return normalized;
      })
      .sort(byId);
  }
  return { fields, content };
}
