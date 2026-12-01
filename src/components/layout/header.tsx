'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { ChevronDown, Globe2, GraduationCap, Menu, Moon, Sun, UserRound, X } from 'lucide-react';
import { localPath, locales, type Locale } from '@/i18n/config';

export function Wordmark({ locale }: { locale: Locale }) {
  return <Link href={localPath(locale)} className="wordmark" aria-label="China Entrance Pro">
    <span className="wordmark-icon"><GraduationCap size={29} strokeWidth={1.8} aria-hidden="true" /></span>
    <span className="wordmark-text"><strong>CEP</strong><span>CHINA ENTRANCE PRO</span></span>
  </Link>;
}

export function Header() {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const { setTheme, resolvedTheme } = useTheme();
  const [authenticated, setAuthenticated] = useState(false);
  const [mobile, setMobile] = useState(false);
  const home = localPath(locale);
  const schools = localPath(locale, '/schools');
  const learning = localPath(locale, '/learning');
  const onHome = pathname === home || pathname === home.slice(0, -1);
  const onSchools = pathname.startsWith(schools) || pathname === schools.slice(0, -1);
  const onLearning = pathname === learning || pathname === learning.slice(0, -1);

  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (pending) return;
      pending = true;
      try {
        const response = await fetch('/api/auth/session/', { cache: 'no-store', signal: controller.signal });
        if (!controller.signal.aborted) setAuthenticated(response.ok);
      } catch {
        if (!controller.signal.aborted) setAuthenticated(false);
      } finally {
        pending = false;
      }
    }
    void refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, [pathname]);

  function closeNavigation() {
    setMobile(false);
  }

  return (
    <header className="site-header">
      <a href="#main-content" className="skip-link">{t('skip')}</a>
      <div className="container header-inner">
        <Wordmark locale={locale} />
        <nav id="site-navigation" className={mobile ? 'site-nav is-open' : 'site-nav'} aria-label={t('menu')}
          onKeyDown={(event) => { if (event.key === 'Escape') { closeNavigation(); } }}>
          <Link href={home} aria-current={onHome ? 'page' : undefined} onClick={closeNavigation}>{t('home')}</Link>
          <a href={home + '#du-hoc'} aria-current={onSchools ? 'location' : undefined} onClick={closeNavigation}>{t('studyAbroadNav')}</a>
          <a href={home + '#hoc-tap'} aria-current={onLearning ? 'location' : undefined} onClick={closeNavigation}>{t('learningNav')}</a>
          <a href={home + '#cam-nang'} onClick={closeNavigation}>{t('guides')}</a>
          <a href={home + '#cong-dong'} onClick={closeNavigation}>{t('community')}</a>
        </nav>
        <div className="header-actions">
          <label className="language-control" title={t('language')}>
            <Globe2 size={17} aria-hidden="true" />
            <select aria-label={t('language')} value={locale} onChange={(event) => {
              const suffix = window.location.pathname.replace(/^\/[^/]+/, '') || '/';
              router.push('/' + event.target.value + suffix + window.location.search + window.location.hash);
            }}>
              {locales.map((item) => <option key={item} value={item}>{item === 'zh-cn' ? '中文' : item.toUpperCase()}</option>)}
            </select>
            <ChevronDown size={12} aria-hidden="true" />
          </label>
          <button type="button" className="icon-button theme-button" aria-label={t('theme')} title={t('theme')}
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
            <Moon className="theme-moon" size={19} /><Sun className="theme-sun" size={19} />
          </button>
          <Link className="button login-button" prefetch={false} href={localPath(locale, authenticated ? '/account' : '/login')}>
            <UserRound size={17} aria-hidden="true" />{t(authenticated ? 'auth.account' : 'login')}
          </Link>
          <button type="button" className="icon-button mobile-toggle" aria-label={t('menu')}
            aria-expanded={mobile} aria-controls="site-navigation" onClick={() => setMobile(!mobile)}>
            {mobile ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}
