import 'server-only';
import { Suspense } from 'react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  ArrowUpRight, BookOpen, ChevronRight, ClipboardList, FileText, GraduationCap, LayoutDashboard,
  Settings, ShieldCheck, UsersRound, Waypoints, type LucideIcon,
} from 'lucide-react';
import { getCurrentProfile } from '@/features/auth/access';
import { localPath, type Locale } from '@/i18n/config';
import { adminPath, canOpenAdminPage, getAdminDashboardData, requireAdminPage, type AdminPage } from './admin-access';
import type { DashboardData } from './dashboard-data';
import { AdminFrame } from './admin-frame';
import { DashboardMetrics } from './dashboard-metrics';
import { AccountManagement } from './account-management';
import { AuditHistory, RoleManagement } from './role-management';
import { WikiManagement } from './wiki-management';
import type { QueryParams } from './account-data';
import '../portal/portal.css';
import './admin.css';

const icons: Record<AdminPage, LucideIcon> = {
  dashboard: LayoutDashboard, users: UsersRound, roles: ShieldCheck, 'audit-logs': ClipboardList,
  wiki: BookOpen, learning: GraduationCap, cms: FileText, mentor: UsersRound, tracker: Waypoints, settings: Settings,
};

const navGroups = {
  platform: ['users', 'roles', 'audit-logs', 'settings'],
  modules: ['wiki', 'learning', 'cms', 'mentor', 'tracker'],
} as const satisfies Record<string, readonly AdminPage[]>;

export async function AdminScreen({ locale, page, accountCode, wikiSchool, query = {} }: {
  locale: Locale; page: AdminPage; accountCode?: string; wikiSchool?: string; query?: QueryParams;
}) {
  const [access, t, common] = await Promise.all([
    requireAdminPage(locale, page, accountCode ?? wikiSchool),
    getTranslations({ locale, namespace: 'admin' }),
    getTranslations({ locale }),
  ]);
  if (!access) return <main className="container loading-panel">
    <h1>{t('accessUnavailable')}</h1>
    <Link className="button button-outline" href={localPath(locale, '/account')}>{t('memberPortal')}</Link>
  </main>;

  const allowed = (item: AdminPage) => canOpenAdminPage(access.permissions, item);
  const dashboard = page === 'dashboard';
  const wiki = page === 'wiki';
  const showPlatform = dashboard && access.permissions.includes('core.roles.manage');
  const showWiki = (dashboard || (wiki && !wikiSchool && query.create !== '1')) && (showPlatform || allowed('wiki'));
  const metrics = showWiki ? getAdminDashboardData(showPlatform).catch((): DashboardData => ({
    platform: { status: 'failed' }, wiki: { status: 'failed' },
  })) : null;
  const profile = access.permissions.includes('core.profile.read') ? await getCurrentProfile().catch(() => null) : null;

  function navLink(item: AdminPage) {
    const Icon = icons[item];
    const label = t(`pages.${item}`);
    return <Link key={item} className="admin-nav-link" href={adminPath(locale, item)} prefetch={false}
      aria-current={item === page ? 'page' : undefined} title={label}>
      <Icon size={18} aria-hidden="true" /><span>{label}</span>
    </Link>;
  }

  const navigation = <nav className="admin-nav" aria-label={t('navigation')}>
    {navLink('dashboard')}
    {Object.entries(navGroups).map(([group, items]) => {
      const visible = items.filter(allowed);
      return visible.length > 0 && <div className="admin-nav-group" key={group}>
        <p className="admin-nav-group-label">{t(`groups.${group}`)}</p>
        {visible.map(navLink)}
      </div>;
    })}
  </nav>;

  return <AdminFrame locale={locale} name={profile?.display_name?.trim() || null} email={access.user.email} navigation={navigation}>
    <nav className="breadcrumb admin-breadcrumb" aria-label={common('breadcrumbs')}>
      <ol>
        <li>{dashboard ? t('title') : <Link href={adminPath(locale, 'dashboard')} prefetch={false}>{t('title')}</Link>}</li>
        <li><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">{t(`pages.${page}`)}</span></li>
      </ol>
    </nav>
    {!(wiki&&(wikiSchool||query.create==='1'))&&<h1>{t(`pages.${page}`)}</h1>}
    {metrics && <Suspense fallback={<p className="admin-panel muted" role="status">{t('loadingMetrics')}</p>}>
      <DashboardMetrics locale={locale} metrics={metrics} showPlatform={showPlatform} wikiPage={wiki} />
    </Suspense>}
    {dashboard && !showWiki && <p className="admin-panel muted">{t('noCounts')}</p>}
    {dashboard && <section className="admin-panel" aria-labelledby="admin-quick-actions">
      <h2 id="admin-quick-actions">{t('quickActions')}</h2>
      <div className="admin-quick-actions">
        <Link className="button button-outline" href={localPath(locale, '/account')} prefetch={false}>
          {t('memberPortal')}<ArrowUpRight size={16} aria-hidden="true" />
        </Link>
        {allowed('wiki') && <Link className="button button-outline" href={adminPath(locale, 'wiki')} prefetch={false}>
          {t('wikiOverview')}<ArrowUpRight size={16} aria-hidden="true" />
        </Link>}
      </div>
    </section>}
    {wiki && !wikiSchool && query.create !== '1' && <Link className="button button-outline admin-page-action" href={localPath(locale, '/schools')}>
      {t('openWiki')}<ArrowUpRight size={16} aria-hidden="true" />
    </Link>}
    {wiki && <Suspense fallback={<p role="status" className="admin-panel muted">{common('wikiCms.loading')}</p>}>
      <WikiManagement locale={locale} slug={wikiSchool} query={query} permissions={access.permissions} />
    </Suspense>}
    {page === 'users' && <Suspense fallback={<p role="status" className="admin-panel muted">{t('loadingAccounts')}</p>}>
      <AccountManagement locale={locale} code={accountCode} params={query} actor={access.user.id}/>
    </Suspense>}
    {page === 'roles' && <Suspense fallback={<p role="status" className="admin-panel muted">{t('loadingRoles')}</p>}>
      <RoleManagement locale={locale} params={query}/>
    </Suspense>}
    {page === 'audit-logs' && <Suspense fallback={<p role="status" className="admin-panel muted">{t('loadingAudit')}</p>}>
      <AuditHistory locale={locale} params={query}/>
    </Suspense>}
    {!dashboard && !wiki && page !== 'users' && page !== 'roles' && page !== 'audit-logs' && <section className="admin-panel" aria-labelledby="admin-section-status">
      <h2 id="admin-section-status">{t('modulePending')}</h2>
      <p className="muted">{t('modulePendingDetail')}</p>
    </section>}
  </AdminFrame>;
}
