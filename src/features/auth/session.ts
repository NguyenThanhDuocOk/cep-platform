import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { authConfig, createUserClient, isSessionCookie, type AuthConfig } from '@/lib/supabase/server';
import { localPath, type AdminSection, type Locale } from '@/i18n/config';

export const privateNoStore = 'private, no-store';

export function isPreviewEmail(config: AuthConfig, email: string) {
  return config.preview?.email === email.trim().toLowerCase();
}

export function isCepUser(config: AuthConfig, user: User | null): user is User & { email: string } {
  return !!user?.email_confirmed_at && !!user.email
    && user.app_metadata?.cep_account_type !== 'development_preview'
    && user.id !== config.preview?.id && !isPreviewEmail(config, user.email);
}

export async function readSessionPermissions(client: SupabaseClient): Promise<readonly string[] | null> {
  const {data,error} = await client.rpc('current_permissions');
  return !error && Array.isArray(data) && data.every(value => typeof value === 'string') ? data : null;
}

export async function readUserContext(writable = false) {
  const context = writable ? await loadUserContext(true) : await getUserContext();
  return context === 'permissions-unavailable' ? null : context;
}

const getUserContext = cache(() => loadUserContext(false));

async function loadUserContext(writable: boolean) {
  const config = authConfig();
  if (!config) return null;
  const store = await cookies();
  if (!store.getAll().some(cookie => isSessionCookie(config, cookie.name))) return null;
  const client = createUserClient(config, {
    getAll: () => store.getAll(),
    setAll: (changes) => {
      // The SDK may refresh the session during a read. Only writable entry points persist cookies.
      if (!writable) return;
      for (const { name, value, options } of changes) store.set(name, value, options);
    },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !isCepUser(config, data.user)) return null;
  const permissions = await readSessionPermissions(client);
  if (!permissions) return 'permissions-unavailable' as const;
  return permissions.length ? { user: data.user, client, permissions } : null;
}

export async function readUser(writable = false) {
  return (await readUserContext(writable))?.user ?? null;
}

type AdminReturnPath = '/admin' | `/admin/${AdminSection}` | `/admin/${'users' | 'wiki'}/${string}`;

function redirectToLogin(locale: Locale, returnPath?: '/account/profile' | AdminReturnPath): never {
  const login = localPath(locale, '/login');
  redirect(returnPath ? `${login}?next=${encodeURIComponent(localPath(locale, returnPath))}` : login);
}

export async function requireUser(locale: Locale, returnPath?: '/account/profile' | AdminReturnPath) {
  const context = await getUserContext();
  if (context === 'permissions-unavailable') return null;
  return context?.user ?? redirectToLogin(locale, returnPath);
}
