'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { ChevronDown, Globe2, GraduationCap, Menu, Moon, Sun, UserRound, X } from 'lucide-react';
import { localPath, locales, type Locale } from '@/i18n/config';
import { useSite } from './site-providers';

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
  const { openPreview } = useSite();
  const [mobile, setMobile] = useState(false);
  const more = useRef<HTMLDetailsElement>(null);
  const home = localPath(locale);
  const schools = localPath(locale, '/schools');
  const exploreLinks = [
    { label: 'scholarships', hash: 'hoc-bong' }, { label: 'majors', hash: 'nganh-hoc' },
    { label: 'guides', hash: 'cam-nang' },
  ] as const;
  const moreLinks = [
    { label: 'cities', hash: 'thanh-pho' },
    { label: 'journey', hash: 'hanh-trinh' }, { label: 'community', hash: 'cong-dong' },
  ] as const;
  const onHome = pathname === home || pathname === home.slice(0, -1);
  const onSchools = pathname.startsWith(schools) || pathname === schools.slice(0, -1);

  function closeNavigation() {
    setMobile(false);
    if (more.current) more.current.open = false;
  }

  return (
    <header className="site-header">
      <a href="#main-content" className="skip-link">{t('skip')}</a>
      <div className="container header-inner">
        <Wordmark locale={locale} />
        <nav id="site-navigation" className={mobile ? 'site-nav is-open' : 'site-nav'} aria-label={t('menu')}
          onKeyDown={(event) => { if (event.key === 'Escape') { closeNavigation(); } }}>
          <Link className="mobile-home-link" href={home} aria-current={onHome ? 'page' : undefined} onClick={closeNavigation}>{t('home')}</Link>
          <Link href={schools} aria-current={onSchools ? 'page' : undefined} onClick={closeNavigation}>{t('schools')}</Link>
          {exploreLinks.map(({ label, hash }) => <a key={hash} href={home + '#' + hash} onClick={closeNavigation}>{t(label)}</a>)}
          <details ref={more} className="more-nav">
            <summary>{t('explore')}<ChevronDown size={15} /></summary>
            <div className="more-nav-links">
              {moreLinks.map((link) => <a key={link.hash} href={home + '#' + link.hash} onClick={closeNavigation}>{t(link.label)}</a>)}
            </div>
          </details>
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
          <button type="button" className="button login-button" onClick={() => openPreview('login')}><UserRound size={17} aria-hidden="true" />{t('login')}</button>
          <button type="button" className="icon-button mobile-toggle" aria-label={t('menu')}
            aria-expanded={mobile} aria-controls="site-navigation" onClick={() => setMobile(!mobile)}>
            {mobile ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}
