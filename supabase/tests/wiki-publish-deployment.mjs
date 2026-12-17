import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { prepareWikiPublishDeployment } from '../../scripts/prepare-wiki-publish-deployment.mjs';
import { prepareWikiContentDeployment } from '../../scripts/prepare-wiki-content-deployment.mjs';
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
    .filter((file) => file.slice(0, 14) < '20261215100000')) {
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
  await db.exec("insert into auth.users(id,email,email_confirmed_at) values('00000000-0000-4000-8000-00000000f099','qa@example.invalid',now())");
  const sql = prepareWikiPublishDeployment();
  await db.exec("update supabase_migrations.schema_migrations set name='wrong' where version='20261212130000'");
  await assert.rejects(() => db.exec(sql), /Unexpected Wiki V1 migration ledger/);
  await db.exec('rollback');
  await db.exec("update supabase_migrations.schema_migrations set name='wiki_member_research' where version='20261212130000'");
  await db.exec(`create function public.qa_ledger_failure() returns trigger language plpgsql as $$begin
    if new.version='20261215110000' then raise exception 'Injected ledger failure';end if;return new;end;$$;
    create trigger qa_ledger_failure before insert on supabase_migrations.schema_migrations for each row execute function public.qa_ledger_failure();`);
  await assert.rejects(() => db.exec(sql), /Injected ledger failure/);
  await db.exec('rollback');
  assert.equal(await scalar('select count(*)::int from supabase_migrations.schema_migrations'),11);
  assert.equal(await scalar("select to_regprocedure('public.wiki_publish_draft(text,uuid,timestamptz,jsonb,jsonb)') is null"),true);
  assert.equal(await scalar("select prosrc not like '%selfReview%' from pg_proc where oid='public.wiki_v1_capabilities()'::regprocedure"),true);
  await db.exec('drop trigger qa_ledger_failure on supabase_migrations.schema_migrations;drop function public.qa_ledger_failure()');
  const marker='do $$ declare t record; d text; begin\n for t in select * from cep_publish_data_snapshot';
  assert.ok(sql.includes(marker));
  for (const [injection,expected] of [
    ["update auth.users set last_sign_in_at=clock_timestamp();", /Application\/Auth\/Storage data changed/],
    ["grant execute on function public.wiki_review_revision(uuid,timestamptz,text,text) to anon;", /Existing permissions\/RLS changed/],
    ["alter table public.profiles disable row level security;", /Existing permissions\/RLS changed/],
  ]) {
    await assert.rejects(() => db.exec(sql.replace(marker,() => injection+'\n'+marker)),expected);
    await db.exec('rollback');
    assert.equal(await scalar('select count(*)::int from supabase_migrations.schema_migrations'),11);
  }
  await db.exec(sql);
  assert.equal(await scalar('select count(*)::int from supabase_migrations.schema_migrations'),13);
  await db.exec('begin read only;'+read('supabase/deployment/wikipublish-postflight.sql')+'commit;');
  await assert.rejects(() => db.exec(sql), /Unexpected Wiki V1 migration ledger/);
  await db.exec('rollback');
  assert.equal(await scalar('select count(*)::int from auth.users'),1);
  const contentSql = prepareWikiContentDeployment();
  await db.exec(`create function public.qa_content_ledger_failure() returns trigger language plpgsql as $$begin
    if new.version='20261217100000' then raise exception 'Injected content ledger failure';end if;return new;end;$$;
    create trigger qa_content_ledger_failure before insert on supabase_migrations.schema_migrations
      for each row execute function public.qa_content_ledger_failure();`);
  await assert.rejects(() => db.exec(contentSql), /Injected content ledger failure/);
  await db.exec('rollback');
  assert.equal(await scalar("select to_regprocedure('public.wiki_manage_university(text,uuid,timestamptz,text)') is null"),true);
  await db.exec('drop trigger qa_content_ledger_failure on supabase_migrations.schema_migrations;drop function public.qa_content_ledger_failure()');
  await db.exec(contentSql);
  await db.exec('begin read only;'+read('supabase/deployment/wikicontent-postflight.sql')+'commit;');
  await assert.rejects(() => db.exec(contentSql), /Unexpected Wiki V1 migration ledger/);
  await db.exec('rollback');
  console.log('PASS Wiki content package: atomic rollback on ledger failure, successful ledger of 14, data and ACL/RLS invariants, postflight, rerun blocked');
  await db.exec(read('supabase/rollback/wiki_immediate_publish.sql'));
  await db.exec(read('supabase/rollback/wiki_self_review.sql'));
  assert.equal(await scalar("select to_regprocedure('public.wiki_publish_draft(text,uuid,timestamptz,jsonb,jsonb)') is null"),true);
  assert.equal(await scalar('select count(*)::int from supabase_migrations.schema_migrations'),14);
  console.log('PASS Wiki Publish deployment: baseline compatibility, ledger rollback, Auth/data/grant/RLS drift rollback, postflight and non-destructive disable');
} finally { await db.close(); }
