import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { loadWikiModule } from './wiki-test-loader.mjs';
const { emptyDraft } = loadWikiModule('src/features/admin/wiki-model.ts');
const { contentGroups, groupFingerprint, changedGroupFields } = loadWikiModule(
  'src/features/admin/wiki-content-view.ts'
);
const { tuitionSummary } = loadWikiModule('src/features/universities/tuition.ts');

test('Review comparison ignores copied UUIDs and detects meaningful localized changes', () => {
  const before = emptyDraft(),
    source = randomUUID(),
    major = randomUUID();
  const references = {
    city: [],
    province: [],
    major: [{ id: major, code: 'qa', names: { vi: 'Kỹ thuật' } }],
  };
  before.content.content_sources = [{ id: source, url: 'https://example.invalid/qa' }];
  before.content.programs = [
    {
      id: randomUUID(),
      name: { en: 'QA program', vi: 'Chương trình QA' },
      major_id: major,
      source_id: source,
      degree_code: 'bachelor',
      instruction_codes: ['english'],
    },
  ];
  const after = structuredClone(before),
    newSource = randomUUID();
  after.content.content_sources[0].id = newSource;
  after.content.programs[0].id = randomUUID();
  after.content.programs[0].source_id = newSource;
  const fingerprint = (draft) =>
    Object.fromEntries(
      contentGroups(draft, references, 'vi').map((group) => [group.key, groupFingerprint(group)])
    );
  assert.deepEqual(fingerprint(before), fingerprint(after));
  after.content.programs[0].name.en = 'Updated QA program';
  const previous = fingerprint(before),
    next = fingerprint(after);
  assert.deepEqual(
    Object.keys(next).filter((key) => next[key] !== previous[key]),
    ['programs']
  );
  assert.ok(!next.programs.includes(newSource));
});

test('Tuition summary retains currency and period boundaries, including zero fees', () => {
  assert.equal(tuitionSummary({}, 'vi'), null);
  const school = {
    tuition: [
      { amount: 0, currency: 'CNY', period: 'year' },
      { amount: 20000, currency: 'CNY', period: 'year' },
    ],
  };
  const range = tuitionSummary(school, 'en');
  assert.ok(range.text.includes('0'));
  assert.equal(range.period, 'year');
  school.tuition.push({ amount: 500, currency: 'USD', period: 'month' });
  assert.deepEqual(tuitionSummary(school, 'en'), { text: '', rates: 3 });
});

test('Review differences show changed fields only and pair duplicate titles without false changes', () => {
  const row = (value) => ({
    title: 'QA',
    fields: [
      { key: 'name', value: 'QA' },
      { key: 'overview', value },
    ],
  });
  const before = { key: 'overview', rows: [row('unchanged'), row('old')] };
  const after = { key: 'overview', rows: [row('new'), row('unchanged')] };
  const [previous, current] = changedGroupFields(before, after);
  assert.equal(previous.rows.length, 1);
  assert.equal(current.rows.length, 1);
  assert.deepEqual(previous.rows[0].fields, [{ key: 'overview', value: 'old' }]);
  assert.deepEqual(current.rows[0].fields, [{ key: 'overview', value: 'new' }]);
  assert.deepEqual(changedGroupFields(before, { key: 'overview', rows: [] })[1].rows, []);
});
