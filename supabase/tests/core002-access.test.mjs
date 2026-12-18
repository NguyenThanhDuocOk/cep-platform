import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

function load(file, modules) {
  const loaded = { exports: {} };
  const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  runInNewContext(outputText, {
    module: loaded, exports: loaded.exports,
    require(name) {
      if (name === 'server-only') return {};
      if (name in modules) return modules[name];
      throw new Error('Unexpected module ' + name);
    },
  });
  return loaded.exports;
}

const origin = 'http://127.0.0.1:3000';
const user = { id: 'test-user' };

function setup({ signedIn = true, requestOrigin = origin, permissions = ['core.profile.read'], rpcError = null, roleError = null } = {}) {
  const calls = [];
  const profile = { id: user.id, display_name: 'CEP', avatar_url: null, locale: 'vi' };
  const query = {
    select(columns) { calls.push(['select', columns]); return this; },
    eq(column, value) { calls.push(['eq', column, value]); return this; },
    update(fields) { calls.push(['update', { ...fields }]); return this; },
    async single() { return { data: profile, error: null }; },
    async maybeSingle() { return { data: profile, error: null }; },
  };
  const client = {
    from(table) { calls.push(['from', table]); return query; },
    async rpc(name, args) {
      calls.push(['rpc', name, args && { ...args }]);
      return name === 'current_permissions' ? { data: permissions, error: rpcError } : { data: true, error: roleError };
    },
  };
  const access = load('src/features/auth/access.ts', {
    'next/headers': { headers: async () => ({ get: () => requestOrigin }) },
    './session': { readUserContext: async writable => {
      calls.push(['session', writable]);
      if (!signedIn) return null;
      const result = await client.rpc('current_permissions');
      if (result.error || !Array.isArray(result.data) || !result.data.length || !result.data.every(value => typeof value === 'string')) return null;
      return { user, client, permissions:result.data };
    } },
    '@/lib/supabase/server': { authConfig: () => ({ origin }) },
  });
  return { access, calls };
}

test('Guest cannot access profile, permissions or mutation', async () => {
  const { access } = setup({ signedIn: false });
  assert.equal(await access.getCurrentProfile(), null);
  assert.equal((await access.getCurrentPermissions()).length, 0);
  await assert.rejects(() => access.requirePermission('wiki.edit'), { name: 'PermissionDeniedError' });
  await assert.rejects(() => access.updateCurrentProfile({ locale: 'en' }), { name: 'PermissionDeniedError' });
});

test('Permission is evaluated from current DB response; errors fail closed', async () => {
  const { access, calls } = setup({ permissions: ['wiki.edit'] });
  assert.equal(await access.hasPermission('wiki.edit'), true);
  assert.equal(await access.hasPermission('wiki.publish'), false);
  assert.equal(calls.filter(call => call[0] === 'rpc').length, 2);
  assert.equal(await setup({ rpcError: { code: '503' } }).access.hasPermission('wiki.edit'), false);
  assert.equal(await setup({ permissions: ['wiki.edit', 1] }).access.hasPermission('wiki.edit'), false);
});

test('Missing or cross-origin mutations fail before session and database access', async () => {
  for (const requestOrigin of [null, 'https://example.invalid']) {
    const { access, calls } = setup({ requestOrigin });
    await assert.rejects(() => access.updateCurrentProfile({ locale: 'en' }), { name: 'PermissionDeniedError' });
    await assert.rejects(() => access.setUserRole('other', 'wiki_editor', true, 'test reason'), { name: 'PermissionDeniedError' });
    assert.equal(calls.length, 0);
  }
});

test('Profile queries use verified subject and whitelist writable fields', async () => {
  const { access, calls } = setup();
  await access.getCurrentProfile();
  await access.updateCurrentProfile({ display_name: 'new', locale: 'en', id: 'other', role: 'super_admin' });
  assert.deepEqual(calls.filter(call => call[0] === 'eq'), [['eq', 'id', user.id], ['eq', 'id', user.id]]);
  assert.deepEqual(calls.find(call => call[0] === 'update'), ['update', { display_name: 'new', locale: 'en' }]);
});

test('Role RPC rejections propagate as authorization failure', async () => {
  const permissions = ['admin.access', 'core.roles.manage'];
  const { access, calls } = setup({ permissions, roleError: { code: '42501' } });
  await assert.rejects(() => access.setUserRole('other', 'wiki_editor', true, 'test reason'), { name: 'PermissionDeniedError' });
  assert.deepEqual(calls.find(call => call[0] === 'rpc' && call[1] === 'set_user_role'), [
    'rpc', 'set_user_role', { target_user: 'other', target_role: 'wiki_editor', grant_role: true, reason: 'test reason', confirmed: true },
  ]);
  for (const [id, grants] of [['other', ['admin.access']], [user.id, permissions]]) {
    const attempt = setup({ permissions: grants });
    await assert.rejects(() => attempt.access.setUserRole(id, 'wiki_editor', true, 'test reason'), { name: 'PermissionDeniedError' });
    assert.ok(!attempt.calls.some(call => call[1] === 'set_user_role'));
  }
});

test('Trusted Preview marker denies CEP session; user metadata cannot select account type', () => {
  const session = load('src/features/auth/session.ts', {
    react: { cache: fn => fn }, 'next/headers': {}, 'next/navigation': {},
    '@/lib/supabase/server': {}, '@/i18n/config': {},
  });
  const normal = { id: user.id, email: 'test@example.invalid', email_confirmed_at: 'confirmed' };
  assert.equal(session.isCepUser({}, normal), true);
  assert.equal(session.isCepUser({}, { ...normal, app_metadata: { cep_account_type: 'development_preview' } }), false);
  assert.equal(session.isCepUser({}, { ...normal, user_metadata: { cep_account_type: 'development_preview' } }), true);
});

test('Auth refresh supports read-only requests and only writable requests persist cookies', async () => {
  const writes = [];
  const signedInUser = { ...user, email: 'test@example.invalid', email_confirmed_at: 'confirmed' };
  const cookie = { name: 'test-cookie', value: 'test-value', options: { httpOnly: true } };
  const session = load('src/features/auth/session.ts', {
    react: { cache: fn => fn },
    'next/headers': { cookies: async () => ({ getAll: () => [cookie], set: (...args) => writes.push(args) }) },
    'next/navigation': {}, '@/i18n/config': {},
    '@/lib/supabase/server': {
      authConfig: () => ({}), isSessionCookie: () => true,
      createUserClient: (_config, cookies) => ({
        auth: { getUser: async () => {
          await cookies.setAll([cookie], {});
          return { data: { user: signedInUser }, error: null };
        } },
        rpc: async () => ({ data: ['wiki.edit'], error: null }),
      }),
    },
  });
  assert.equal((await session.readUserContext()).user.id, user.id);
  assert.deepEqual(writes, []);
  assert.equal((await session.readUserContext(true)).user.id, user.id);
  assert.deepEqual(writes, [[cookie.name, cookie.value, cookie.options]]);
});
