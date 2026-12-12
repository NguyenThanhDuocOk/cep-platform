import 'server-only';
import { headers } from 'next/headers';
import { readUserContext } from '@/features/auth/session';
import { authConfig } from '@/lib/supabase/server';
import { isLocale, type Locale } from '@/i18n/config';

export async function authorizedWiki(locale: Locale, permission: 'wiki.edit' | 'wiki.publish') {
  const config = authConfig();
  if (!config || !isLocale(locale) || (await headers()).get('origin') !== config.origin) return null;
  const session = await readUserContext(true);
  return session?.permissions.includes('admin.access') && session.permissions.includes(permission)
    ? session.client
    : null;
}
