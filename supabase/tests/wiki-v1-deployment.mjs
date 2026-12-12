import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { prepareWikiV1Deployment } from '../../scripts/prepare-wiki-v1-deployment.mjs';
const { PGlite } = await import(
  pathToFileURL(resolve(process.env.CEP_PGLITE_PATH ?? '.qa/db001/package/dist/index.js'))
);
const db = new PGlite();
const read = (path) => readFileSync(path, 'utf8');
const scalar = async (sql) => Object.values((await db.query(sql)).rows[0])[0];
try {
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,
      banned_until timestamptz,created_at timestamptz default now(),last_sign_in_at timestamptz,
      raw_app_meta_data jsonb default '{}',raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to anon,authenticated;
    alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
    alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
    create schema storage;create table storage.buckets(id text primary key,name text,public boolean,
      file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon,authenticated,service_role;
    grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;
    create schema supabase_migrations;
    create table supabase_migrations.schema_migrations(version text primary key,name text,statements text[]);
  `);
  for (const file of readdirSync('supabase/migrations')
    .sort()
    .filter((file) => file.slice(0, 14) < '20261212100000')) {
    await db.exec(read('supabase/migrations/' + file));
    const [, version, name] = file.match(/^(\d+)_(.*)\.sql$/);
    await db.query('insert into supabase_migrations.schema_migrations(version,name) values($1,$2)', [
      version,
      name,
    ]);
  }
  await db.exec(read('supabase/proposals/db003_preview.sql'));
  await db.exec(
    "insert into supabase_migrations.schema_migrations(version,name) values('20261130074003','development_preview')"
  );
  const sql = prepareWikiV1Deployment();
  await db.exec(
    "update supabase_migrations.schema_migrations set name='wrong' where version='20261207100000'"
  );
  await assert.rejects(() => db.exec(sql), /Unexpected pre-Wiki-V1/);
  await db.exec('rollback');
  assert.equal(await scalar("select to_regclass('public.university_rankings') is null"), true);
  await db.exec(
    "update supabase_migrations.schema_migrations set name='wiki_cms' where version='20261207100000'"
  );
  await db.exec(`create function public.qa_ledger_failure() returns trigger language plpgsql as $$begin
      if new.version='20261212120000' then raise exception 'Injected ledger failure';end if;return new;end;$$;
    create trigger qa_ledger_failure before insert on supabase_migrations.schema_migrations
      for each row execute function public.qa_ledger_failure();`);
  await assert.rejects(() => db.exec(sql), /Injected ledger failure/);
  await db.exec('rollback');
  assert.equal(await scalar("select to_regclass('public.university_rankings') is null"), true);
  assert.equal(await scalar('select count(*)::int from supabase_migrations.schema_migrations'), 7);
  await db.exec(
    'drop trigger qa_ledger_failure on supabase_migrations.schema_migrations;drop function public.qa_ledger_failure()'
  );
  await db.exec(sql);
  assert.equal(await scalar('select count(*)::int from supabase_migrations.schema_migrations'), 11);
  await db.exec('begin read only;' + read('supabase/deployment/wikiv1-postflight.sql') + 'commit;');
  await assert.rejects(() => db.exec(sql), /Unexpected pre-Wiki-V1/);
  await db.exec('rollback');
  await db.exec(read('supabase/rollback/wiki-v1.sql'));
  assert.equal(
    await scalar(
      "select has_function_privilege('authenticated','public.wiki_import_drafts(text,jsonb,boolean)','execute')"
    ),
    false
  );
  assert.equal(
    await scalar("select has_function_privilege('anon','public.wiki_media_asset(uuid)','execute')"),
    true
  );
  assert.equal(await scalar('select count(*)::int from supabase_migrations.schema_migrations'), 11);
  console.log(
    'PASS Wiki V1 deployment: wrong baseline/repeat blocked, atomic ledger failure rollback, 11 ledger entries, grants/RLS/postflight, non-destructive feature disable'
  );
} finally {
  await db.close();
}
