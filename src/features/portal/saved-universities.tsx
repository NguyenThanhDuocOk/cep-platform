'use client';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { localPath, type Locale } from '@/i18n/config';
import { useSite } from '@/components/layout/site-providers';
import { SchoolActions } from '@/features/universities/school-actions';
import { schoolLabel, degrees, type University } from '@/features/universities/catalog';
import { tuitionSummary } from '@/features/universities/tuition';
import './research.css';

export function SavedUniversities({ locale, schools }: { locale: Locale; schools: University[] }) {
  const t = useTranslations('wikiV1'),
    ux = useTranslations('wikiUx'),
    common = useTranslations();
  const { favorites, recent, savedUnavailable, compared, openPreview, saving } = useSite();
  const saved = schools.filter((school) => favorites.includes(school.slug));
  const viewed = recent.flatMap((slug) => schools.find((school) => school.slug === slug) ?? []).slice(0, 6);
  const resume = viewed[0];
  return (
    <section id="member-saved" className="portal-card research-workspace">
      <div className="research-heading">
        <div>
          <h2>{t('savedUniversities')}</h2>
          <p className="muted">{ux('savedCount', { count: saved.length })}</p>
        </div>
        <button
          type="button"
          className="button button-outline"
          disabled={compared.length < 2}
          onClick={() => openPreview('compare')}
        >
          {common('compare')} ({compared.length}/3)
        </button>
      </div>
      {resume && (
        <div className="research-resume">
          <div>
            <small>{ux('research')}</small>
            <strong>{resume.name[locale]}</strong>
          </div>
          <Link className="button button-primary" href={localPath(locale, '/schools/' + resume.slug)}>
            {ux('resume')}
          </Link>
        </div>
      )}
      {savedUnavailable ? (
        <p role="status" className="data-callout">
          {t('savedFailed')}
        </p>
      ) : saved.length ? (
        <ul className="research-list">
          {saved.map((school) => {
            const fee = tuitionSummary(school, locale);
            return (
              <li key={school.slug}>
                <div>
                  <h3>
                    <Link href={localPath(locale, '/schools/' + school.slug)}>{school.name[locale]}</Link>
                  </h3>
                  <p className="muted">
                    {schoolLabel(school, 'city', school.city)[locale]} ·{' '}
                    {school.degree.map((key) => degrees[key][locale]).join(', ')}
                  </p>
                  <small>
                    {fee
                      ? (fee.text || ux('costLevels', { count: fee.rates })) +
                        (fee.period ? ' / ' + common('period_' + fee.period) : '')
                      : ux('noTuition')}
                  </small>
                </div>
                <div className="research-actions">
                  <SchoolActions slug={school.slug} variant="both" />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="research-empty">
          <p>{saving ? common('loading') : ux('savedEmpty')}</p>
          <Link className="button button-primary" href={localPath(locale, '/schools')}>
            {ux('browse')}
          </Link>
        </div>
      )}
      <div className="research-links">
        <Link className="text-link" href={localPath(locale, '/schools') + '?saved=1'}>
          {t('openSaved')}
        </Link>
        <Link className="text-link" href={localPath(locale, '/schools')}>
          {ux('chooseCompare')}
        </Link>
      </div>
      {viewed.length > 0 && (
        <div className="research-recent">
          <h3>{ux('recent')}</h3>
          <ul>
            {viewed.map((school) => (
              <li key={school.slug}>
                <Link href={localPath(locale, '/schools/' + school.slug)}>
                  {school.name[locale]} <span aria-hidden="true">↗</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
