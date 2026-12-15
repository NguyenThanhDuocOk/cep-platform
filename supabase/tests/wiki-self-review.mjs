import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function testWikiSelfReview({ db, read, as, rows, scalar, reject, editor, student }) {
  await as('authenticated', editor);
  const capabilitiesBefore = await scalar('select public.wiki_v1_capabilities()');
  assert.equal(capabilitiesBefore.media, true);
  await as();
  const schemaSnapshot = () => scalar(`select jsonb_build_object(
    'functions', (select jsonb_agg(jsonb_build_array(n.nspname,p.proname,p.proowner,p.proacl) order by n.nspname,p.proname,p.oid)
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','cep_wiki')),
    'policies', (select jsonb_agg(to_jsonb(p) order by schemaname,tablename,policyname) from pg_policies p),
    'auth', (select jsonb_agg(to_jsonb(u) order by id) from auth.users u),
    'roles', (select jsonb_agg(to_jsonb(r) order by user_id,role_code) from cep_core.user_roles r),
    'schools', (select jsonb_agg(to_jsonb(u) order by id) from public.universities u),
    'revisions', (select jsonb_agg(to_jsonb(r) order by id) from public.university_revisions r),
    'history', (select jsonb_agg(to_jsonb(r) order by id) from public.content_reviews r))`);
  const before = await schemaSnapshot();
  const migration = read('supabase/migrations/20261215100000_wiki_self_review.sql');
  await db.exec(migration);
  assert.deepEqual(await schemaSnapshot(), before, 'migration preserves data, RLS and function ACLs');
  await as('authenticated', editor);
  assert.deepEqual(await scalar('select public.wiki_v1_capabilities()'), { ...capabilitiesBefore, selfReview: true });
  const base = await scalar("select public.wiki_get_revision('wiki-cms-test',null)");
  const slug = 'qa-self-review';
  const content = Object.fromEntries(Object.keys(base.content).map(key => [key, []]));
  content.university_translations = [{ id: randomUUID(), locale: 'vi', name: 'QA tự duyệt' }];
  content.content_sources = [{ id: randomUUID(), title: { vi: 'QA source' }, url: 'https://example.invalid/qa', verified_at: '2026-12-15' }];
  const fields = { city_id: base.revision.city_id, institution_type: 'public', classification_codes: [] };
  const save = 'select public.wiki_save_draft($1,$2,$3,$4,$5)';
  const created = await scalar(save, [slug, null, null, fields, content]);
  const get = () => scalar('select public.wiki_get_revision($1,null)', [slug]);
  const review = 'select public.wiki_review_revision($1,$2,$3,$4)';
  let record = await get();
  assert.equal(record.contributor, true);
  await rows(review, [created.id, record.revision.updated_at, 'submit', 'QA self review']);
  record = await get();
  await reject(review, [created.id, record.revision.updated_at, 'publish', null], '55000');
  await reject(review, [created.id, created.updated_at, 'approve', null], '40001');
  await reject("select cep_wiki.transition_university_revision($1,'published',null)", [created.id]);
  // Removing Publisher must immediately prevent self approval; Editor is not elevated.
  await as();
  await rows("delete from cep_core.user_roles where user_id=$1 and role_code='wiki_publisher'", [editor]);
  await as('authenticated', editor);
  await reject(review, [created.id, record.revision.updated_at, 'approve', null]);
  await as('authenticated', student);
  await reject(review, [created.id, record.revision.updated_at, 'approve', null]);
  await as('anon');
  await reject(review, [created.id, record.revision.updated_at, 'approve', null]);
  assert.equal(await scalar('select count(*)::int from public.universities where slug=$1', [slug]), 0);
  await as();
  await rows("insert into cep_core.user_roles(user_id,role_code) values ($1,'wiki_publisher')", [editor]);
  // Rollback restores the old rule without deleting the draft or audit trail.
  await db.exec(read('supabase/rollback/wiki_self_review.sql'));
  await as('authenticated', editor);
  assert.deepEqual(await scalar('select public.wiki_v1_capabilities()'), capabilitiesBefore);
  await reject(review, [created.id, record.revision.updated_at, 'approve', null]);
  await as();
  await db.exec(migration);
  await as('authenticated', editor);
  await rows(review, [created.id, record.revision.updated_at, 'approve', 'Approved by contributor']);
  record = await get();
  await rows(review, [created.id, record.revision.updated_at, 'publish', 'Published by contributor']);
  record = await get();
  assert.equal(record.revision.status, 'published');
  assert.ok(record.history.some(event => event.action === 'approved' && event.actor_id === editor));
  assert.ok(record.history.some(event => event.to_status === 'published' && event.actor_id === editor));
  await as('anon');
  assert.equal(await scalar('select published_revision_id from public.universities where slug=$1', [slug]), created.id);
  await as();
  assert.equal(await scalar("select count(*)::int from public.university_revisions where development_sample and status='published'"), 0);
  console.log('PASS Wiki self-review: contributor approval/publication, permissions, conflict, approval gate, public visibility, unchanged data/RLS/ACLs and rollback');
}
