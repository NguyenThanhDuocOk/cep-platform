import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync, readdirSync, existsSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { seedWikiUx } from './wiki-ux-fixture.mjs';
import { testWikiContentManagementBrowser } from './wiki-content-management-browser.mjs';

const { PGlite } = await import(
  pathToFileURL(resolve(process.env.CEP_PGLITE_PATH ?? '.qa/db001/package/dist/index.js'))
);
const { chromium } = await import(
  pathToFileURL(resolve(process.env.CEP_PLAYWRIGHT_PATH ?? '.qa/playwright/package/index.mjs'))
);

const db = new PGlite();
const provider = 'http://127.0.0.1:46055';
const origin = 'http://127.0.0.1:46054';
const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: provider,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_qa',
  CEP_AUTH_SITE_URL: origin,
  CEP_WIKI_DEV_PREVIEW: '0',
  CEP_SUPABASE_ADMIN_SECRET: 'sb_secret_qa',
};
const stamp = new Date().toISOString();
const sessions = new Map();
const actors = ['editor', 'publisher', 'student', 'admin'].map((role) => ({
  id: randomUUID(),
  role: 'authenticated',
  aud: 'authenticated',
  email: role + '@example.invalid',
  email_confirmed_at: stamp,
  app_metadata: {},
  user_metadata: {},
}));
const managed = process.argv.includes('--content-management');
const params = {
  current_permissions: [],
  admin_dashboard_metrics: ['include_platform'],
  wiki_list_universities: ['search', 'state', 'city', 'requested_page'],
  wiki_get_revision: ['school_slug', 'revision'],
  wiki_save_draft: ['school_slug', 'target', 'expected_updated_at', 'fields', 'content'],
  wiki_publish_draft: ['school_slug', 'target', 'expected_updated_at', 'fields', 'content'],
  wiki_manage_university: ['school_slug','target','expected_updated_at','operation'],
  wiki_list_content: ['search','state','city','requested_page'],
  wiki_content_visibility: ['school_slug'],
  wiki_register_managed_media: ['target','width','height','usage_rights','attribution','source_url'],
  wiki_attach_media: ['target','expected_updated_at','asset','kind','replace_row','source'],
  wiki_claim_media_cleanup: ['failed_asset'],
  wiki_complete_media_cleanup: ['asset'],
  wiki_manage_major: ['major','expected_names','new_names'],
  wiki_add_reference: ['kind', 'reference_code', 'reference_names', 'parent'],
  wiki_review_revision: ['target', 'expected_updated_at', 'operation', 'note'],
  wiki_copy_draft: ['school_slug', 'source_revision'],
  wiki_v1_capabilities: [],
  wiki_saved_universities: [],
  wiki_save_university: ['school_slug', 'operation'],
  wiki_import_drafts: ['batch_hash', 'records', 'allow_updates'],
  wiki_translation_request: ['request_hash', 'characters', 'completed'],
  wiki_register_media: ['target', 'width', 'height', 'usage_rights', 'attribution', 'source_url'],
  wiki_finish_media: ['asset'],
  wiki_media_asset: ['asset'],
};
const tables = new Set([
  'profiles',
  'universities',
  'university_revisions',
  'university_translations',
  'cities',
  'provinces',
  'majors',
  'programs',
  'admission_cycles',
  'admission_requirements',
  'scholarships',
  'cost_items',
  'housing_options',
  'required_documents',
  'university_media',
  'content_sources',
  'university_rankings',
]);
const storageFiles = new Map();
const providerServer = createServer(async (req, res) => {
  const url = new URL(req.url, provider);
  const send = (status, data) =>
    res
      .writeHead(status, { 'Content-Type': 'application/json', 'X-Supabase-Api-Version': '2024-01-01' })
      .end(JSON.stringify(data));
  const actor = sessions.get(req.headers.authorization?.slice(7));
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (url.pathname.startsWith('/storage/v1/object/')) {
    const path = url.pathname.replace('/storage/v1/object/', '').replace(/^authenticated\//, '');
    if (!path.startsWith('wiki-media/')) return send(404, {});
    const objectPath = path.slice('wiki-media/'.length);
    if (req.method === 'POST') {
      if (req.headers.apikey !== 'sb_secret_qa') return send(403, {});
      await db.query("insert into storage.objects(bucket_id,name) values('wiki-media',$1)", [objectPath]);
      storageFiles.set(objectPath, Buffer.concat(chunks));
      return send(200, { Key: path, Id: randomUUID() });
    }
    if (req.method === 'DELETE' && req.headers.apikey === 'sb_secret_qa') {
      const { prefixes } = JSON.parse(Buffer.concat(chunks).toString());
      for (const name of prefixes) {
        await db.query("delete from storage.objects where bucket_id='wiki-media' and name=$1",[name]);
        storageFiles.delete(name);
      }
      return send(200,[]);
    }
    const allowed = await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor?.id ?? '']);
      await tx.exec(req.headers.apikey === 'sb_secret_qa' ? 'set local role service_role' : actor ? 'set local role authenticated' : 'set local role anon');
      return (await tx.query('select cep_wiki.can_read_media_path($1) as allowed', [objectPath])).rows[0]
        .allowed;
    });
    if (!allowed || !storageFiles.has(objectPath)) return send(404, {});
    return res.writeHead(200, { 'Content-Type': 'image/webp' }).end(storageFiles.get(objectPath));
  }
  const args = chunks.length
    ? JSON.parse(Buffer.concat(chunks).toString())
    : Object.fromEntries(url.searchParams);
  if (url.pathname === '/auth/v1/token') {
    const user = actors.find((entry) => entry.email === args.email);
    if (!user) return send(400, { code: 'invalid_credentials' });
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const token = [
      encode({ alg: 'HS256' }),
      encode({ exp, sub: user.id, nonce: randomUUID() }),
      'dGVzdA',
    ].join('.');
    sessions.set(token, user);
    return send(200, {
      access_token: token,
      refresh_token: randomUUID(),
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: exp,
      user,
    });
  }
  if (url.pathname === '/auth/v1/user')
    return actor ? send(200, actor) : send(401, { code: 'session_not_found' });
  if (url.pathname === '/auth/v1/logout') return send(200, {});
  const resource = url.pathname.split('/').at(-1);
  try {
    const data = await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor?.id ?? '']);
      await tx.exec(req.headers.apikey === 'sb_secret_qa' ? 'set local role service_role' : actor ? 'set local role authenticated' : 'set local role anon');
      if (Object.hasOwn(params, resource)) {
        const names = params[resource];
        const input = names.map((name) =>
          name === 'include_platform' ? String(args[name]) === 'true' : (args[name] ?? null)
        );
        return (
          await tx.query(
            'select public.' +
              resource +
              '(' +
              names.map((_, index) => '$' + (index + 1)).join(',') +
              ') as result',
            input
          )
        ).rows[0].result;
      }
      assert.ok(tables.has(resource), 'Unknown fixture resource ' + resource);
      const columns = args.select.split(',');
      assert.ok(columns.every((column) => column === '*' || /^[a-z_]+$/.test(column)));
      const where = [];
      const input = [];
      for (const [name, value] of Object.entries(args)) {
        if (['select', 'order', 'limit', 'offset'].includes(name)) continue;
        assert.match(name, /^[a-z_]+$/);
        if (value.startsWith('eq.')) where.push(name + '=$' + input.push(value.slice(3)));
        else if (value.startsWith('in.(')) {
          const choices = value
            .slice(4, -1)
            .split(',')
            .map((text) => '$' + input.push(text.replace(/^"|"$/g, '')));
          where.push(name + ' in (' + choices.join(',') + ')');
        } else throw Error('Unsupported test filter ' + value);
      }
      const sql =
        'select ' +
        columns.join(',') +
        ' from public.' +
        resource +
        (where.length ? ' where ' + where.join(' and ') : '');
      const items = (await tx.query(sql, input)).rows;
      return req.headers.accept?.includes('vnd.pgrst.object') ? (items[0] ?? null) : items;
    });
    send(200, data);
  } catch (error) {
    if (!error.code) console.error(error);
    if (resource === 'wiki_publish_draft') console.error('Direct publication fixture RPC:', error.code, error.message);
    send(error.code === '42501' ? 403 : 400, { code: error.code, message: error.message });
  }
});

let proc, browser;
const useDev = process.argv.includes('--dev');
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, banned_until timestamptz,
      created_at timestamptz not null default now(), last_sign_in_at timestamptz,
      raw_app_meta_data jsonb default '{}', raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon,authenticated,service_role;
    grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;
  `);
  for (const file of readdirSync('supabase/migrations').sort())
    if (managed || file < '20261217100000') await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'));
  for (const actor of actors)
    await db.query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,$3)', [
      actor.id,
      actor.email,
      stamp,
    ]);
  await db.query(
    "insert into cep_core.user_roles(user_id,role_code) values ($1,'wiki_editor'),($1,'wiki_publisher'),($2,'wiki_publisher')",
    actors.slice(0, 2).map((a) => a.id)
  );
  if (managed) await db.query("delete from cep_core.user_roles where user_id=$1 and role_code='wiki_publisher'",[actors[0].id]);
  await db.query("insert into cep_core.user_roles(user_id,role_code) values($1,'super_admin')", [
    actors[3].id,
  ]);
  const {
    rows: [city],
  } = await db.query(
    'with p as (insert into public.provinces(code,names) values (\'qa-province\',\'{"en":"QA Province"}\') returning id) insert into public.cities(code,names,province_id) select \'qa-city\',\'{"en":"QA City"}\',id from p returning id'
  );
  providerServer.listen(46055, '127.0.0.1');
  await once(providerServer, 'listening');
  proc = spawn(
    process.execPath,
    [
      '--require',
      resolve('supabase/tests/wiki-cms-fetch.cjs'),
      'node_modules/next/dist/bin/next',
      ...(useDev ? ['dev', '--webpack'] : ['start']),
      '--hostname',
      '127.0.0.1',
      '--port',
      '46054',
    ],
    { env, windowsHide: true, stdio: 'inherit' }
  );
  for (let attempt = 0; ; attempt++) {
    try {
      if ((await fetch(origin + '/api/auth/session/', { signal: AbortSignal.timeout(3000) })).status === 401)
        break;
    } catch {}
    assert.ok(attempt < 65 && proc.exitCode === null, 'Preview failed to start');
    await new Promise((resolve) => setTimeout(resolve, 800));
  }
  if (process.argv.includes('--ux-server')) {
    const stop = resolve('.qa/wiki-ux-stop');
    if (existsSync(stop)) unlinkSync(stop);
    await seedWikiUx(db, actors, city);
    console.log(
      'UX FIXTURE READY: http://127.0.0.1:46054 · 18 synthetic QA universities · editor/publisher/student@example.invalid · Local QA password'
    );
    await new Promise((resolve) => {
      const timer = setInterval(() => {
        if (existsSync(stop)) {
          clearInterval(timer);
          resolve();
        }
      }, 250);
      process.once('SIGINT', () => {
        clearInterval(timer);
        resolve();
      });
    });
  } else {
    browser = await chromium.launch({
      executablePath: process.env.CEP_CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      headless: true,
    });
    const errors = [];
    const newPage = async (viewport) => {
      const page = await browser.newPage({ viewport });
      page.setDefaultTimeout(60000);
      page.on('pageerror', (error) => errors.push(error.message));
      return page;
    };
    const editor = await newPage({ width: 1280, height: 900 });
    const publisher = await newPage({ width: 1280, height: 900 });
    const guest = await newPage({ width: 320, height: 750 });
    const wiki = '/en/admin/wiki/';
    const detail = wiki + 'local-acceptance-university/';
    const publicURL = '/en/schools/local-acceptance-university/';
    const navigate = (page, path) => page.goto(origin + path);
    const visible = (page, name) => page.getByText(name, { exact: true }).first().waitFor();
    const hydrated = (page) =>
      page.waitForFunction(() =>
        Object.keys(document.querySelector('.auth-form') ?? {}).some((key) => key.startsWith('__reactProps$'))
      );
    const login = async (page, user, next) => {
      await navigate(page, '/en/login/?next=' + encodeURIComponent(next));
      await hydrated(page);
      await page.locator('#auth-email').fill(user.email);
      await page.locator('#auth-password').fill('Local QA password');
      await page.locator('.auth-form button').click();
      await page.waitForURL(origin + next);
    };
    const button = (page, name) => page.getByRole('button', { name, exact: true });
    const selectLanguage = async (page, language) => page.locator('#wiki-language-' + language).click();
    const section = async (page, name) =>
      page.locator('.wiki-section-nav button').filter({ hasText: name }).first().click();
    if (managed) {
      await testWikiContentManagementBrowser({ editor, guest, publisher, navigate, login, actors, origin, city });
      assert.deepEqual(errors, []);
    } else {
    assert.equal((await guest.request.get(origin + detail, { maxRedirects: 0 })).status(), 307);
    await login(editor, actors[0], wiki);
    console.log('Browser: editor signed in and opened Wiki');
    await editor.getByRole('link', { name: 'New university' }).click();
    await editor.getByLabel('Public URL slug').fill('local-acceptance-university');
    await editor.getByLabel('Featured rank', { exact: true }).fill('1');
    await editor.getByLabel('City', { exact: false }).filter({ visible: true }).first().selectOption(city.id);
    await selectLanguage(editor, 'vi');
    const vi = editor.locator('fieldset[lang=vi]');
    await vi.getByLabel('Name', { exact: true }).fill('Trường kiểm thử cục bộ');
    await vi.getByLabel('Overview text').fill('Nội dung đã xác minh.');
    await selectLanguage(editor, 'en');
    await editor
      .locator('fieldset[lang=en]')
      .getByLabel('Name', { exact: true })
      .fill('Local Acceptance University');
    const content = editor
      .locator('details')
      .filter({ has: editor.locator('summary').filter({ hasText: 'Content sources' }) });
    await section(editor, 'Content sources');
    await content.getByRole('button', { name: 'Add', exact: true }).click();
    await content.getByLabel('Source URL').fill('https://example.invalid/admissions');
    await content.getByLabel('Verified on').fill('2026-12-07');
    await button(editor, 'Save draft').click();
    await editor.waitForURL(origin + detail + '?saved=1');
    await visible(editor, 'Saved.');
    if (process.argv.includes('--capture-baseline'))
      await editor.screenshot({path:'.qa/wiki-managed-before-editor.png'});
    await editor.locator('.wiki-history summary').click();
    await editor.getByText('Content added', { exact: false }).first().waitFor();
    await editor.locator('.wiki-history summary').click();
    const translationPanel = editor
      .locator('details')
      .filter({ has: editor.locator('summary').filter({ hasText: /^Content translation$/ }) });
    await section(editor, 'Content translation');
    const translationFile = {
      format: 'cep-wiki-translations-v1',
      source: 'vi',
      target: 'zh-cn',
      segments: [
        {
          key: 'overview.name.zh-cn',
          source: 'Trường kiểm thử cục bộ',
          translated: 'Trường kiểm thử cục bộ',
        },
        { key: 'overview.overview.zh-cn', source: 'Nội dung đã xác minh.', translated: '已核验内容。' },
      ],
    };
    await translationPanel.locator('input[type=file]').setInputFiles({
      name: 'translations.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(translationFile)),
    });
    await translationPanel.getByRole('button', { name: 'Apply to draft', exact: true }).waitFor();
    await translationPanel.getByLabel('I checked these translations against the source').check();
    await translationPanel.getByRole('button', { name: 'Apply to draft', exact: true }).click();
    await translationPanel.getByText('Translations applied. Save the draft.').waitFor();
    const mediaPanel = editor
      .locator('details')
      .filter({ has: editor.locator('summary').filter({ hasText: /^Images \(/ }) });
    await section(editor, 'Images');
    await mediaPanel.getByRole('button', { name: 'Add', exact: true }).click();
    await mediaPanel.getByLabel('Image placement').selectOption('cover');
    await mediaPanel.getByLabel('Attribution / author').fill('Local QA image');
    await mediaPanel.getByLabel('Usage rights').selectOption('owned');
    await mediaPanel.getByLabel(/^Source/).selectOption({ label: 'https://example.invalid/admissions' });
    await mediaPanel.locator('.wiki-media-advanced summary').click();
    await mediaPanel.getByLabel('Illustrative image').check();
    await mediaPanel
      .getByLabel('I have permission to use this image and provided its source and attribution')
      .check();
    const pixels = await sharp({ create: { width: 64, height: 32, channels: 3, background: '#eeeeee' } })
      .png()
      .toBuffer();
    await mediaPanel
      .locator('input[type=file]')
      .setInputFiles({ name: 'qa.png', mimeType: 'image/png', buffer: pixels });
    await mediaPanel.getByLabel('Image URL').waitFor();
    await editor.waitForFunction(() =>
      Array.from(document.querySelectorAll('input')).some((input) =>
        input.value.startsWith('/api/wiki/media/')
      )
    );
    const mediaUrl = await mediaPanel.getByLabel('Image URL').inputValue();
    assert.equal((await guest.request.get(origin + mediaUrl)).status(), 404);
    await button(editor, 'Save draft').click();
    await visible(editor, 'Saved.');
    assert.equal((await guest.request.get(origin + publicURL)).status(), 404);
    // Save an edit through the normal entry point, then submit the saved revision.
    await section(editor, 'Overview');
    await selectLanguage(editor, 'en');
    await editor
      .locator('fieldset[lang=en]')
      .getByLabel('Overview text')
      .fill('Edited overview for the public Wiki.');
    assert.equal(await button(editor, 'Submit for review').isDisabled(), true);
    await button(editor, 'Save draft').click();
    await button(editor, 'Submit for review').waitFor();
    await button(editor, 'Submit for review').click();
    await editor.getByRole('link', { name: /Revision 1 · In review/ }).waitFor();
    assert.equal(await button(editor, 'Approve revision').isEnabled(), true);
    await navigate(editor, wiki + '?q=Acceptance&status=pending_review&city=' + city.id);
    await editor.getByRole('link', { name: 'Local Acceptance University', exact: true }).waitFor();
    await login(publisher, actors[1], detail);
    const rejection = publisher.locator('form').filter({ has: button(publisher, 'Request changes') });
    await rejection.getByLabel('Editorial note').fill('Please verify the overview before publication.');
    await button(publisher, 'Request changes').click();
    await publisher.getByRole('link', { name: /Revision 1 · Changes requested/ }).waitFor();
    await navigate(editor, detail);
    await button(editor, 'Create a new draft from this revision').click();
    await editor.getByRole('link', { name: /Revision 2 · Draft/ }).waitFor();
    await editor
      .locator('fieldset[lang=en]')
      .getByLabel('Overview text')
      .fill('Edited overview for the public Wiki.');
    await button(editor, 'Save draft').click();
    await button(editor, 'Submit for review').click();
    await editor.getByRole('link', { name: /Revision 2 · In review/ }).waitFor();
    assert.equal((await guest.request.get(origin + publicURL)).status(), 404);
    await button(editor, 'Publish now').click();
    await editor.getByRole('link', { name: /Revision 2 · Published/ }).waitFor();
    console.log('Browser: translation, media, rejection and immediate publication without approval passed');
    assert.equal((await guest.request.get(origin + mediaUrl)).status(), 200);
    await navigate(guest, '/en/');
    await guest.getByRole('link', { name: 'Local Acceptance University', exact: true }).first().waitFor();
    await navigate(guest, '/en/schools/');
    await guest.getByRole('link', { name: 'Local Acceptance University', exact: true }).first().waitFor();
    await navigate(guest, publicURL);
    await guest.getByRole('heading', { name: 'Local Acceptance University', exact: true }).waitFor();
    await visible(guest, 'Edited overview for the public Wiki.');
    await navigate(editor, wiki);
    const imports = editor
      .locator('details')
      .filter({ has: editor.locator('summary').filter({ hasText: /^Bulk university import$/ }) });
    await imports.locator('summary').click();
    const excelTemplate = await editor.context().request.get(origin + '/api/wiki/import/?format=xlsx');
    assert.equal(excelTemplate.status(), 200);
    const csv =
      'university_slug,city_code,institution_type,name_vi\r\nlocal-import-fixture,qa-city,public,Trường kiểm thử nhập\r\n';
    await imports
      .locator('input[type=file]')
      .setInputFiles({ name: 'universities.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await imports.getByRole('button', { name: 'Validate and preview', exact: true }).click();
    await imports.getByLabel('I reviewed and confirm importing 1 valid drafts').check();
    await imports.getByRole('button', { name: 'Import drafts', exact: true }).click();
    await imports
      .locator('ul[role=status]')
      .getByText('local-import-fixture · Create', { exact: false })
      .waitFor();
    await imports.getByRole('button', { name: 'Validate and preview', exact: true }).click();
    await imports.getByRole('cell', { name: 'Skip', exact: true }).waitFor();
    assert.equal(
      (await publisher.context().request.get(origin + '/api/wiki/import/?format=xlsx')).status(),
      403
    );
    assert.equal((await guest.context().request.get(origin + '/api/wiki/import/?format=xlsx')).status(), 403);
    await navigate(editor, publicURL);
    await button(editor, 'Save university').click();
    await button(editor, 'Remove saved university').waitFor();
    await navigate(editor, '/en/account/');
    await editor
      .locator('#member-saved')
      .getByRole('link', { name: 'Local Acceptance University', exact: true })
      .first()
      .waitFor();
    await navigate(publisher, '/en/account/');
    await publisher
      .locator('#member-saved')
      .filter({ visible: true })
      .getByText('Save universities you are interested in to research and compare them here.', {
        exact: true,
      })
      .waitFor();
    assert.equal(
      await publisher
        .locator('#member-saved')
        .getByRole('link', { name: 'Local Acceptance University', exact: true })
        .count(),
      0
    );
    await guest.getByRole('tab', { name: 'Sources', exact: true }).click();
    await guest.getByRole('link', { name: 'https://example.invalid/admissions' }).waitFor();
    await navigate(guest, '/zh-cn/schools/local-acceptance-university/');
    await guest.getByRole('heading', { name: 'Trường kiểm thử cục bộ', exact: true }).waitFor();
    await navigate(editor, '/vi/admin/wiki/local-acceptance-university/');
    await editor.getByRole('button', { name: 'Tạo bản nháp mới từ phiên bản này' }).waitFor();
    await editor.setViewportSize({ width: 320, height: 750 });
    assert.equal(
      await editor.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true
    );
    await editor.getByRole('button', { name: 'Tạo bản nháp mới từ phiên bản này' }).click();
    await editor.getByRole('link', { name: /Phiên bản 3 · Bản nháp/ }).waitFor();
    await navigate(guest, publicURL);
    await visible(guest, 'Edited overview for the public Wiki.');
    await navigate(guest, '/vi/schools/local-acceptance-university/');
    await guest.getByRole('heading', { name: 'Trường kiểm thử cục bộ', exact: true }).waitFor();
    await navigate(guest, '/en/schools/?q=Acceptance&city=qa-city');
    await guest.getByRole('link', { name: 'Local Acceptance University', exact: true }).first().waitFor();
    await navigate(editor, publicURL);
    await button(editor, 'Compare').first().click();
    // Publish only this isolated import fixture through the same independent RPC workflow.
    const act = async (actor, callback) =>
      db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor.id]);
        await tx.exec('set local role authenticated');
        await callback(tx);
      });
    await act(actors[0], async (tx) => {
      const record = (await tx.query("select public.wiki_get_revision('local-import-fixture',null) as data"))
        .rows[0].data;
      record.content.content_sources.push({
        id: randomUUID(),
        url: 'https://example.invalid/import',
        verified_at: '2026-12-12',
      });
      const saved = (
        await tx.query("select public.wiki_save_draft('local-import-fixture',$1,$2,$3,$4) as data", [
          record.revision.id,
          record.revision.updated_at,
          record.revision,
          record.content,
        ])
      ).rows[0].data;
      await tx.query("select public.wiki_review_revision($1,$2,'submit',null)", [
        record.revision.id,
        saved.updated_at,
      ]);
    });
    await act(actors[1], async (tx) => {
      for (const operation of ['approve', 'publish']) {
        const record = (
          await tx.query("select public.wiki_get_revision('local-import-fixture',null) as data")
        ).rows[0].data;
        await tx.query('select public.wiki_review_revision($1,$2,$3,null)', [
          record.revision.id,
          record.revision.updated_at,
          operation,
        ]);
      }
    });
    await navigate(editor, '/en/schools/local-import-fixture/');
    await button(editor, 'Compare').first().click();
    await editor.locator('.compare-bar').getByRole('button', { name: 'Compare', exact: true }).click();
    await editor
      .getByRole('dialog')
      .getByRole('columnheader', { name: 'Local Acceptance University', exact: true })
      .waitFor();
    await editor
      .getByRole('dialog')
      .getByRole('columnheader', { name: 'Trường kiểm thử nhập', exact: true })
      .waitFor();
    assert.equal(
      (await guest.request.get(origin + '/api/universities/compare/?slug=a&slug=b&slug=c&slug=d')).status(),
      400
    );
    const student = await newPage({ width: 768, height: 1024 });
    await login(student, actors[2], '/en/account/');
    assert.equal((await student.request.get(origin + wiki, { maxRedirects: 0 })).status(), 404);
    const admin = await newPage({ width: 1280, height: 900 });
    await login(admin, actors[3], '/en/account/');
    assert.equal((await admin.request.get(origin + wiki, { maxRedirects: 0 })).status(), 404);
    assert.equal((await admin.request.get(origin + '/api/wiki/import/?format=xlsx')).status(), 403);
    // Direct publication requires Editor only, never a Publisher role or approval event.
    await editor.keyboard.press('Escape');
    await db.query("delete from cep_core.user_roles where user_id=$1 and role_code='wiki_publisher'", [actors[0].id]);
    await navigate(editor, wiki + '?create=1');
    await editor.getByLabel('Public URL slug').fill('qa-publish-now');
    await editor.getByLabel('City', { exact: false }).filter({ visible: true }).first().selectOption(city.id);
    await selectLanguage(editor, 'vi');
    await editor.locator('fieldset[lang=vi]').getByLabel('Name', { exact: true }).fill('QA xuất bản một lần');
    await section(editor, 'Content sources');
    const immediateSources = editor.locator('#wiki-content_sources').filter({ visible: true }).first();
    await immediateSources.getByRole('button', { name: 'Add', exact: true }).click();
    await immediateSources.getByLabel('Source URL').fill('https://example.invalid/immediate');
    await immediateSources.getByLabel('Verified on').fill('2026-12-15');
    await button(editor, 'Publish now').click();
    const immediatePath = wiki + 'qa-publish-now/';
    await editor.waitForURL(url => url.origin === origin && url.pathname === immediatePath);
    await editor.getByRole('link', { name: /Revision 1 · Published/ }).waitFor();
    await navigate(guest, '/vi/schools/qa-publish-now/');
    await guest.getByRole('heading', { name: 'QA xuất bản một lần', exact: true }).waitFor();
    await button(editor, 'Create a new draft from this revision').click();
    await editor.getByRole('link', { name: /Revision 2 · Draft/ }).waitFor();
    await selectLanguage(editor, 'vi');
    await editor.locator('fieldset[lang=vi]').getByLabel('Overview text').fill('QA cập nhật và xuất bản chỉ một lần bấm.');
    await button(editor, 'Publish now').click();
    await editor.getByRole('link', { name: /Revision 2 · Published/ }).waitFor();
    await navigate(guest, '/vi/schools/qa-publish-now/');
    await guest.getByText('QA cập nhật và xuất bản chỉ một lần bấm.', { exact: true }).first().waitFor();
    await button(editor, 'Create a new draft from this revision').click();
    await editor.getByRole('link', { name: /Revision 3 · Draft/ }).waitFor();
    await button(editor, 'Submit for review').click();
    await editor.getByRole('link', { name: /Revision 3 · In review/ }).waitFor();
    await button(editor, 'Publish now').click();
    await editor.getByRole('link', { name: /Revision 3 · Published/ }).waitFor();
    await editor.screenshot({ path: '.qa/wiki-immediate-published.png' });
    await db.query("insert into cep_core.user_roles(user_id,role_code) values ($1,'wiki_publisher')", [actors[0].id]);
    console.log('PASS Chrome Editor only: one-click create+publish, unsaved edit+publish and pending-review publication without approval');
    const measurements = [];
    for (const path of ['/en/', '/en/schools/', publicURL, '/en/account/', detail]) {
      const samples = [];
      for (let attempt = 0; attempt < 3; attempt++) {
        await navigate(editor, path);
        samples.push(
          await editor.evaluate(() => {
            const nav = performance.getEntriesByType('navigation')[0];
            return {
              ttfb: Math.round(nav.responseStart - nav.requestStart),
              load: Math.round(nav.loadEventEnd - nav.startTime),
            };
          })
        );
      }
      measurements.push({
        path,
        ttfbMedian: samples.map((s) => s.ttfb).sort((a, b) => a - b)[1],
        loadMedian: samples.map((s) => s.load).sort((a, b) => a - b)[1],
      });
    }
    for (const language of ['vi', 'en', 'zh-cn'])
      for (const width of [320, 768, 1280]) {
        const theme = width === 320 ? 'light' : width === 768 ? 'dark' : 'system';
        for (const [page, paths] of [
          [
            guest,
            [`/${language}/`, `/${language}/schools/`, `/${language}/schools/local-acceptance-university/`],
          ],
          [
            editor,
            [
              `/${language}/admin/wiki/`,
              `/${language}/admin/wiki/local-acceptance-university/`,
              `/${language}/account/`,
            ],
          ],
        ]) {
          await page.setViewportSize({ width, height: 900 });
          await page.emulateMedia({ colorScheme: 'dark' });
          await page.evaluate((theme) => localStorage.setItem('cep:theme', theme), theme);
          for (const path of paths) {
            await navigate(page, path);
            await page.waitForFunction(
              (expected) => document.documentElement.dataset.theme === expected,
              theme === 'light' ? 'light' : 'dark'
            );
            if (path.includes('/admin/wiki/'))
              await page
                .locator('details')
                .evaluateAll((nodes) => nodes.forEach((node) => (node.open = true)));
            assert.equal(
              await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
              true,
              `${path} overflow at ${width}px, ${theme}`
            );
          }
        }
      }
    console.log('Wiki V1 local warm navigation medians (3 samples, ms): ' + JSON.stringify(measurements));
    assert.deepEqual(errors, []);
    console.log(
      'PASS Chrome with isolated PostgreSQL: roles, create/edit, translation JSON, private/public media, reject/revise/resubmit, approve/publish, public/home/search/filter, import/duplicate, saved/Portal isolation, compare, VI/EN/ZH-CN and 320/768/1280px'
    );
    }
  }
} catch (error) {
  for (const context of browser?.contexts() ?? [])
    for (const page of context.pages())
      if (page.url().includes('/admin/wiki/'))
        console.error('QA editor state:', (await page.locator('main').innerText().catch(() => '')).slice(0, 5500));
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  proc?.kill();
  providerServer.close();
  await db.close();
}
