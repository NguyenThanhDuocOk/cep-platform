import { locales, type Locale } from '@/i18n/config';
import { sections, type Draft, type Labels, type SectionKey } from './wiki-model';

export type Segment = {
  key: string;
  section: string;
  field: string;
  source: string;
  current: string;
  preserve: boolean;
};
export type Stamp = {
  source: Locale;
  target: Locale;
  sourceHash: string;
  targetHash: string;
  reviewed: boolean;
};
export type TranslationFile = {
  format: 'cep-wiki-translations-v1';
  source: Locale;
  target: Locale;
  segments: (Segment & { translated: string })[];
};

export async function textHash(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
export function translationState(draft: Draft): Record<string, Stamp> {
  try {
    return JSON.parse(String(draft.fields.translation_state ?? '{}'));
  } catch {
    return {};
  }
}
export function translationSegments(
  draft: Draft,
  source: Locale,
  target: Locale,
  section = 'all',
  overwrite = false
): Segment[] {
  const segments: Segment[] = [];
  if (section === 'all' || section === 'overview') {
    const from = draft.content.university_translations.find((row) => row.locale === source);
    const to = draft.content.university_translations.find((row) => row.locale === target);
    for (const field of ['name', 'overview', 'student_life'] as const) {
      if (from?.[field]?.trim() && (overwrite || !to?.[field]?.trim()))
        segments.push({
          key: 'overview.' + field + '.' + target,
          section: 'overview',
          field,
          source: from[field]!,
          current: to?.[field] ?? '',
          preserve: field === 'name',
        });
    }
  }
  for (const group of sections.filter((group) => section === 'all' || section === group.key)) {
    for (const row of draft.content[group.key])
      for (const field of group.fields.filter((field) => ['localized', 'multiline'].includes(field.type))) {
        const value = row[field.key] as Labels | null;
        if (value?.[source]?.trim() && (overwrite || !value[target]?.trim()))
          segments.push({
            key: group.key + '.' + row.id + '.' + field.key + '.' + target,
            section: group.key,
            field: field.key,
            source: value[source]!,
            current: value[target] ?? '',
            preserve: false,
          });
      }
  }
  return segments;
}
export async function applyTranslationFile(
  draft: Draft,
  file: TranslationFile,
  overwrite: boolean,
  reviewed: boolean
): Promise<Draft> {
  if (
    file.format !== 'cep-wiki-translations-v1' ||
    !locales.includes(file.source) ||
    !locales.includes(file.target) ||
    file.source === file.target ||
    !Array.isArray(file.segments) ||
    file.segments.length > 500
  )
    throw Error('invalid');
  const next = structuredClone(draft);
  const valid = new Map(
    translationSegments(draft, file.source, file.target, 'all', true).map((segment) => [segment.key, segment])
  );
  const state = translationState(draft);
  for (const segment of file.segments) {
    const original = valid.get(segment.key);
    if (
      !original ||
      segment.source !== original.source ||
      typeof segment.translated !== 'string' ||
      !segment.translated.trim() ||
      segment.translated.length > 30000 ||
      (!overwrite && original.current)
    )
      throw Error('stale');
    const text = original.preserve ? original.source : segment.translated.trim();
    if (!sameProtectedValues(original.source, text)) throw Error('protectedValues');
    if (original.section === 'overview') {
      let row = next.content.university_translations.find((row) => row.locale === file.target);
      if (!row) {
        row = { id: crypto.randomUUID(), locale: file.target, name: '', overview: null, student_life: null };
        next.content.university_translations.push(row);
      }
      row[original.field as 'name' | 'overview' | 'student_life'] = text;
    } else {
      const id = segment.key.split('.')[1];
      const row = next.content[original.section as SectionKey].find((row) => row.id === id)!;
      row[original.field] = { ...(row[original.field] as Labels), [file.target]: text };
    }
    state[segment.key] = {
      source: file.source,
      target: file.target,
      sourceHash: await textHash(original.source),
      targetHash: await textHash(text),
      reviewed,
    };
  }
  next.fields.translation_state = JSON.stringify(state);
  return next;
}
export async function staleTranslations(draft: Draft) {
  const state = translationState(draft);
  let stale = 0;
  let unreviewed = 0;
  for (const [key, stamp] of Object.entries(state)) {
    const parts = key.split('.');
    let source = '';
    let target = '';
    if (parts[0] === 'overview') {
      const field = parts[1] as 'name' | 'overview' | 'student_life';
      source =
        draft.content.university_translations.find((row) => row.locale === stamp.source)?.[field] ?? '';
      target =
        draft.content.university_translations.find((row) => row.locale === stamp.target)?.[field] ?? '';
    } else {
      const row = draft.content[parts[0] as SectionKey]?.find((row) => row.id === parts[1]);
      const value = row?.[parts[2]] as Labels | undefined;
      source = value?.[stamp.source] ?? '';
      target = value?.[stamp.target] ?? '';
    }
    if (!target.trim()) continue;
    if (!source.trim() || stamp.sourceHash !== (await textHash(source))) stale++;
    if (!stamp.reviewed || stamp.targetHash !== (await textHash(target))) unreviewed++;
  }
  return { stale, unreviewed };
}
const protectedPattern =
  /https?:\/\/[^\s<>]+|\d+(?:[.,:/-]\d+)*(?:%|％)?|\b(?:CNY|RMB|USD|VND|EUR|HSK|HSKK|IELTS|TOEFL|CSCA)\b/giu;
export function protectedValues(text: string) {
  return [...text.matchAll(protectedPattern)].map((match) => match[0]).sort();
}
export function sameProtectedValues(source: string, target: string) {
  return JSON.stringify(protectedValues(source)) === JSON.stringify(protectedValues(target));
}
