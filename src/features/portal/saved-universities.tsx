'use client';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { localPath, type Locale } from '@/i18n/config';
import { useSite } from '@/components/layout/site-providers';
import { SchoolGrid } from '@/features/universities/school-card';
import type { University } from '@/features/universities/catalog';
export function SavedUniversities({ locale, schools }: { locale: Locale; schools: University[] }) {
  const t = useTranslations('wikiV1');
  const { favorites, recent, savedUnavailable } = useSite();
  const saved = schools.filter((school) => favorites.includes(school.slug));
  const viewed = recent.flatMap((slug) => schools.find((school) => school.slug === slug) ?? []);
  return (
    <section id="member-saved" className="portal-card">
      <h2>{t('savedUniversities')}</h2>
      {savedUnavailable ? (
        <p role="status">{t('savedFailed')}</p>
      ) : saved.length ? (
        <SchoolGrid schools={saved} locale={locale} />
      ) : (
        <p className="muted">{t('noSavedUniversities')}</p>
      )}
      <div className="admin-quick-actions">
        <Link className="button button-outline" href={localPath(locale, '/schools') + '?saved=1'}>
          {t('openSaved')}
        </Link>
        <Link className="button button-outline" href={localPath(locale, '/schools')}>
          {t('chooseCompare')}
        </Link>
      </div>
      {viewed.length > 0 && (
        <>
          <h3>{t('recentResearch')}</h3>
          <SchoolGrid schools={viewed.slice(0, 6)} locale={locale} />
        </>
      )}
    </section>
  );
}
