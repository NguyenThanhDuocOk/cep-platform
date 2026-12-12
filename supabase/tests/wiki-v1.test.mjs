import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import ExcelJS from 'exceljs';
import sharp from 'sharp';
import { loadWikiModule } from './wiki-test-loader.mjs';
const model = loadWikiModule('src/features/admin/wiki-model.ts');
const translation = loadWikiModule('src/features/admin/wiki-translations-model.ts');
const importer = loadWikiModule('src/features/admin/wiki-import-model.ts');
const image = loadWikiModule('src/features/admin/wiki-image.ts');
const reference = {
  city: [{ id: randomUUID(), code: 'qa-city', names: { en: 'QA' } }],
  province: [],
  major: [{ id: randomUUID(), code: 'qa-major', names: { en: 'QA' } }],
};

test('Translation JSON preserves official names/numbers/URLs and detects source changes', async () => {
  const draft = model.emptyDraft();
  draft.content.university_translations = [
    {
      id: randomUUID(),
      locale: 'vi',
      name: 'Trường QA',
      overview: 'HSK 5, 20000 CNY. https://example.invalid',
      student_life: null,
    },
  ];
  const segments = translation.translationSegments(draft, 'vi', 'en', 'overview');
  const file = {
    format: 'cep-wiki-translations-v1',
    source: 'vi',
    target: 'en',
    segments: segments.map((item) => ({
      ...item,
      translated:
        item.field === 'name' ? 'Changed official name' : 'HSK 5, 20000 CNY. https://example.invalid',
    })),
  };
  const applied = await translation.applyTranslationFile(draft, file, false, false);
  assert.equal(applied.content.university_translations.find((row) => row.locale === 'en').name, 'Trường QA');
  assert.equal((await translation.staleTranslations(applied)).unreviewed, 2);
  applied.content.university_translations[0].overview = 'HSK 6, 20000 CNY. https://example.invalid';
  assert.equal((await translation.staleTranslations(applied)).stale, 1);
  applied.content.university_translations[0].overview = '';
  assert.equal((await translation.staleTranslations(applied)).stale, 1);
  await assert.rejects(() => translation.applyTranslationFile(applied, file, true, false), /stale/);
  file.segments[1].translated = 'HSK 5, 10000 CNY. https://example.invalid';
  await assert.rejects(() => translation.applyTranslationFile(draft, file, false, false), /protectedValues/);
});

test('Excel/CSV templates roundtrip and related rows validate against actual references', async () => {
  const template = await importer.importTemplate('xlsx');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(template);
  const base = workbook.getWorksheet('universities');
  base.addRow(['qa-test', 'qa-city', 'public', '', 'https://example.invalid', '', '', '', 'Trường QA']);
  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  const parsed = await importer.parseImport(buffer, 'test.xlsx');
  const forged = Buffer.from(buffer);
  const central = forged.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  forged.writeUInt32LE(1, central + 24);
  await assert.rejects(() => importer.parseImport(forged, 'forged-size.xlsx'), /xlsx/);
  const items = importer.prepareImport(parsed.rows, reference);
  assert.equal(items[0].action, 'create');
  assert.equal(items[0].draft.fields.city_id, reference.city[0].id);
  assert.equal(
    importer
      .prepareImport([...parsed.rows, ...parsed.rows], reference)
      .every((item) => item.action === 'error'),
    true
  );
  const csv = Buffer.from(
    'university_slug,city_code,institution_type,name_vi,overview_vi\r\nqa-test,qa-city,public,"QA, university","Line one\nLine two"\r\n'
  );
  const csvRows = await importer.parseImport(csv, 'test.csv');
  assert.equal(csvRows.rows[0].values.overview_vi, 'Line one\nLine two');
  const invalid = structuredClone(csvRows.rows);
  invalid[0].values.city_code = 'missing';
  assert.equal(importer.prepareImport(invalid, reference)[0].action, 'error');
  await assert.rejects(() => importer.parseImport(Buffer.from('not a zip'), 'bad.xlsx'));
  base.getCell('A3').value = { formula: 'HYPERLINK("https://example.invalid")' };
  await assert.rejects(
    async () => importer.parseImport(Buffer.from(await workbook.xlsx.writeBuffer()), 'formula.xlsx'),
    /formula/
  );
});

test('Actual image validation rejects fake content/SVG and optimizes safe pixels', async () => {
  await assert.rejects(() =>
    image.optimizeWikiImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))
  );
  await assert.rejects(() => image.optimizeWikiImage(Buffer.from('pretend png')));
  const png = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#eeeeee' } })
    .png()
    .toBuffer();
  const result = await image.optimizeWikiImage(png);
  assert.equal(result.info.format, 'webp');
  assert.equal(result.info.width, 1920);
  assert.ok(result.data.length < png.length);
});
