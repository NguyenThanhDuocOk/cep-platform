import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
export async function testWikiV1Operations({
  db,
  read,
  as,
  rows,
  scalar,
  reject,
  editor,
  publisher,
  student,
}) {
  await as();
  await db.exec(`create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon,authenticated,service_role;
    grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;
    create policy fixture_permissive on storage.objects for all to authenticated using(true) with check(true);
  `);
  for (const file of [
    '20261212110000_wiki_bulk_import.sql',
    '20261212120000_wiki_media.sql',
    '20261212130000_wiki_member_research.sql',
  ])
    await db.exec(read('supabase/migrations/' + file));
  await as('authenticated', editor);
  const get = () => scalar("select public.wiki_get_revision('wiki-cms-test',null)");
  let record = await get();
  const register = 'select public.wiki_register_media($1,640,480,$2,$3,$4)';
  const asset = await scalar(register, [
    record.revision.id,
    'licensed',
    'QA author',
    'https://example.invalid/rights',
  ]);
  assert.equal(await scalar('select public.wiki_media_asset($1)', [asset.id]), null);
  await reject("insert into storage.objects(bucket_id,name) values('wiki-media',$1)", [asset.path]);
  await as('service_role');
  await rows("insert into storage.objects(bucket_id,name) values('wiki-media',$1)", [asset.path]);
  await as('authenticated', publisher);
  await reject('select public.wiki_finish_media($1)', [asset.id]);
  await as('authenticated', editor);
  await rows('select public.wiki_finish_media($1)', [asset.id]);
  assert.equal((await scalar('select public.wiki_media_asset($1)', [asset.id])).path, asset.path);
  await as('anon');
  assert.equal(await scalar('select public.wiki_media_asset($1)', [asset.id]), null);
  assert.equal(await scalar('select count(*)::int from storage.objects'), 0);
  await as('authenticated', editor);
  record = await get();
  record.content.university_media = [
    {
      id: randomUUID(),
      kind: 'cover',
      position: 0,
      asset_id: asset.id,
      asset_url: '/api/wiki/media/' + asset.id + '/',
      attribution: 'QA author',
      usage_rights: 'licensed',
      is_illustrative: false,
    },
  ];
  await scalar('select public.wiki_save_draft($1,$2,$3,$4,$5)', [
    'wiki-cms-test',
    record.revision.id,
    record.revision.updated_at,
    record.revision,
    record.content,
  ]);
  record = await get();
  const review = 'select public.wiki_review_revision($1,$2,$3,null)';
  await rows(review, [record.revision.id, record.revision.updated_at, 'submit']);
  await as('authenticated', publisher);
  record = await get();
  await rows(review, [record.revision.id, record.revision.updated_at, 'approve']);
  record = await get();
  await rows(review, [record.revision.id, record.revision.updated_at, 'publish']);
  await as('anon');
  assert.equal((await scalar('select public.wiki_media_asset($1)', [asset.id])).path, asset.path);
  assert.equal(await scalar('select count(*)::int from storage.objects'), 1);
  await as('authenticated', editor);
  await rows("delete from storage.objects where bucket_id='wiki-media'");
  assert.equal(await scalar('select count(*)::int from storage.objects'), 1);
  const live = await get();
  const copied = await scalar("select public.wiki_copy_draft('wiki-cms-test',$1)", [live.revision.id]);
  record = await get();
  record.content.university_media = [];
  await scalar('select public.wiki_save_draft($1,$2,$3,$4,$5)', [
    'wiki-cms-test',
    copied,
    record.revision.updated_at,
    record.revision,
    record.content,
  ]);
  await as('anon');
  assert.equal((await scalar('select public.wiki_media_asset($1)', [asset.id])).path, asset.path);

  await as('authenticated', student);
  await reject('select public.wiki_import_drafts($1,$2,false)', ['a'.repeat(64), []]);
  await as('authenticated', editor);
  record = await get();
  const importedContent = structuredClone(record.content);
  const importedIds = new Map(
    Object.values(importedContent).flatMap((items) => items.map((row) => [row.id, randomUUID()]))
  );
  for (const items of Object.values(importedContent))
    for (const row of items) {
      row.id = importedIds.get(row.id);
      for (const key of ['source_id', 'program_id', 'cycle_id'])
        if (row[key]) row[key] = importedIds.get(row[key]);
    }
  const importedFields = { ...record.revision };
  delete importedFields.translation_state;
  const importRecord = {
    slug: 'wiki-import-test',
    action: 'create',
    fields: importedFields,
    content: importedContent,
  };
  const batch = 'f'.repeat(64);
  let result = await scalar('select public.wiki_import_drafts($1,$2,false)', [batch, [importRecord]]);
  assert.equal(result[0].status, 'create', JSON.stringify(result));
  result = await scalar('select public.wiki_import_drafts($1,$2,false)', [batch, [importRecord]]);
  assert.equal(result[0].status, 'skip');
  assert.equal(
    await scalar("select count(*)::int from public.universities where slug='wiki-import-test'"),
    1
  );
  const invalid = {
    ...importRecord,
    slug: 'wiki-invalid-import',
    content: { ...record.content, programs: [{ id: randomUUID(), major_id: randomUUID() }] },
  };
  result = await scalar('select public.wiki_import_drafts($1,$2,false)', ['e'.repeat(64), [invalid]]);
  assert.equal(result[0].status, 'error');
  assert.equal(
    await scalar("select count(*)::int from public.universities where slug='wiki-invalid-import'"),
    0
  );
  const draft = await scalar("select public.wiki_get_revision('wiki-import-test',null)");
  const update = { ...importRecord, action: 'update', target: draft.revision.id, expected: '2000-01-01' };
  result = await scalar('select public.wiki_import_drafts($1,$2,true)', ['d'.repeat(64), [update]]);
  assert.equal(result[0].code, '40001');
  await as('anon');
  assert.equal(
    await scalar("select count(*)::int from public.universities where slug='wiki-import-test'"),
    0
  );

  await as('authenticated', editor);
  const saved = await scalar("select public.wiki_save_university('wiki-cms-test','save')");
  assert.equal(saved.saved.length, 1);
  await scalar("select public.wiki_save_university('wiki-cms-test','save')");
  assert.equal((await scalar('select public.wiki_saved_universities()')).saved.length, 1);
  await scalar("select public.wiki_save_university('wiki-cms-test','visit')");
  assert.equal((await scalar('select public.wiki_saved_universities()')).recent.length, 1);
  await as('authenticated', publisher);
  assert.equal((await scalar('select public.wiki_saved_universities()')).saved.length, 0);
  assert.equal(await scalar('select count(*)::int from public.saved_universities'), 0);
  await as('authenticated', student);
  // Earlier account regression deliberately locked this account.
  await reject('select public.wiki_saved_universities()');
  await as('anon');
  await reject('select public.wiki_saved_universities()');
  await as();
  console.log(
    'WIKI V1 import idempotency/rollback, Storage draft/public boundaries, published asset preservation and member isolation PASS'
  );
}
