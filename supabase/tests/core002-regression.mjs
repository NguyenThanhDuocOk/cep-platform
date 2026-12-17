import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { prepareAdmin001Deployment } from '../../scripts/prepare-admin001-dashboard-deployment.mjs';
import { testWikiCms } from './wiki-cms-regression.mjs';
import { testWikiV1 } from './wiki-v1-regression.mjs';
import { testWikiSelfReview } from './wiki-self-review.mjs';
import { testWikiImmediatePublish } from './wiki-immediate-publish.mjs';
import { testWikiContentManagement } from './wiki-content-management.mjs';

// Isolated, in-memory PostgreSQL. Never connect to a live project.
const localPglite = process.env.CEP_PGLITE_PATH ?? '.qa/db001/package/dist/index.js';
const { PGlite } = await import(pathToFileURL(resolve(localPglite)).href);
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const base = read('supabase/migrations/20261130063458_university_wiki.sql');
const migration = read('supabase/migrations/20261201090000_shared_profile_rbac.sql');
const preview = read('supabase/proposals/db003_preview.sql');
const seed = read('supabase/seed.sql');
const dashboardMigration = read('supabase/migrations/20261202090000_admin_dashboard_metrics.sql');
const [dashboardPostflight, dashboardRollback] = Array.from(read('ADMIN001_DEPLOY.md').matchAll(/```sql\r?\n([\s\S]*?)\r?\n```/g), match => match[1]);
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const [editor, publisher, student, viewer, admin, fresh, marked, unconfirmed] =
  Array.from({ length: 8 }, (_, i) => uuid(i + 1));

async function run(development) {
  const db = new PGlite();
  const rows = async (q, params = []) => (await db.query(q, params)).rows;
  const scalar = async (q, params = []) => Object.values((await rows(q, params))[0])[0];
  const reject = (q, params = [], code = '42501') => assert.rejects(() => rows(q, params), { code });
  const as = async (role = '', user = '') => {
    await db.exec('reset role');
    await rows("select set_config('request.jwt.claim.sub',$1,false)", [user]);
    if (role) await db.exec('set role ' + role);
  };
  const insertUser = (id, confirmed = true, app = {}, user = {}) => rows(
    'insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values ($1,$2,$3,$4,$5)',
    [id, id + '@example.invalid', confirmed ? new Date().toISOString() : null, JSON.stringify(app), JSON.stringify(user)]
  );
  const permissions = () => scalar('select public.current_permissions()');
  const change = (id, role, grant) => rows('select public.set_user_role($1,$2,$3)', [id, role, grant]);
  const transition = (id, status) => rows('select public.transition_university_revision($1,$2,null)', [id, status]);
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth;
      create table auth.users (
        id uuid primary key, email text, email_confirmed_at timestamptz, banned_until timestamptz,
        created_at timestamptz not null default now(), last_sign_in_at timestamptz,
        raw_app_meta_data jsonb default '{}', raw_user_meta_data jsonb default '{}'
      );
      create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon, authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    `);
    await db.exec(base);
    await db.exec(seed);
    if (development) await db.exec(preview);
    for (const id of [editor, publisher, student, viewer, admin]) await insertUser(id);
    await rows("insert into cep_wiki.staff_roles values ($1,'editor'),($1,'publisher'),($2,'publisher')", [editor, publisher]);
    if (development) await rows('insert into cep_wiki.preview_users values ($1)', [viewer]);
    if (development) {
      await rows("insert into cep_wiki.staff_roles values ($1,'editor')", [viewer]);
      await assert.rejects(() => db.exec(migration), /Preview\/staff overlap/);
      await db.exec('rollback');
      assert.equal(await scalar("select to_regclass('public.profiles') is null"),true);
      assert.equal(await scalar("select to_regnamespace('cep_core') is null"),true);
      await rows('delete from cep_wiki.staff_roles where user_id=$1',[viewer]);
    }
    await db.exec(migration);
    assert.equal(await scalar('select count(*)::int from public.profiles'), development ? 4 : 5);
    await rows('select cep_core.provision_user($1)', [student]);
    assert.equal(await scalar('select count(*)::int from cep_core.user_roles where user_id=$1 and role_code=$2', [student,'student']),1);
    await insertUser(fresh, true, {}, { role: 'super_admin', cep_account_type: 'development_preview' });
    await insertUser(marked, true, { cep_account_type: 'development_preview' });
    await insertUser(unconfirmed, false);
    assert.equal(await scalar('select count(*)::int from profiles where id=$1', [marked]),0);
    assert.equal(await scalar('select count(*)::int from cep_core.user_roles where user_id=$1', [marked]),0);
    assert.equal(await scalar('select count(*)::int from profiles where id=$1', [fresh]),1);
    await reject('select cep_core.bootstrap_super_admin($1)', [marked]);
    await rows('select cep_core.bootstrap_super_admin($1)', [admin]);
    await reject('select cep_core.bootstrap_super_admin($1)', [student]);
    await as('anon');
    await reject('select * from profiles');
    await reject('select public.current_permissions()');
    assert.equal(await scalar('select count(*)::int from universities'),0);
    await as('service_role');
    await reject('select * from cep_core.user_roles');
    await reject("select public.set_user_role($1,'super_admin',true)",[fresh]);
    await as('authenticated', unconfirmed);
    assert.deepEqual(await permissions(),[]);
    assert.equal(await scalar('select count(*)::int from profiles'),0);
    await as();
    await rows("update auth.users set banned_until=now()+interval '1 day' where id=$1",[student]);
    await as('authenticated',student);
    assert.deepEqual(await permissions(),[]);
    assert.equal(await scalar('select count(*)::int from profiles'),0);
    await as();
    await rows('update auth.users set banned_until=null where id=$1',[student]);
    await as('authenticated', fresh);
    assert.equal((await permissions()).includes('core.roles.manage'),false);
    assert.equal(await scalar('select count(*)::int from profiles'),1);
    assert.equal(await scalar('select id from profiles'),fresh);
    assert.equal((await rows("update profiles set display_name='ok',locale='zh-cn' returning locale"))[0].locale,'zh-cn');
    assert.equal((await rows("update profiles set display_name='forbidden' where id=$1 returning id",[student])).length,0);
    await reject('update profiles set id=$1',[student]);
    await reject("update profiles set created_at=now()");
    await reject("update profiles set locale='fr'",[],'23514');
    await reject("insert into profiles(id) values ($1)",[fresh]);
    await reject('delete from profiles');
    await reject('select * from cep_core.user_roles');
    await reject("insert into cep_core.user_roles values ($1,'super_admin')",[fresh]);
    await reject('select cep_core.bootstrap_super_admin($1)',[fresh]);
    await reject("select public.set_user_role($1,'super_admin',true)",[fresh]);
    await reject('select * from cep_core.rbac_audit_logs');
    await as('authenticated',admin);
    await reject("select public.set_user_role($1,'wiki_editor',true)",[admin]);
    await reject("select public.set_user_role($1,'wiki_editor',true)",[marked]);
    await reject("select public.set_user_role($1,'wiki_editor',true)",[unconfirmed]);
    await change(student,'learning_editor',true);
    await change(student,'learning_editor',true);
    await as('authenticated',student);
    assert.equal((await permissions()).includes('learning.edit'),true);
    assert.equal(await scalar("select cep_wiki.has_staff_role('editor')"),false);
    assert.equal(await scalar('select count(*)::int from universities'),0);
    await reject("insert into universities(slug) values ('blocked')");
    await as('authenticated',admin);
    await change(student,'learning_editor',false);
    await as('authenticated',student);
    assert.equal((await permissions()).includes('learning.edit'),false);
    await as();
    assert.equal(await scalar("select count(*)::int from cep_core.rbac_audit_logs where actor_id=$1 and entity='user_roles' and (new_value->>'user_id'=$2 or old_value->>'user_id'=$2)",[admin,student]),2);
    await reject("insert into cep_wiki.staff_roles values ($1,'editor')",[student]);
    if (development) {
      await as('authenticated',viewer);
      assert.deepEqual(await permissions(),[]);
      assert.equal(await scalar('select count(*)::int from profiles'),0);
      assert.equal(await scalar('select count(*)::int from university_revisions'),14);
      await reject("insert into universities(slug) values ('preview-write')");
      await as();
      await reject('insert into cep_wiki.preview_users values ($1)',[student]);
      await rows('insert into cep_wiki.preview_users values ($1)',[marked]);
      await rows('delete from cep_wiki.preview_users where user_id=$1',[viewer]);
      await rows('select cep_core.provision_user($1)',[viewer]);
      assert.equal(await scalar('select count(*)::int from profiles where id=$1',[viewer]),0);
      await as('authenticated',viewer);
      assert.equal(await scalar('select count(*)::int from university_revisions'),0);
      assert.deepEqual(await permissions(),[]);
    }
    await as();
    const city = await scalar('select id from cities limit 1');
    await as('authenticated',editor);
    assert.equal(await scalar("select cep_wiki.has_staff_role('editor')"),true);
    assert.equal(await scalar("select cep_wiki.has_staff_role('publisher')"),true);
    const school = await scalar("insert into universities(slug) values ('rbac-fixture') returning id");
    const revision = await scalar("insert into university_revisions(university_id,city_id,institution_type) values ($1,$2,'public') returning id",[school,city]);
    await rows("insert into university_translations(revision_id,locale,name) values ($1,'vi','Verified fixture')",[revision]);
    await rows("insert into content_sources(revision_id,url,verified_at) values ($1,'https://example.invalid',now())",[revision]);
    await transition(revision,'pending_review');
    await assert.rejects(() => transition(revision,'published'),{code:'42501'});
    await as('authenticated',publisher);
    await transition(revision,'published');
    await as('anon');
    assert.equal(await scalar('select count(*)::int from universities'),1);
    assert.equal(await scalar('select name from university_translations'),'Verified fixture');
    await as('authenticated',editor);
    const next = await scalar("insert into university_revisions(university_id,city_id,institution_type) values ($1,$2,'public') returning id",[school,city]);
    await rows("insert into university_translations(revision_id,locale,name) values ($1,'vi','Next fixture')",[next]);
    await rows("insert into content_sources(revision_id,url,verified_at) values ($1,'https://example.invalid',now())",[next]);
    await transition(next,'pending_review');
    await as('anon');
    assert.equal(await scalar('select name from university_translations'),'Verified fixture');
    await as('authenticated',publisher);
    await transition(next,'published');
    await as('anon');
    assert.equal(await scalar('select name from university_translations'),'Next fixture');
    await as('authenticated',publisher);
    await transition(next,'archived');
    await as('anon');
    assert.equal(await scalar('select count(*)::int from universities'),0);
    await as('authenticated',admin);
    await change(editor,'wiki_editor',false);
    await as('authenticated',editor);
    assert.equal(await scalar("select cep_wiki.has_staff_role('editor')"),false);
    assert.equal(await scalar("select cep_wiki.has_staff_role('publisher')"),true);
    await as();
    await rows('delete from auth.users where id=$1',[editor]);
    assert.equal(await scalar('select count(*)::int from profiles where id=$1',[editor]),0);
    assert.equal(await scalar('select count(*)::int from cep_core.user_roles where user_id=$1',[editor]),0);
    assert.equal(await scalar('select count(*)::int from cep_wiki.staff_roles where user_id=$1',[editor]),0);
    await db.exec(`
      create schema supabase_migrations;
      create table supabase_migrations.schema_migrations (version text primary key, name text, statements text[]);
      insert into supabase_migrations.schema_migrations(version, name) values
        ('20261130063458','university_wiki'), ('20261201090000','shared_profile_rbac');
    `);
    const dashboardDeployment = prepareAdmin001Deployment();
    await assert.rejects(() => db.exec(dashboardDeployment), development
      ? /Unexpected Development migration history/ : /Development Preview prerequisite/);
    await db.exec('rollback');
    assert.equal(await scalar("select to_regprocedure('public.admin_dashboard_metrics(boolean)') is null"),true);
    if (development) {
      await db.exec("insert into supabase_migrations.schema_migrations(version, name) values ('20261130074003','development_preview')");
      await db.exec(dashboardDeployment);
      assert.equal(await scalar("select cardinality(statements) from supabase_migrations.schema_migrations where version='20261202090000'"),3);
      await assert.rejects(() => db.exec(dashboardDeployment), /Unexpected Development migration history/);
      await db.exec('rollback');
    } else await db.exec(dashboardMigration);
    const metrics = (includePlatform = true) => scalar('select public.admin_dashboard_metrics($1)', [includePlatform]);
    await rows("update auth.users set created_at=now()+interval '1 hour' where id=$1",[fresh]);
    await rows("insert into university_revisions(university_id,city_id,institution_type) values ($1,$2,'public')",[school,city]);
    await as('authenticated',admin);
    const dashboard = await metrics();
    assert.deepEqual(dashboard.wiki,{ universities: 1, published: 0, pending_review: 0, draft: 1 });
    assert.deepEqual(dashboard.platform.counts,{ total: development ? 5 : 6, verified: development ? 4 : 5,
      students: development ? 5 : 6, staff: 2 });
    assert.equal(dashboard.platform.registrations[0].name,'ok');
    assert.deepEqual(Object.keys(dashboard.platform.registrations[0]).sort(),['at','name','verified']);
    assert.equal(dashboard.platform.audit[0].entity,'user_roles');
    assert.deepEqual(Object.keys(dashboard.platform.audit[0]).sort(),['action','at','entity']);
    assert.ok(dashboard.platform.registrations.length <= 5 && dashboard.platform.audit.length <= 5);
    assert.equal((await metrics(false)).platform,null);
    await reject('select * from auth.users');
    await reject('select * from cep_core.rbac_audit_logs');
    await as('authenticated',publisher);
    assert.deepEqual(await metrics(),{ platform: null, wiki: dashboard.wiki });
    await as('authenticated',admin);
    await change(student,'learning_editor',true);
    await as('authenticated',student);
    assert.deepEqual(await metrics(),{ platform: null, wiki: null });
    await as('authenticated',admin);
    await change(student,'learning_editor',false);
    for (const id of [student, marked, unconfirmed, ...(development ? [viewer] : [])]) {
      await as('authenticated',id);
      await reject('select public.admin_dashboard_metrics(true)');
    }
    for (const role of ['anon','service_role']) {
      await as(role);
      await reject('select public.admin_dashboard_metrics(true)');
    }
    await as();
    await db.exec(read('supabase/migrations/20261202150000_admin_accounts.sql'));
    await as('authenticated',admin);
    const accounts = await scalar("select public.admin_accounts('', '', '', '', 'newest', 1)");
    assert.equal(accounts.total, development ? 5 : 6);
    const target = accounts.items.find(item => item.id === student);
    assert.equal((await scalar("select public.admin_accounts($1,'','','','code',1)",[target.code])).total,1);
    assert.equal((await scalar("select public.admin_accounts('','','','locked','code',1)")).total,0);
    assert.equal(new Set(accounts.items.map(item=>item.code)).size,accounts.total);
    await reject('select * from cep_core.accounts');
    await reject('select * from cep_core.account_audit');
    await reject("select public.admin_account_finish(1,$1,$1,true)",[admin]);
    await reject("select public.admin_account_request($1,'create',null,'unauthorized audit reservation')",[admin]);
    assert.match(target.code, /^CEP-USR-\d{6,}$/);
    await rows("select public.admin_account_update($1,'Edited','en','profile correction')",[target.code]);
    assert.equal((await scalar('select public.admin_account($1)',[target.code])).display_name,'Edited');
    await rows("select public.admin_account_lock($1,true,'test restriction')",[target.code]);
    await as('authenticated',student);
    assert.deepEqual(await permissions(),[]);
    assert.equal(await scalar('select count(*)::int from profiles'),0);
    await reject("select public.admin_accounts('', '', '', '', 'newest', 1)");
    await as('authenticated',admin);
    await rows("select public.admin_account_lock($1,false,'test restoration')",[target.code]);
    assert.equal((await scalar('select public.admin_account($1)',[target.code])).history.length,3);
    const own = accounts.items.find(item => item.id === admin);
    await reject("select public.admin_account_lock($1,true,'self lock')",[own.code]);
    await change(student, 'super_admin', true);
    assert.equal((await scalar('select public.admin_account($1)',[target.code])).code,target.code);
    await rows("select public.admin_account_lock($1,true,'test second admin')",[target.code]);
    await as('authenticated',student);
    await reject("select public.admin_account_lock($1,true,'last eligible admin')",[own.code]);
    await as('authenticated',admin);
    await rows("select public.admin_account_lock($1,false,'restore second admin')",[target.code]);
    await change(student, 'super_admin', false);
    for (const id of [publisher,student,marked,unconfirmed,...(development?[viewer]:[])]) {
      await as('authenticated',id);
      await reject("select public.admin_accounts('', '', '', '', 'newest', 1)");
      await reject('select public.admin_account($1)',[target.code]);
      await reject("select public.admin_account_lock($1,true,'unauthorized')",[target.code]);
    }
    await as();
    await rows("update auth.users set email='qa-recovery@cep.invalid.example.edu' where id=$1",[student]);
    await as('service_role');
    await reject("select public.admin_account_request($1,'recovery',$2,'untrusted actor')",[student,target.code]);
    await reject("select public.admin_account_request($1,'recovery',$2,'reserved mailbox')",[admin,own.code],'P0001');
    const request = await scalar("select public.admin_account_request($1,'recovery',$2,'test recovery')",[admin,target.code]);
    assert.equal(request.target,student);
    assert.equal(request.locale,'en');
    assert.equal(request.email,'qa-recovery@cep.invalid.example.edu');
    await rows('select public.admin_account_finish($1,$2,$3,true)',[request.event_id,admin,student]);
    await rows('select public.admin_account_finish($1,$2,$3,true)',[request.event_id,admin,student]);
    await reject('select public.admin_account_finish($1,$2,$3,false)',[request.event_id,admin,student],'22023');
    await as('authenticated',admin);
    assert.equal((await scalar('select public.admin_account($1)',[target.code])).history[0].outcome,'success');
    await as('service_role');
    const createRequest = await scalar("select public.admin_account_request($1,'create',null,'manual test')",[admin]);
    await as();
    const manual = uuid(99);
    await insertUser(manual,false);
    await as('service_role');
    await rows('select public.admin_account_finish($1,$2,$3,true)',[createRequest.event_id,admin,manual]);
    await as('authenticated',admin);
    const manualAccount = (await scalar("select public.admin_accounts('','','unverified','','code',1)")).items.find(item=>item.id===manual);
    assert.equal((await scalar('select public.admin_account($1)',[manualAccount.code])).history[0].action,'create');
    await as();
    await reject('update cep_core.accounts set number=number+1 where user_id=$1',[student]);
    await rows('delete from auth.users where id=$1',[student]);
    await insertUser(student);
    await as('authenticated',admin);
    const replacement = (await scalar("select public.admin_accounts('', '', '', '', 'newest', 1)")).items.find(item => item.id === student);
    assert.notEqual(replacement.code,target.code);
    await as();
    for (let i = 0; i < 25; i++) await insertUser(uuid(1000+i),false);
    await as('authenticated',admin);
    const firstPage = await scalar("select public.admin_accounts('','','','','code',1)");
    const secondPage = await scalar("select public.admin_accounts('','','','','code',2)");
    assert.equal(firstPage.items.length,20);
    assert.equal(firstPage.total,secondPage.total);
    assert.equal(new Set([...firstPage.items,...secondPage.items].map(item=>item.code)).size,firstPage.total);
    await as('anon');
    await reject("select public.admin_accounts('','','','','code',1)");
    await as();
    await db.exec(read('supabase/migrations/20261203100000_admin_roles_audit.sql'));
    const roleRpc = 'select public.set_user_role($1,$2,$3,$4,$5)';
    const setRole = (id, role, grant, reason = 'QA role review', confirm = true) => scalar(roleRpc, [id, role, grant, reason, confirm]);
    const catalog = (role = 'student', page = 1) => scalar('select public.admin_role_catalog($1,$2)', [role, page]);
    const audit = (...filters) => scalar('select public.admin_audit_history($1,$2,$3,$4,$5,$6)', filters);
    for (const [role,id] of [['anon',''], ['service_role',''], ['authenticated',student], ['authenticated',publisher],
      ['authenticated',marked], ...(development ? [['authenticated',viewer]] : [])]) {
      await as(role,id);
      await reject("select public.admin_role_catalog('student',1)");
      await reject("select public.admin_audit_history('','','','','',1)");
      await reject(roleRpc,[fresh,'super_admin',true,'reject',true]);
      await reject('select * from cep_core.rbac_audit_logs');
    }
    await as('authenticated',admin);
    await reject('select public.set_user_role($1,$2,$3)',[student,'wiki_editor',true],'42883');
    await reject(roleRpc,[student,'wiki_editor',true,'no confirmation',false],'22023');
    await reject(roleRpc,[student,'wiki_editor',true,'  ',true],'22023');
    await reject(roleRpc,[student,'unknown',true,'unknown role',true],'22023');
    await reject(roleRpc,[admin,'wiki_editor',true,'self escalation',true]);
    await reject(roleRpc,[admin,'super_admin',false,'self lockout',true]);
    await reject(roleRpc,[student,'student',false,'base role',true]);
    for (const id of [marked, ...(development ? [viewer] : [])]) {
      await reject(roleRpc,[id,'wiki_editor',true,'Preview grant',true]);
    }
    await reject(roleRpc,[manual,'wiki_editor',true,'unverified grant',true]);
    const studentCatalog = await catalog();
    assert.equal(studentCatalog.users.length,20);
    assert.ok((await catalog('student',2)).users.every(row => !studentCatalog.users.some(first => first.code === row.code)));
    assert.ok(studentCatalog.roles.find(role => role.code === 'wiki_editor').permissions.includes('wiki.edit'));

    await as('authenticated',student);
    assert.equal((await permissions()).includes('wiki.edit'),false);
    await as('authenticated',admin);
    assert.equal(await setRole(student,'wiki_editor',true),true);
    assert.equal(await setRole(student,'wiki_editor',true),false);
    assert.equal(await setRole(student,'wiki_publisher',true),true);
    assert.equal(await setRole(student,'tracker_staff',true),true);
    assert.equal((await catalog('wiki_editor')).users[0].code,replacement.code);
    assert.deepEqual((await scalar('select public.admin_account($1)',[replacement.code])).roles,
      ['student','tracker_staff','wiki_editor','wiki_publisher']);
    await as('authenticated',student);
    const granted = await permissions();
    assert.ok(['wiki.edit','wiki.publish','tracker.manage_assigned'].every(permission => granted.includes(permission)));
    assert.equal(granted.includes('cms.edit'),false);
    const draft = await scalar("insert into university_revisions(university_id,city_id,institution_type) values ($1,$2,'public') returning id",[school,city]);
    await rows("insert into university_translations(revision_id,locale,name) values ($1,'vi','ADMIN-003 fixture')",[draft]);
    await rows("insert into content_sources(revision_id,url,verified_at) values ($1,'https://example.invalid',now())",[draft]);
    await transition(draft,'pending_review');
    await assert.rejects(() => transition(draft,'published'),{code:'42501'});

    await as('authenticated',admin);
    assert.equal(await setRole(student,'wiki_editor',false,'QA revoke review'),true);
    await as('authenticated',student);
    const revoked = await permissions();
    assert.equal(revoked.includes('wiki.edit'),false);
    assert.equal(revoked.includes('wiki.publish'),true);
    await as('authenticated',admin);
    await rows("select public.admin_account_lock($1,true,'QA account lock')",[replacement.code]);
    await reject(roleRpc,[student,'cms_editor',true,'locked grant',true]);
    assert.equal(await setRole(student,'tracker_staff',false),true);
    const grantLogs = await audit('qa role review','rbac','grant','wiki_editor','success',1);
    assert.equal(grantLogs.total,1);
    assert.equal(grantLogs.items[0].actor_code,own.code);
    assert.equal(grantLogs.items[0].target_code,replacement.code);
    assert.equal(grantLogs.items[0].reason,'QA role review');
    assert.equal((await audit(replacement.code,'rbac','revoke','wiki_editor','success',1)).total,1);
    assert.equal((await audit(replacement.code,'account','lock','','success',1)).total,1);
    assert.equal((await audit('','account','create','','success',1)).total,1);
    const allAudit = await audit('','','','','',1);
    assert.equal(allAudit.items.length,20);
    assert.ok((await audit('','','','','',2)).items.every(row => !allAudit.items.some(first => first.id === row.id && first.source === row.source)));
    assert.doesNotMatch(JSON.stringify(allAudit), /old_value|new_value|database_role|example\.invalid|00000000-0000/);

    await as();
    await insertUser(editor);
    await as('authenticated', admin);
    await setRole(editor, 'wiki_editor', true);
    await setRole(editor, 'wiki_publisher', true);
    await testWikiCms({ db, read, as, rows, scalar, reject, editor, publisher, student, viewer, development });
    await testWikiV1({ db, read, as, rows, scalar, reject, editor, publisher, student });
    await testWikiSelfReview({ db, read, as, rows, scalar, reject, editor, student });
    await testWikiImmediatePublish({ db, read, as, rows, scalar, reject, editor, student, publisher });
    await testWikiContentManagement({ db, read, as, rows, scalar, reject, editor, student, publisher });

    await as();
    const roleCount = await scalar('select count(*)::int from cep_core.user_roles');
    const auditCount = await scalar('select count(*)::int from cep_core.rbac_audit_logs');
    await db.exec(read('supabase/rollback/admin003.sql'));
    assert.equal(await scalar("select to_regprocedure('public.set_user_role(uuid,text,boolean,text,boolean)') is null and to_regprocedure('public.set_user_role(uuid,text,boolean)') is null"),true);
    assert.equal(await scalar('select count(*)::int from cep_core.user_roles'),roleCount);
    assert.equal(await scalar('select count(*)::int from cep_core.rbac_audit_logs'),auditCount);
    console.log(`${development ? 'Development' : 'Production'} ADMIN-003 roles, session permissions, Wiki, audit and disable PASS`);

    const codesBefore = await scalar('select count(*)::int from cep_core.accounts');
    await db.exec(read('supabase/rollback/admin002.sql'));
    assert.equal(await scalar('select count(*)::int from cep_core.accounts'),codesBefore);
    assert.equal(await scalar("select to_regprocedure('public.admin_accounts(text,text,text,text,text,integer)') is null"),true);

    console.log('ADMIN-002 isolated accounts and rollback PASS');
    if (development) {
      await as();
      await db.exec(dashboardPostflight);
      const usersBeforeRollback = await scalar('select count(*)::int from auth.users');
      const eventsBeforeRollback = await scalar('select count(*)::int from cep_core.rbac_audit_logs');
      await db.exec(dashboardRollback);
      assert.equal(await scalar("select to_regprocedure('public.admin_dashboard_metrics(boolean)') is null"),true);
      assert.equal(await scalar('select count(*)::int from supabase_migrations.schema_migrations'),3);
      assert.equal(await scalar('select count(*)::int from auth.users'),usersBeforeRollback);
      assert.equal(await scalar('select count(*)::int from cep_core.rbac_audit_logs'),eventsBeforeRollback);
      console.log('Development dashboard deployment, postflight and rollback PASS');
    }
    console.log((development ? 'Development' : 'Production') + ' isolated dashboard metrics PASS');
    console.log((development ? 'Development' : 'Production') + ' isolated RBAC regression PASS');
  } finally {
    await db.close();
  }
}
await run(true);
await run(false);
