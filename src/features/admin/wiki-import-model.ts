import ExcelJS from 'exceljs';
import { Readable } from 'node:stream';
import { inflateRawSync } from 'node:zlib';
import { locales } from '@/i18n/config';
import {
  importColumns,
  importTables,
  linkColumns,
  safeCsv,
  type ImportItem,
  type ImportRow,
} from './wiki-import-columns';
import {
  emptyDraft,
  overviewFields,
  sections,
  suggestSlug,
  validateDraft,
  wikiSlug,
  type FieldValue,
  type References,
  type Row,
} from './wiki-model';

export async function importTemplate(format: 'xlsx' | 'csv') {
  if (format === 'csv') return Buffer.from('\uFEFF' + importColumns.map(safeCsv).join(',') + '\r\n', 'utf8');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CEP';
  for (const table of importTables) {
    const sheet = workbook.addWorksheet(table.key);
    sheet.columns = table.columns.map((header) => ({
      header,
      key: header,
      width: Math.min(42, Math.max(18, header.length + 3)),
    }));
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: table.columns.length } };
    sheet.getRow(1).font = { name: 'Arial', bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF650817' } };
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
function checkZip(buffer: Buffer) {
  let directory = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--)
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      directory = i;
      break;
    }
  if (directory < 0) throw Error('xlsx');
  const count = buffer.readUInt16LE(directory + 10);
  if (
    count > 100 ||
    count === 0xffff ||
    buffer.readUInt16LE(directory + 4) !== 0 ||
    buffer.readUInt16LE(directory + 6) !== 0
  )
    throw Error('xlsx');
  const centralStart = buffer.readUInt32LE(directory + 16);
  let offset = centralStart,
    total = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) throw Error('xlsx');
    const expandedSize = buffer.readUInt32LE(offset + 24);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const method = buffer.readUInt16LE(offset + 10);
    const local = buffer.readUInt32LE(offset + 42);
    const length = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 46, offset + 46 + length).toString('utf8');
    if (
      total + expandedSize > 20000000 ||
      /vbaProject|externalLinks|\.\.\//i.test(name) ||
      buffer.readUInt16LE(offset + 8) & 1 ||
      ![0, 8].includes(method) ||
      local + 30 > centralStart ||
      buffer.readUInt32LE(local) !== 0x04034b50 ||
      buffer.readUInt16LE(local + 8) !== method
    )
      throw Error('xlsx');
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    if (start + compressedSize > centralStart) throw Error('xlsx');
    const compressed = buffer.subarray(start, start + compressedSize);
    // Check real inflated bytes before ExcelJS allocates XML, even with forged ZIP size metadata.
    const actual = method === 8
      ? inflateRawSync(compressed, { maxOutputLength: 20000001 - total }).length
      : compressed.length;
    if (actual !== expandedSize || total + actual > 20000000) throw Error('xlsx');
    total += actual;
    offset += 46 + length + buffer.readUInt16LE(offset + 30) + buffer.readUInt16LE(offset + 32);
  }
}
export async function parseImport(
  buffer: Buffer,
  filename: string,
  mapping: Record<string, string> = {}
): Promise<{ rows: ImportRow[]; columns: string[] }> {
  if (buffer.length > 5000000) throw Error('size');
  const workbook = new ExcelJS.Workbook();
  const csv = filename.toLowerCase().endsWith('.csv');
  if (csv) {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    await workbook.csv.read(Readable.from([text.replace(/^\uFEFF/, '')]));
  } else {
    if (!filename.toLowerCase().endsWith('.xlsx')) throw Error('format');
    checkZip(buffer);
    await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  }
  const result: ImportRow[] = [];
  const columns = new Set<string>();
  for (const sheet of workbook.worksheets) {
    if (!csv && !importTables.some((table) => table.key === sheet.name)) throw Error('sheet');
    if (sheet.rowCount > 2001 || sheet.columnCount > 150) throw Error('size');
    const headers: string[] = [];
    sheet.getRow(1).eachCell((cell, column) => {
      if (typeof cell.value !== 'string') throw Error('header');
      headers[column - 1] = cell.value.trim();
      columns.add(cell.value.trim());
    });
    if (new Set(headers).size !== headers.length) throw Error('header');
    sheet.eachRow((row, index) => {
      if (index === 1 || !row.hasValues) return;
      const values: Record<string, string> = {};
      for (const canonical of importColumns) {
        const source = mapping[canonical] || canonical;
        const col = headers.indexOf(source);
        if (col < 0) continue;
        const cell = row.getCell(col + 1);
        if (cell.value !== null && typeof cell.value === 'object' && !(cell.value instanceof Date))
          throw Error('formula');
        values[canonical] =
          cell.value instanceof Date
            ? cell.value.toISOString().slice(0, 10)
            : String(cell.value ?? '').trim();
      }
      result.push({ table: csv ? values.table || 'universities' : sheet.name, row: index, values });
    });
  }
  if (result.length > 4000) throw Error('size');
  return { rows: result, columns: [...columns] };
}
export function prepareImport(rows: ImportRow[], references: References): ImportItem[] {
  const bases = rows.filter((row) => row.table === 'universities');
  if (bases.length > 200) throw Error('size');
  const seen = new Set<string>();
  const known = new Set(importTables.map((table) => table.key));
  const unknown = rows.find((row) => !known.has(row.table));
  if (unknown)
    return [{ slug: unknown.values.university_slug || '', action: 'error', error: 'table:' + unknown.row }];
  const items = bases.map((base) => {
    const slug =
      base.values.university_slug ||
      suggestSlug(base.values.name_en || base.values.name_vi || base.values['name_zh-cn'] || '');
    const item: ImportItem = { slug, action: 'create' };
    try {
      if (!wikiSlug.test(slug) || seen.has(slug)) throw Error('duplicate');
      seen.add(slug);
      const draft = emptyDraft();
      for (const field of overviewFields) {
        const text = base.values[field.key];
        draft.fields[field.key] =
          field.key === 'city_id'
            ? (references.city.find((row) => row.code === base.values.city_code)?.id ?? null)
            : field.type === 'checks'
              ? text
                ? text.split(';').map((code) => code.trim())
                : []
              : text || null;
      }
      draft.content.university_translations = locales.flatMap((locale) => {
        const name = base.values['name_' + locale] || '';
        const overview = base.values['overview_' + locale] || null;
        const student_life = base.values['student_life_' + locale] || null;
        return name || overview || student_life
          ? [{ id: crypto.randomUUID(), locale, name, overview, student_life }]
          : [];
      });
      const ids = new Map<string, string>();
      for (const row of rows.filter(
        (row) => row.table !== 'universities' && row.values.university_slug === slug
      )) {
        const key = row.table + ':' + row.values.row_key;
        if (!row.values.row_key || ids.has(key)) throw Error('row_key:' + row.row);
        ids.set(key, crypto.randomUUID());
      }
      for (const section of sections) {
        draft.content[section.key] = rows
          .filter((row) => row.table === section.key && row.values.university_slug === slug)
          .map((input) => {
            const row: Row = { id: ids.get(section.key + ':' + input.values.row_key)! };
            for (const field of section.fields) {
              const text = input.values[linkColumns[field.key] ?? field.key] || '';
              let value: FieldValue = text || null;
              if (['localized', 'multiline'].includes(field.type))
                value = Object.fromEntries(
                  locales
                    .filter((locale) => input.values[field.key + '_' + locale])
                    .map((locale) => [locale, input.values[field.key + '_' + locale]])
                );
              else if (field.reference) {
                value =
                  field.reference === 'major'
                    ? (references.major.find((row) => row.code === text)?.id ?? null)
                    : text
                      ? (ids.get(field.reference + ':' + text) ?? null)
                      : null;
                if (text && !value) throw Error(field.key + ':' + input.row);
              } else if (field.type === 'checks')
                value = text ? text.split(';').map((code) => code.trim()) : [];
              else if (field.type === 'boolean') {
                if (text && !['true', 'false', '1', '0'].includes(text)) throw Error(field.key);
                value = text === 'true' || text === '1';
              } else if (field.key === 'position' && !text) value = 0;
              row[field.key] = value;
            }
            return row;
          });
      }
      item.draft = validateDraft(draft);
    } catch (error) {
      item.action = 'error';
      item.error = error instanceof Error ? error.message : 'invalid';
    }
    return item;
  });
  for (const item of items)
    if (items.filter((other) => other.slug === item.slug).length > 1) {
      item.action = 'error';
      item.error = 'duplicate';
    }
  for (const row of rows.filter(
    (row) => row.table !== 'universities' && !seen.has(row.values.university_slug)
  ))
    items.push({ slug: row.values.university_slug, action: 'error', error: 'university_slug:' + row.row });
  return items;
}
