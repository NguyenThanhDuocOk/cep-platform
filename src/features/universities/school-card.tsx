import Image from 'next/image';
import Link from 'next/link';
import { GraduationCap, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { schoolLabel, classifications, institutionTypes, type University } from './catalog';
import { coverPath } from './search';
import { SchoolActions } from './school-actions';
import { localPath, type Locale } from '@/i18n/config';

export function SchoolCard({ school, locale }: { school: University; locale: Locale }) {
  const t = useTranslations();
  const href = localPath(locale, '/schools/' + school.slug);
  const alternate = locale === 'zh-cn' ? school.name.en : school.name['zh-cn'];
  const overview = school.overview ?? school.details?.overview;
  const fallback = locale !== 'vi' && !overview?.[locale] && !!overview?.vi;
  return (
    <article className="school-card">
      <div className="school-card-media">
        <Link href={href} aria-label={school.name[locale]} tabIndex={-1}>
          <Image src={coverPath(school)} alt="" fill sizes="(max-width: 599px) 100vw, (max-width: 1023px) 50vw, 33vw" />
        </Link>
        {(school.illustrative || !school.coverUrl) && <span className="school-image-note">{t(school.coverUrl ? 'imageSample' : 'noImage')}</span>}
        <SchoolActions slug={school.slug} variant="favorite" />
        <span className="school-mini-logo" aria-hidden="true"><GraduationCap size={23} /></span>
      </div>
      <div className="school-card-content">
        <div className="tag-row">
          {school.classification.map((tag) => <span key={tag} className="tag">{classifications[tag][locale]}</span>)}
          {!school.classification.length && <span className="tag">{institutionTypes[school.institutionType][locale]}</span>}
        </div>
        <h3><Link href={href}>{school.name[locale]}</Link></h3>
        {alternate !== school.name[locale] && <p className="school-alternate" lang={locale === 'zh-cn' ? 'en' : 'zh-CN'}>{alternate}</p>}
        <p className="school-location"><MapPin size={15} />{schoolLabel(school, 'city', school.city)[locale]}</p>
        <p className="school-description" lang={fallback || locale === 'vi' ? 'vi' : undefined}>{overview?.[locale] || overview?.vi || t('notVerified')}</p>
        {fallback && <small className="muted">{t('contentFallback')}</small>}
        <div className="school-card-footer">
          <Link href={href} className="text-link">{t('details')}</Link>
          <SchoolActions slug={school.slug} variant="compare" />
        </div>
      </div>
    </article>
  );
}

export function SchoolGrid({ schools, locale, list = false }: { schools: readonly University[]; locale: Locale; list?: boolean }) {
  return <div className={list ? 'school-grid is-list' : 'school-grid'}>{schools.map((school) => <SchoolCard key={school.slug} school={school} locale={locale} />)}</div>;
}
