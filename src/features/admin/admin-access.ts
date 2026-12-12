import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { getCurrentPermissions, type Permission } from '@/features/auth/access';
import { readUserContext, requireUser } from '@/features/auth/session';
import { localPath, type AdminSection, type Locale } from '@/i18n/config';
import { readDashboardData, wikiKeys, type DashboardData, type Metric, type WikiCounts } from './dashboard-data';

export type AdminPage = 'dashboard' | AdminSection;

const sectionPermissions = {
  users: 'core.roles.manage',
  roles: 'core.roles.manage',
  'audit-logs': 'core.roles.manage',
  wiki: 'wiki.read_staff',
  learning: 'learning.read_staff',
  cms: 'cms.read_staff',
  mentor: 'mentor.manage_assigned',
  tracker: 'tracker.manage_assigned',
  settings: 'core.roles.manage',
} satisfies Record<AdminSection, Permission>;

export function canOpenAdminPage(permissions: readonly string[], page: AdminPage) {
  return permissions.includes('admin.access') && (page === 'dashboard' || permissions.includes(sectionPermissions[page]));
}

export function adminPath(locale: Locale, page: AdminPage) {
  return localPath(locale, page === 'dashboard' ? '/admin' : `/admin/${page}`);
}

const readAdminPermissions = cache(() => getCurrentPermissions().catch(() => null));

export async function requireAdminPage(locale: Locale, page: AdminPage, code?: string) {
  const user = await requireUser(locale, page === 'dashboard' ? '/admin'
    : (page === 'users' || page === 'wiki') && code ? `/admin/${page}/${code}` : `/admin/${page}`);
  if (!user) return null;
  const permissions = await readAdminPermissions();
  if (!permissions) return null;
  if (!canOpenAdminPage(permissions, page)) notFound();
  return { user, permissions };
}

export async function getAdminDashboardData(includePlatform: boolean): Promise<DashboardData> {
  const [context, permissions] = await Promise.all([readUserContext(), readAdminPermissions()]);
  if (!context || !permissions || !canOpenAdminPage(permissions, 'dashboard')) {
    return { platform: { status: 'denied' }, wiki: { status: 'denied' } };
  }
  const canReadWiki = canOpenAdminPage(permissions, 'wiki');
  const canReadPlatform = includePlatform && permissions.includes('core.roles.manage');
  if (!canReadWiki && !canReadPlatform) return { platform: { status: 'denied' }, wiki: { status: 'denied' } };

  const { data, error } = await context.client.rpc('admin_dashboard_metrics', { include_platform: canReadPlatform }, { get: true });
  if (!error) return readDashboardData(data);
  if (error.code === 'PGRST202') {
    return { platform: { status: 'unavailable' }, wiki: canReadWiki
      ? await getExistingWikiCounts(context.client) : { status: 'unavailable' } };
  }
  const status = error.code === '42501' ? 'denied' : 'failed';
  return { platform: { status }, wiki: { status } };
}

// Use the existing caller-scoped RLS reads while the aggregate RPC awaits deployment.
async function getExistingWikiCounts(client: NonNullable<Awaited<ReturnType<typeof readUserContext>>>['client']): Promise<Metric<WikiCounts>> {
  const results = await Promise.all(wikiKeys.map(key => key === 'universities'
    ? client.from('universities').select('id,university_revisions!university_revisions_university_id_fkey!inner(id)', { head: true, count: 'exact' })
      .eq('university_revisions.development_sample', false)
    : client.from('university_revisions').select('id', { head: true, count: 'exact' })
      .eq('status', key).eq('development_sample', false)));
  if (results.some(result => result.error?.code === '42501')) return { status: 'denied' };
  const counts = Object.fromEntries(wikiKeys.map((key, index) => [key, results[index].error ? null : results[index].count]));
  return readDashboardData({ wiki: counts, platform: null }).wiki;
}
