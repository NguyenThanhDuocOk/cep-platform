import type { ReactNode } from 'react';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronRight, ChevronUp } from 'lucide-react';
import { localPath, type Locale } from '@/i18n/config';
import { Header, Wordmark } from './header';
import { SiteProviders } from './site-providers';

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

export async function PublicLayout({ children, locale }: { children: ReactNode; locale: Locale }) {
  const t = await getTranslations({ locale });
  const home = localPath(locale);
  const footer = <footer className="site-footer">
        <div className="container">
          <div className="footer-main">
            <Wordmark locale={locale} />
            <nav aria-label={t('resources')} className="footer-nav"><ul>
              <li><Link href={home}>{t('home')}</Link></li>
              <li><Link href={home + '#du-hoc'}>{t('studyAbroadNav')}</Link></li>
              <li><Link href={localPath(locale, '/learning')}>{t('learningNav')}</Link></li>
              <li><a href={home + '#cam-nang'}>{t('guides')}</a></li>
              <li><a href={home + '#cong-dong'}>{t('community')}</a></li>
            </ul></nav>
            <a href="#page-top" className="icon-button top-button" aria-label={t('top')} title={t('top')}><ChevronUp size={20} /></a>
          </div>
          <div className="footer-end"><span>© {new Date().getFullYear()} China Entrance Pro</span><span>{t('prototype')}</span></div>
        </div>
  </footer>;
  return <SiteProviders publicHeader={<Header />} publicFooter={footer}>{children}</SiteProviders>;
}
