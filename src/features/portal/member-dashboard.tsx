import 'server-only';
import { Suspense } from 'react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ArrowUpRight, BookOpen, GraduationCap, LayoutDashboard, Settings, ShieldCheck } from 'lucide-react';
import { getCurrentPermissions, getCurrentProfile, type Permission } from '@/features/auth/access';
import { AuthForm } from '@/features/auth/auth-form';
import { requireUser } from '@/features/auth/session';
import { localPath, type Locale } from '@/i18n/config';
import { MemberAvatar } from './member-avatar';
import { AccountDropdown, MobilePortalNav } from './portal-controls';
import { DisplayNameSettings, LanguageSettings, ThemeSettings } from './profile-settings';
import { MemberResearch } from './member-research';
import './portal.css';

const modules = [
  { label: 'wiki', description: 'wikiDescription', path: '/schools', icon: BookOpen },
  { label: 'learning', description: 'learningDescription', path: '/learning', icon: GraduationCap },
] as const;

// The public CORE-002 contract exposes effective permissions, so label role access
// via the distinct grants seeded by CORE-002. Authorization uses the grant itself.
const roleGrants = {
  student: 'learning.study',
  wiki_editor: 'wiki.edit',
  wiki_publisher: 'wiki.publish',
  learning_editor: 'learning.edit',
  learning_publisher: 'learning.publish',
  cms_editor: 'cms.edit',
  cms_publisher: 'cms.publish',
  mentor: 'mentor.manage_assigned',
  tracker_staff: 'tracker.manage_assigned',
  super_admin: 'core.roles.manage',
} as const satisfies Record<string, Permission>;

type PortalProps = { locale: Locale; section: 'dashboard' | 'profile'; languageSaved?: boolean };

export async function MemberPortal({ locale, section, languageSaved }: PortalProps) {
  const user = await requireUser(locale, section === 'profile' ? '/account/profile' : undefined);
  const t = await getTranslations({ locale, namespace: 'portal' });
  if (!user) return <div className="container portal-content">
    <section className="portal-hero" aria-labelledby="portal-heading">
      <h1 id="portal-heading">{t(section === 'profile' ? 'accountSettings' : 'dashboard')}</h1>
      <div role="status">
        <p>{t('accessUnavailable')}</p>
        <p>{t('profileUnavailable')}</p>
      </div>
    </section>
  </div>;
  return <Suspense fallback={<p className="container portal-loading" role="status">{t('loadingPortal')}</p>}>
    <PortalContent locale={locale} section={section} languageSaved={languageSaved} user={user} t={t} />
  </Suspense>;
}

async function PortalContent({ locale, section, languageSaved, user, t }: PortalProps & {
  user: NonNullable<Awaited<ReturnType<typeof requireUser>>>; t: Awaited<ReturnType<typeof getTranslations<'portal'>>>;
}) {
  const [profileResult, permissionsResult] = await Promise.allSettled([getCurrentProfile(), getCurrentPermissions()]);
  const profile = profileResult.status === 'fulfilled' ? profileResult.value : null;
  const permissions = permissionsResult.status === 'fulfilled' ? permissionsResult.value : [];
  const name = profile?.display_name?.trim() || null;
  const roles = Object.entries(roleGrants).filter(([, permission]) => permissions.includes(permission));
  const canAccessAdmin = permissions.includes('admin.access');
  const settings = section === 'profile';
  const profileNotice = !profile && <p className="muted">{t(profileResult.status === 'rejected' ? 'profileUnavailable' : 'profileMissing')}</p>;
  const registered = Date.parse(user.created_at);
  const roleAccess = roles.length > 0 ? <ul className="portal-roles">
    {roles.map(([role]) => <li key={role}>{t(`roles.${role}`)}</li>)}
  </ul> : <p className="muted">{t(permissionsResult.status === 'rejected' ? 'accessUnavailable' : 'noRoles')}</p>;
  const navigation = <nav className="portal-nav" aria-label={t('navigation')}>
    <Link className="portal-nav-link" href={localPath(locale, '/account')} aria-current={settings ? undefined : 'page'} prefetch={false}>
      <LayoutDashboard size={18} aria-hidden="true" />{t('dashboard')}
    </Link>
    <Link className="portal-nav-link" href={localPath(locale, '/account/profile')} aria-current={settings ? 'page' : undefined} prefetch={false}>
      <Settings size={18} aria-hidden="true" />{t('accountSettings')}
    </Link>
    {modules.map(({ label, path, icon: Icon }) => <Link key={path} className="portal-nav-link" href={localPath(locale, path)}>
      <Icon size={18} aria-hidden="true" />{t(label)}
    </Link>)}
    {canAccessAdmin && <Link className="portal-nav-link portal-admin" href={localPath(locale, '/admin')} prefetch={false}>
      <ShieldCheck size={18} aria-hidden="true" />{t('admin')}
    </Link>}
  </nav>;

  return <div className="container portal">
    <aside className="portal-sidebar">{navigation}</aside>
    <div className="portal-content">
      <div className="portal-toolbar">
        <MobilePortalNav>{navigation}</MobilePortalNav>
        <AccountDropdown locale={locale} name={name} email={user.email} />
      </div>
      <section className="portal-hero" aria-labelledby="portal-heading">
        <h1 id="portal-heading">{t(settings ? 'accountSettings' : 'dashboard')}</h1>
        {!settings && <p>{name ? t('welcomeName', { name }) : t('welcome')}</p>}
      </section>
      {!settings && <Suspense fallback={<p role="status">{t('loadingPortal')}</p>}><MemberResearch locale={locale}/></Suspense>}
      <div className={settings ? 'portal-details portal-settings' : 'portal-details'}>
        <section className="portal-card" id="member-profile" tabIndex={-1} aria-labelledby="member-profile-title">
          <div className="portal-profile-heading">
            <MemberAvatar name={name} email={user.email} /><h2 id="member-profile-title">{t('profile')}</h2>
          </div>
          <dl className="portal-profile">
            <div><dt>{t('email')}</dt><dd>{user.email}</dd></div>
            {settings && Number.isFinite(registered) && <div><dt>{t('registered')}</dt><dd>
              <time dateTime={user.created_at}>{new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'Asia/Ho_Chi_Minh' }).format(registered)}</time>
            </dd></div>}
            {profile && !settings && <>
              <div><dt>{t('displayName')}</dt><dd>{name ?? t('notSet')}</dd></div>
              <div><dt>{t('profileLanguage')}</dt><dd>{new Intl.DisplayNames(locale, { type: 'language' }).of(profile.locale)}</dd></div>
            </>}
          </dl>
          {profileNotice}
          {settings && profile && <DisplayNameSettings locale={locale} name={name} />}
        </section>
        <section className="portal-card" aria-labelledby="member-access-title">
          <h2 id="member-access-title">{t('roleAccess')}</h2>
          {roleAccess}
        </section>
        {settings && <>
          <section className="portal-card" aria-labelledby="portal-preferences-title">
            <h2 id="portal-preferences-title">{t('preferences')}</h2>
            {profile && <LanguageSettings locale={locale} preferred={profile.locale} saved={!!languageSaved && profile.locale === locale} />}
            <ThemeSettings />
          </section>
          <section className="portal-card" aria-labelledby="portal-password-title">
            <h2 id="portal-password-title">{t('passwordSettings')}</h2>
            <AuthForm locale={locale} operation="change" />
          </section>
        </>}
      </div>
      {!settings && <section className="portal-modules" aria-labelledby="portal-modules-title">
        <h2 id="portal-modules-title">{t('explore')}</h2>
        <div className="portal-details">
          {modules.map(({ label, description, path, icon: Icon }) => <Link key={path} className="portal-card portal-module" href={localPath(locale, path)}>
            <span className="portal-module-icon"><Icon size={22} aria-hidden="true" /></span>
            <div><h3>{t(label)}</h3><p className="muted">{t(description)}</p></div>
            <ArrowUpRight className="portal-module-arrow" size={18} aria-hidden="true" />
          </Link>)}
        </div>
      </section>}
    </div>
  </div>;
}
