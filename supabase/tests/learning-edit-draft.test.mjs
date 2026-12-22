import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const modulePath = process.env.CEP_PGLITE_PATH ?? '.qa/db001/package/dist/index.js';
const { PGlite } = await import(pathToFileURL(resolve(modulePath)).href);

test('Learning draft ownership, publication, progress, private submissions and grading', async () => {
  const db = new PGlite();
  const author = '00000000-0000-4000-8000-000000000001';
  const colleague = '00000000-0000-4000-8000-000000000002';
  const actor = (id, permission) => db.query(
    "select set_config('test.uid',$1,false), set_config('test.permission',$2,false)", [id, permission]
  );
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create schema cep_core; create schema storage;
      create table auth.users(id uuid primary key);
      insert into auth.users values ('${author}'), ('${colleague}');
      grant usage on schema auth,cep_core to authenticated;
      create function auth.uid() returns uuid language sql as
        $$select current_setting('test.uid')::uuid$$;
      create function cep_core.has_permission(p text) returns boolean language sql as
        $$select p = current_setting('test.permission')$$;
      create table storage.buckets(id text, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects(bucket_id text, name text);
    `);
    for (const name of ['20261205090000_learning_lessons', '20261205100000_learning_edit_draft', '20261206090000_learning_activity', '20261206110000_learning_draft_lifecycle']) {
      await db.exec(readFileSync(new URL('../migrations/' + name + '.sql', import.meta.url), 'utf8'));
    }
    await actor(author, 'learning.edit');
    const { rows: [lesson] } = await db.query(`
      insert into public.learning_lessons(track,language,chapter,title,objective,source,body)
      values ('hsk','vi','1','Original','Goal','CEP','Body') returning id
    `);
    const save = async (version, title) => (await db.query(
      "select public.learning_edit_draft($1,$2,'1',$3,'Goal','CEP','Body') as saved",
      [lesson.id, version, title]
    )).rows[0].saved;
    await db.exec('set role authenticated');
    assert.equal(await save(1, 'Edited'), true);
    assert.equal(await save(1, 'Stale tab'), false);
    await actor(colleague, 'learning.edit');
    assert.equal(await save(2, 'Other editor'), false);
    await actor(author, 'learning.publish');
    assert.equal(await save(2, 'Permission revoked'), false);
    await actor(author, 'learning.edit');
    await assert.rejects(save(2, ''), { code: '23514' });
    await db.query("select public.learning_transition($1,'submit')", [lesson.id]);
    assert.equal(await save(2, 'Already submitted'), false);
    await db.exec('reset role; set role anon');
    await assert.rejects(save(2, 'Guest'), { code: '42501' });
    await db.exec('reset role');
    assert.deepEqual((await db.query('select title,status,draft_version from public.learning_lessons')).rows,
      [{ title: 'Edited', status: 'review', draft_version: 2 }]);
    await actor(author, 'learning.edit');
    const { rows: [discarded] } = await db.query(`
      insert into public.learning_lessons(track,language,chapter,title,objective,source,body)
      values ('hsk','vi','2','Discard me','Goal','CEP','Body') returning id
    `);
    assert.equal((await db.query('select public.learning_archive_draft($1)', [discarded.id])).rows[0].learning_archive_draft, true);
    assert.equal((await db.query('select status from public.learning_lessons where id=$1', [discarded.id])).rows[0].status, 'archived');
    await actor(colleague, 'learning.edit');
    assert.equal((await db.query('select public.learning_archive_draft($1)', [discarded.id])).rows[0].learning_archive_draft, false);
    await db.exec('set role authenticated');
    const record = (key, action, attempt = 0, answer = 'Response') =>
      db.query("select public.learning_record('hsk',$1,$2,$3,$4)", [key, action, answer, attempt]);
    const queue = async () => (await db.query('select * from public.learning_queue()')).rows;
    const history = async () => (await db.query('select id,score,feedback from public.learning_attempts')).rows;
    await actor(author, 'learning.study');
    await assert.rejects(record(lesson.id, 'start'));
    await record('sample', 'complete');
    await assert.rejects(record('sample', 'submit', 0, '  '));
    await record('sample', 'submit');
    await assert.rejects(record('sample', 'submit'));
    await assert.rejects(record('sample', 'submit', 1));
    const [first] = await history();
    const grade = points => db.query("select public.learning_grade($1,$2,'Good')", [first.id, points]);
    assert.deepEqual((await db.query('select completed from public.learning_progress')).rows, [{completed:true}]);
    await actor(author, 'learning.publish');
    await assert.rejects(grade(90));
    assert.deepEqual(await queue(), []);
    await actor(colleague, 'learning.study');
    assert.deepEqual(await history(), []);
    await assert.rejects(grade(50));
    await actor(colleague, 'learning.publish');
    assert.equal((await queue())[0].id, first.id);
    await assert.rejects(grade(101));
    await grade(0);
    await assert.rejects(grade(80));
    assert.deepEqual(await queue(), []);
    await db.query("select public.learning_transition($1,'publish')", [lesson.id]);
    await actor(author, 'learning.study');
    await record(lesson.id, 'start');
    assert.deepEqual(await history(), [{id:first.id, score:0, feedback:'Good'}]);
    await assert.rejects(record('sample', 'submit', 0));
    await record('sample', 'submit', 1);
    assert.equal((await history()).length, 2);
    await assert.rejects(db.query('update public.learning_attempts set score=100'), {code:'42501'});
    await db.exec('reset role; set role anon');
    await assert.rejects(record('sample', 'start'), {code:'42501'});
  } finally {
    await db.close();
  }
});
