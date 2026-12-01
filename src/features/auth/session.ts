import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { authConfig, createUserClient, isSessionCookie, type AuthConfig } from '@/lib/supabase/server';
import { localPath, type Locale } from '@/i18n/config';

export const privateNoStore = 'private, no-store';

export function isPreviewEmail(config: AuthConfig, email: string) {
  return config.preview?.email === email.trim().toLowerCase();
}

export function isCepUser(config: AuthConfig, user: User | null): user is User & { email: string } {
  return !!user?.email_confirmed_at && !!user.email
    && user.id !== config.preview?.id && !isPreviewEmail(config, user.email);
}

export async function readUser(writable = false) {
  const config = authConfig();
  if (!config) return null;
  const store = await cookies();
  if (!store.getAll().some(cookie => isSessionCookie(config, cookie.name))) return null;
  const client = createUserClient(config, {
    getAll: () => store.getAll(),
    setAll: writable ? (changes) => {
      for (const { name, value, options } of changes) store.set(name, value, options);
    } : undefined,
  });
  const { data, error } = await client.auth.getUser();
  return !error && isCepUser(config, data.user) ? data.user : null;
}

const getUser = cache(() => readUser());

export async function requireUser(locale: Locale) {
  const user = await getUser();
  if (!user) redirect(localPath(locale, '/login'));
  return user;
}
