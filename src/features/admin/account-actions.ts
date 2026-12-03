'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { authConfig, createStagedClient } from '@/lib/supabase/server';
import { readUserContext } from '@/features/auth/session';
import { isLocale, localPath, type Locale } from '@/i18n/config';
import { accountCodePattern } from './account-data';

export type AccountAction = 'profile' | 'lock' | 'unlock' | 'create' | 'recovery';
export type ActionResult = 'success' | 'failed' | 'denied' | 'invalid' | 'unavailable' | 'mailbox' | 'auditPending';

export async function accountAction(locale: Locale, action: AccountAction, code: string, _previous: ActionResult | null, form: FormData): Promise<ActionResult> {
  const config = authConfig();
  if (!config || !isLocale(locale) || (await headers()).get('origin') !== config.origin) return 'denied';
  if (!['profile','lock','unlock','create','recovery'].includes(action)) return 'invalid';
  if (action !== 'create' && !accountCodePattern.test(code)) return 'invalid';
  const reason = String(form.get('reason') ?? '').trim();
  if (form.get('confirm') !== 'yes' || reason.length < 3 || reason.length > 500 || /[\p{Cc}]/u.test(reason)) return 'invalid';
  const context = await readUserContext(true);
  if (!context || !context.permissions.includes('admin.access') || !context.permissions.includes('core.roles.manage')) return 'denied';
  const { client, user } = context;
  const refresh = () => {
    revalidatePath(localPath(locale, '/admin/users'));
    if (code) revalidatePath(localPath(locale, `/admin/users/${code}`));
  };
  if (action === 'profile') {
    const name = String(form.get('name') ?? '').trim();
    const language = String(form.get('locale') ?? '');
    if ([...name].length > 100 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(name) || !isLocale(language)) return 'invalid';
    const { error } = await client.rpc('admin_account_update',{target_code:code,display_name:name || null,locale:language,reason});
    if (!error) refresh();
    return result(error);
  }
  if (action === 'lock' || action === 'unlock') {
    const { error } = await client.rpc('admin_account_lock',{target_code:code,lock_account:action === 'lock',reason});
    if (!error) refresh();
    return result(error);
  }

  // Audit reservation and completion are available only to the trusted Auth workflow.
  const secret = process.env.CEP_SUPABASE_ADMIN_SECRET;
  if (!secret || !secret.startsWith('sb_secret_')) return 'unavailable';
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  if (action === 'create' && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || config.preview?.email === email)) {
    return 'invalid';
  }
  const admin = createClient(config.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
  const { data: request, error: requestError } = await admin.rpc('admin_account_request', {
    actor: user.id, operation: action, target_code: code || null, reason,
  });
  if (requestError?.code === 'P0001') return 'mailbox';
  if (requestError) return result(requestError);
  if (!request || typeof request.event_id !== 'string') return 'auditPending';
  let target: string | null = request.target;
  let succeeded = false;
  try {
    if (action === 'create') {
      const created = await admin.auth.admin.createUser({ email, email_confirm: false, password: `${randomBytes(32).toString('base64url')}aA1!` });
      target = created.data.user?.id ?? null;
      succeeded = !created.error && !!target;
    } else if (typeof request.email === 'string' && typeof target === 'string' && config.preview?.email !== request.email.toLowerCase()) {
      const recoveryLocale = isLocale(request.locale) ? request.locale : locale;
      const { client: mailer } = createStagedClient(config);
      const response = await mailer.auth.resetPasswordForEmail(request.email, {
        redirectTo: config.origin + localPath(recoveryLocale, '/auth/recovery'),
      });
      succeeded = !response.error;
    }
  } catch {
    // Do not log credentials or Auth payloads.
  }
  const finish = () => Promise.resolve(admin.rpc('admin_account_finish', {
    event_id: request.event_id, actor: user.id, target, succeeded,
  })).catch(() => null);
  const first = await finish();
  const finished = !first || (first.error && (first.status === 0 || first.status >= 500)) ? await finish() : first;
  refresh();
  return !finished || finished.error ? 'auditPending' : succeeded ? 'success' : 'failed';
}

function result(error: { code?: string } | null): ActionResult {
  if (!error) return 'success';
  if (error.code === '42501') return 'denied';
  if (error.code === 'PGRST202') return 'unavailable';
  return error.code === '22023' ? 'invalid' : 'failed';
}
