import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { prepareWiki001Deployment } from '../../scripts/prepare-wiki001-deployment.mjs';
import { withoutTransaction } from '../../scripts/prepare-admin002-deployment.mjs';

export async function testWikiCms({
  db,
  read,
  as,
  rows,
  scalar,
  reject,
  editor,
  publisher,
  student,
  viewer,
  development,
}) {
  await as();
  const deployment = prepareWiki001Deployment();
  await assert.rejects(() => db.exec(deployment), /Unexpected pre-WIKI-001 Development baseline/);
  await db.exec('rollback');
  if (development) {
    const baseline = `
      insert into supabase_migrations.schema_migrations(version,name) values
        ('20261202150000','admin_accounts'), ('20261203100000','admin_roles_audit');
    `;
    // The older regression stages migrations directly. Complete only this transaction's
    // fixture ledger, then roll back deployment checks before testing application behavior.
    await db.exec(
      'begin;' + baseline + read('supabase/deployment/wiki001-baseline.sql') + withoutTransaction(deployment)
    );
    assert.equal(
      await scalar(
        "select count(*)::int from supabase_migrations.schema_migrations where version='20261207100000'"
      ),
      1
    );
    // The postflight is itself read-only and rolls back the deployment fixture.
    await db.exec(read('supabase/deployment/wiki001-postflight.sql'));
    await db.exec('rollback');
    assert.equal(await scalar("select to_regprocedure('public.wiki_get_revision(text,uuid)') is null"), true);
    await db.exec(`begin; ${baseline}
      create function pg_temp.fail_wiki_ledger() returns trigger language plpgsql as $$
      begin raise exception 'QA ledger failure'; end; $$;
      create trigger qa_wiki_ledger before insert on supabase_migrations.schema_migrations
        for each row execute function pg_temp.fail_wiki_ledger();
    `);
    await assert.rejects(() => db.exec(withoutTransaction(deployment)), /QA ledger failure/);
    await db.exec('rollback');
    assert.equal(await scalar("select to_regprocedure('public.wiki_get_revision(text,uuid)') is null"), true);
    assert.equal(
      await scalar(
        "select to_regprocedure('public.transition_university_revision(uuid,public.university_revision_status,text)') is not null"
      ),
      true
    );
    console.log('WIKI-001 deployment baseline, grants, ledger and atomic rollback PASS');
  }
  await db.exec(read('supabase/migrations/20261207100000_wiki_cms.sql'));
  const get = (slug = 'wiki-cms-test', revision = null) =>
    scalar('select public.wiki_get_revision($1,$2)', [slug, revision]);
  const list = (...args) => scalar('select public.wiki_list_universities($1,$2,$3,$4)', args);
  const save = 'select public.wiki_save_draft($1,$2,$3,$4,$5)';
  const review = 'select public.wiki_review_revision($1,$2,$3,$4)';
  const copy = 'select public.wiki_copy_draft($1,$2)';
  const ref = (...args) => scalar('select public.wiki_add_reference($1,$2,$3,$4)', args);
  const name = (vi, en) => ({ vi, en });
  const scope = async (user = '') => as(user ? 'authenticated' : 'anon', user);
  const slug = 'wiki-cms-test';
  const actorList = ['', student, ...(development ? [viewer] : [])];

  for (const actor of actorList) {
    await scope(actor);
    await reject('select public.wiki_list_universities(null,null,null,1)');
    await reject('select public.wiki_get_revision($1,null)', [slug]);
    await reject(save, [slug, null, null, {}, {}]);
  }
  await scope(publisher);
  await reject("select public.wiki_add_reference('city','forbidden','{}',null)");
  await reject(save, [slug, null, null, {}, {}]);

  await scope(editor);
  const province = await ref('province', 'wiki-test-province', name('Tỉnh QA', 'QA Province'), null);
  const city = await ref('city', 'wiki-test-city', name('Thành phố QA', 'QA City'), province);
  const major = await ref('major', 'wiki-test-major', name('Ngành QA', 'QA Major'), null);
  const fields = {
    city_id: city,
    institution_type: 'public',
    classification_codes: ['double'],
    official_website: 'https://example.invalid',
    founded_year: 1940,
    display_order: 2,
    featured_rank: 1,
  };
  const sourceId = randomUUID();
  const cycleId = randomUUID();
  const programId = randomUUID();
  const translated = name('Dữ liệu QA', 'QA content');
  const content = {
    university_translations: [
      {
        id: randomUUID(),
        locale: 'vi',
        name: 'Trường kiểm thử CMS',
        overview: 'Bản nháp',
        student_life: 'Sinh viên',
      },
      {
        id: randomUUID(),
        locale: 'en',
        name: 'CMS Test University',
        overview: 'Draft',
        student_life: 'Student life',
      },
      { id: randomUUID(), locale: 'zh-cn', name: '测试大学' },
    ],
    content_sources: [
      {
        id: sourceId,
        url: 'https://example.invalid/source',
        verified_at: '2026-12-07',
        applicable_year: 2026,
      },
    ],
    programs: [
      {
        id: programId,
        major_id: major,
        name: translated,
        degree_code: 'bachelor',
        instruction_codes: ['chinese'],
        duration_months: 48,
        source_id: sourceId,
      },
    ],
    admission_cycles: [
      {
        id: cycleId,
        program_id: programId,
        admission_year: 2026,
        label: translated,
        opens_on: '2026-03-01',
        closes_on: '2026-06-01',
        source_id: sourceId,
      },
    ],
    admission_requirements: [
      { id: randomUUID(), cycle_id: cycleId, requirement: translated, source_id: sourceId },
    ],
    scholarships: [
      {
        id: randomUUID(),
        cycle_id: cycleId,
        type_code: 'university',
        name: translated,
        details: translated,
        source_id: sourceId,
      },
    ],
    cost_items: [
      {
        id: randomUUID(),
        category: 'tuition',
        cycle_id: cycleId,
        label: translated,
        amount: 20000,
        currency: 'CNY',
        period: 'year',
        source_id: sourceId,
      },
    ],
    housing_options: [{ id: randomUUID(), name: translated, details: translated, source_id: sourceId }],
    required_documents: [
      { id: randomUUID(), name: translated, details: translated, cycle_id: cycleId, source_id: sourceId },
    ],
    university_media: [
      {
        id: randomUUID(),
        kind: 'cover',
        asset_url: 'https://example.invalid/campus.webp',
        is_illustrative: false,
        position: 0,
        alt_text: translated,
        source_id: sourceId,
      },
    ],
  };
  const invalid = structuredClone(content);
  invalid.admission_requirements[0].cycle_id = randomUUID();
  await reject(save, ['wiki-failed-create', null, null, fields, invalid], '23503');
  assert.equal(
    await scalar("select count(*)::int from public.universities where slug = 'wiki-failed-create'"),
    0
  );
  const created = await scalar(save, [slug, null, null, fields, content]);
  const draft = created.id;
  let detail = await get();
  assert.equal(detail.revision.id, draft);
  assert.equal(detail.revision.updated_at, created.updated_at);
  assert.equal(detail.published, null);
  assert.equal(detail.versions[0].status, 'draft');
  assert.equal(detail.contributor, true);
  assert.deepEqual(Object.keys(detail.content).sort(), Object.keys(content).sort());
  assert.ok(Object.values(detail.content).every((value) => value.length > 0));
  assert.equal((await list('测试', 'draft', city, 9)).page, 1);
  assert.equal((await list('CMS Test', 'draft', city, 1)).items[0].slug, slug);
  assert.equal((await list('CMS Test', 'published', city, 1)).total, 0);
  assert.equal((await list('CMS Test', 'draft', province, 1)).total, 0);
  await reject(save, [slug, draft, detail.revision.updated_at, fields, invalid], '23503');
  assert.deepEqual(await get(), detail);
  assert.ok(detail.history.some((event) => event.action === 'inserted' && event.entity_table === 'programs'));
  await reject(save, [slug, draft, '2000-01-01', fields, content], '40001');

  await scope();
  assert.equal(await scalar('select count(*)::int from public.universities where slug = $1', [slug]), 0);
  assert.equal(await scalar('select count(*)::int from public.cities where id = $1', [city]), 0);
  await scope(editor);
  const unverified = {
    ...content,
    content_sources: content.content_sources.map((source) => ({ ...source, verified_at: null })),
  };
  await scalar(save, [slug, draft, detail.revision.updated_at, fields, unverified]);
  detail = await get();
  await reject(review, [draft, detail.revision.updated_at, 'submit', ''], '23514');
  content.university_translations[0].overview = 'Đã lưu thay đổi';
  await scalar(save, [slug, draft, detail.revision.updated_at, fields, content]);
  detail = await get();
  await rows(review, [draft, detail.revision.updated_at, 'submit', 'Ready for review']);
  detail = await get();
  await reject(review, [draft, detail.revision.updated_at, 'approve', '']);
  await reject(review, [draft, detail.revision.updated_at, 'reject', '']);
  await reject(save, [slug, draft, detail.revision.updated_at, fields, content]);
  await scope(publisher);
  await reject("select public.transition_university_revision($1,'published',null)", [draft], '55000');
  await rows(review, [draft, detail.revision.updated_at, 'approve', 'Sources checked']);
  detail = await get();
  assert.equal(detail.history[0].note, 'Sources checked');
  assert.equal(detail.versions[0].approved, true);
  assert.equal((await list('', 'approved', city, 1)).total, 1);
  await scope();
  assert.equal(await scalar('select count(*)::int from public.universities where slug = $1', [slug]), 0);
  await scope(publisher);
  await rows(review, [draft, detail.revision.updated_at, 'publish', 'Published']);
  await scope();
  assert.equal(
    await scalar('select published_revision_id from public.universities where slug = $1', [slug]),
    draft
  );
  for (const table of Object.keys(content)) {
    assert.ok(await scalar('select count(*)::int from public.' + table + ' where revision_id = $1', [draft]));
  }

  await scope(editor);
  const second = await scalar(copy, [slug, draft]);
  detail = await get();
  assert.equal(detail.revision.id, second);
  assert.equal(detail.versions.length, 2);
  assert.equal(detail.published, draft);
  assert.notEqual(detail.content.content_sources[0].id, sourceId);
  assert.equal(detail.content.programs[0].source_id, detail.content.content_sources[0].id);
  assert.equal(detail.content.admission_cycles[0].program_id, detail.content.programs[0].id);
  assert.equal(detail.content.admission_requirements[0].cycle_id, detail.content.admission_cycles[0].id);
  await reject(copy, [slug, draft], '40001');
  await rows(review, [second, detail.revision.updated_at, 'submit', '']);
  detail = await get();
  await scope(publisher);
  await rows(review, [second, detail.revision.updated_at, 'reject', 'Please revise']);
  await scope(editor);
  const third = await scalar(copy, [slug, second]);
  detail = await get();
  await rows(review, [third, detail.revision.updated_at, 'submit', '']);
  await scope(publisher);
  detail = await get();
  await rows(review, [third, detail.revision.updated_at, 'approve', '']);
  detail = await get();
  await rows(review, [third, detail.revision.updated_at, 'publish', '']);
  assert.equal((await get(slug, draft)).revision.status, 'archived');
  assert.equal((await get(slug, second)).revision.status, 'rejected');
  await scope();
  assert.equal(
    await scalar('select published_revision_id from public.universities where slug = $1', [slug]),
    third
  );
  assert.equal(await scalar('select count(*)::int from public.programs where revision_id = $1', [draft]), 0);

  await scope(editor);
  const sample = (
    await rows('select id, university_id from public.university_revisions where development_sample limit 1')
  )[0];
  const sampleSlug = await scalar('select slug from public.universities where id = $1', [
    sample.university_id,
  ]);
  assert.equal(await get(sampleSlug), null);
  await reject(copy, [sampleSlug, sample.id]);
  await reject(review, [sample.id, null, 'submit', '']);
  assert.equal(
    await scalar(
      "select count(*)::int from public.university_revisions where development_sample and status = 'published'"
    ),
    0
  );
  await as();
  console.log(
    `${development ? 'Development' : 'Production'} WIKI-001 save, relationships, RLS, approval, rejection, publication and history PASS`
  );
}
