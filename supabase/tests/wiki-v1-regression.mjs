import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { testWikiV1Operations } from './wiki-v1-operations.mjs';
export async function testWikiV1({ db, read, as, rows, scalar, reject, editor, publisher, student }) {
  await as();
  await db.exec(read('supabase/migrations/20261212100000_wiki_v1_editor.sql'));
  await as('authenticated', student);
  await reject("select public.wiki_translation_request(repeat('a',64),1,null)");
  await as('authenticated', editor);
  const get = () => scalar("select public.wiki_get_revision('wiki-cms-test',null)");
  let previous = await get();
  const draft = await scalar("select public.wiki_copy_draft('wiki-cms-test',$1)", [previous.revision.id]);
  let record = await get();
  const source = record.content.content_sources[0].id;
  const rank = {
    id: randomUUID(),
    publisher_name: 'QA ranking publisher',
    ranking_year: 2026,
    rank_value: '101–150',
    scope: { vi: 'Toàn cầu' },
    verified_at: '2026-12-12',
    source_id: source,
  };
  const state = {
    ['programs.' + record.content.programs[0].id + '.name.en']: {
      source: 'vi',
      target: 'en',
      sourceHash: 'a',
      targetHash: 'b',
      reviewed: false,
    },
  };
  record.content.university_rankings = [rank];
  record.revision.translation_state = JSON.stringify(state);
  const save = 'select public.wiki_save_draft($1,$2,$3,$4,$5)';
  await scalar(save, ['wiki-cms-test', draft, record.revision.updated_at, record.revision, record.content]);
  record = await get();
  assert.deepEqual(record.revision.translation_state, state);
  assert.equal(record.content.university_rankings[0].rank_value, '101–150');
  const legacy = structuredClone(record.content);
  delete legacy.university_rankings;
  const fields = { ...record.revision };
  delete fields.translation_state;
  await scalar(save, ['wiki-cms-test', draft, record.revision.updated_at, fields, legacy]);
  record = await get();
  assert.equal(record.content.university_rankings.length, 1);
  assert.deepEqual(record.revision.translation_state, state);
  await as('anon');
  assert.equal(await scalar('select count(*)::int from public.university_rankings'), 0);
  await as('authenticated', editor);
  const hash = 'a'.repeat(64);
  assert.equal((await scalar('select public.wiki_translation_request($1,10,null)', [hash])).reserved, true);
  await reject('select public.wiki_translation_request($1,10,null)', [hash], '55000');
  await scalar('select public.wiki_translation_request($1,10,$2)', [hash, { segments: [] }]);
  assert.deepEqual((await scalar('select public.wiki_translation_request($1,10,null)', [hash])).cached, {
    segments: [],
  });
  for (let i = 0; i < 9; i++)
    await scalar('select public.wiki_translation_request($1,10,null)', [String(i).repeat(64)]);
  await reject('select public.wiki_translation_request($1,10,null)', ['b'.repeat(64)], '54000');
  const review = 'select public.wiki_review_revision($1,$2,$3,null)';
  await rows(review, [draft, record.revision.updated_at, 'submit']);
  await as('authenticated', publisher);
  record = await get();
  await rows(review, [draft, record.revision.updated_at, 'approve']);
  record = await get();
  await rows(review, [draft, record.revision.updated_at, 'publish']);
  await as('anon');
  assert.equal(await scalar('select count(*)::int from public.university_rankings'), 1);
  await as('authenticated', editor);
  const copied = await scalar("select public.wiki_copy_draft('wiki-cms-test',$1)", [draft]);
  record = await get();
  assert.equal(record.revision.id, copied);
  assert.equal(
    Object.keys(record.revision.translation_state)[0],
    'programs.' + record.content.programs[0].id + '.name.en'
  );
  assert.equal(record.content.university_rankings.length, 1);
  await as();
  console.log('WIKI V1 rankings, legacy saves, translation metadata copy, cache and rate limits PASS');
  await testWikiV1Operations({ db, read, as, rows, scalar, reject, editor, publisher, student });
}
