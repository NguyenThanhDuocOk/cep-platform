import { locales } from '@/i18n/config';
import { sections, type Draft } from './wiki-model';

export type ImportRow = { table: string; row: number; values: Record<string, string> };
export type ImportItem = {
  slug: string;
  action: 'create' | 'update' | 'skip' | 'error';
  error?: string;
  draft?: Draft;
  target?: string;
  expected?: string;
};
const baseColumns = [
  'university_slug',
  'city_code',
  'institution_type',
  'classification_codes',
  'official_website',
  'founded_year',
  'display_order',
  'featured_rank',
  ...['name', 'overview', 'student_life'].flatMap((field) => locales.map((locale) => field + '_' + locale)),
];
export const linkColumns: Record<string, string> = {
  source_id: 'source_key',
  program_id: 'program_key',
  cycle_id: 'cycle_key',
  major_id: 'major_code',
};
export const importTables = [
  { key: 'universities', columns: baseColumns },
  ...sections.map((section) => ({
    key: section.key,
    columns: [
      'university_slug',
      'row_key',
      ...section.fields.flatMap((field) =>
        ['localized', 'multiline'].includes(field.type)
          ? locales.map((locale) => field.key + '_' + locale)
          : [linkColumns[field.key] ?? field.key]
      ),
    ],
  })),
];
export const importColumns = [...new Set(['table', ...importTables.flatMap((table) => table.columns)])];
export function safeCsv(value: unknown) {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
