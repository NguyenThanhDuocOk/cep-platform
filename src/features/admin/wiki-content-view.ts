import { locales, type Locale } from '@/i18n/config';
import { label, overviewFields, sections, type Draft, type FieldValue, type References } from './wiki-model';

export type ContentGroup = {
  key: string;
  rows: { title: string; fields: { key: string; value: FieldValue; option?: boolean }[] }[];
};
export function contentGroups(draft: Draft, references: References, locale: Locale): ContentGroup[] {
  const fieldValue = (field: (typeof overviewFields)[number], value: FieldValue): FieldValue => {
    if (!field.reference || !value) return value;
    if (['city', 'province', 'major'].includes(field.reference)) {
      const row = references[field.reference as keyof References].find((row) => row.id === value);
      return row ? row.names : null;
    }
    const group = sections.find((group) => group.key === field.reference)!;
    const row = draft.content[group.key].find((row) => row.id === value);
    return row?.[group.title] ?? null;
  };
  const overview: ContentGroup = {
    key: 'overview',
    rows: [
      {
        title: '',
        fields: overviewFields.map((field) => ({
          key: field.key,
          value: fieldValue(field, draft.fields[field.key]),
          option: !!field.options,
        })),
      },
      ...locales.map((language) => ({
        title: language.toUpperCase(),
        fields: ['name', 'overview', 'student_life'].map((key) => ({
          key,
          value:
            draft.content.university_translations.find((row) => row.locale === language)?.[
              key as 'name' | 'overview' | 'student_life'
            ] ?? null,
        })),
      })),
    ],
  };
  const groups: ContentGroup[] = sections.map((group) => ({
    key: group.key,
    rows: draft.content[group.key].map((row) => ({
      title: label(row[group.title], locale),
      fields: group.fields.map((field) => ({
        key: field.key,
        value: fieldValue(field, row[field.key] ?? null),
        option: !!field.options,
      })),
    })),
  }));
  return [overview, ...groups];
}
const canonical = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === 'object'
      ? Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => [k, canonical(v)])
        )
      : value;
export function groupFingerprint(group: ContentGroup) {
  // Copying a revision remaps UUIDs; compare meaningful values and resolved relationships.
  return JSON.stringify(group.rows.map((row) => JSON.stringify(canonical(row))).sort());
}

export function changedGroupFields(before: ContentGroup, after: ContentGroup): [ContentGroup, ContentGroup] {
  const remaining = [...before.rows];
  const pending: ContentGroup['rows'] = [];
  const oldRows: ContentGroup['rows'] = [],
    newRows: ContentGroup['rows'] = [];
  const fingerprint = (row: ContentGroup['rows'][number]) => groupFingerprint({ key: '', rows: [row] });
  for (const row of after.rows) {
    const exact = remaining.findIndex((old) => fingerprint(old) === fingerprint(row));
    if (exact >= 0) {
      remaining.splice(exact, 1);
      continue;
    }
    pending.push(row);
  }
  for (const row of pending) {
    const match = remaining.findIndex((old) => old.title === row.title);
    const old = match >= 0 ? remaining.splice(match, 1)[0] : undefined;
    const keys = new Set(
      [...row.fields, ...(old?.fields ?? [])]
        .filter((field) => {
          const previous = old?.fields.find((item) => item.key === field.key);
          const next = row.fields.find((item) => item.key === field.key);
          return (
            JSON.stringify(canonical(previous?.value ?? null)) !==
            JSON.stringify(canonical(next?.value ?? null))
          );
        })
        .map((field) => field.key)
    );
    if (old) oldRows.push({ ...old, fields: old.fields.filter((field) => keys.has(field.key)) });
    newRows.push({ ...row, fields: row.fields.filter((field) => keys.has(field.key)) });
  }
  oldRows.push(...remaining);
  return [
    { key: before.key, rows: oldRows },
    { key: after.key, rows: newRows },
  ];
}
