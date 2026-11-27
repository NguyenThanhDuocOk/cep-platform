import type { ReactNode } from 'react';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronRight, ChevronUp } from 'lucide-react';
import { localPath, type Locale } from '@/i18n/config';
import { Header, Wordmark } from './header';

export async function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  const t = await getTranslations();
  const locale = await getLocale() as Locale;
  return (
    <nav className="breadcrumb" aria-label={t('breadcrumbs')}>
      <ol>
        <li><Link href={localPath(locale)}>{t('home')}</Link></li>
        {items.map((item) => <li key={item.label}><ChevronRight size={14} aria-hidden="true" />{item.href
          ? <Link href={item.href}>{item.label}</Link>
          : <span aria-current="page">{item.label}</span>}</li>)}
      </ol>
    </nav>
  );
}

export async function PublicLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations();
  const locale = await getLocale() as Locale;
  const home = localPath(locale);
  return (
    <div className="page-frame" id="page-top">
      <Header />
      <main id="main-content" tabIndex={-1}>{children}</main>
      <footer className="site-footer">
        <div className="container">
          <div className="footer-main">
            <Wordmark locale={locale} />
            <nav aria-label={t('resources')} className="footer-nav"><ul>
              <li><Link href={localPath(locale, '/schools')}>{t('schools')}</Link></li>
              <li><a href={home + '#hoc-bong'}>{t('scholarships')}</a></li>
              <li><a href={home + '#nganh-hoc'}>{t('majors')}</a></li>
              <li><a href={home + '#cam-nang'}>{t('guides')}</a></li>
              <li><a href={home + '#hanh-trinh'}>{t('journey')}</a></li>
              <li><a href={home + '#cong-dong'}>{t('community')}</a></li>
            </ul></nav>
            <a href="#page-top" className="icon-button top-button" aria-label={t('top')} title={t('top')}><ChevronUp size={20} /></a>
          </div>
          <div className="footer-end"><span>© {new Date().getFullYear()} China Entrance Pro</span><span>{t('prototype')}</span></div>
        </div>
      </footer>
    </div>
  );
}
