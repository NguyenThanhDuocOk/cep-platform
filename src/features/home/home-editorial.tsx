import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BookOpen, Flag, GraduationCap, Users, type LucideIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ConsultationCTA } from '@/components/shared/consultation-cta';
import { localPath, type Locale } from '@/i18n/config';
import { getFeatured, list } from '@/features/universities/repository';
import { catalogOptions } from '@/features/universities/catalog';
import { coverPath } from '@/features/universities/search';
import { SchoolSearch } from '@/features/universities/school-search';

export async function UniversityWikiSection({ locale }: { locale: Locale }) {
  const t = await getTranslations();
  return <section className="university-wiki" id="du-hoc" aria-labelledby="wiki-heading">
    <div className="wiki-banner">
      <div className="wiki-photo">
        <Image src="/images/hero-campus.webp" alt={t('imageSample')} fill sizes="(max-width: 759px) 96vw, 60vw" />
      </div>
      <div className="wiki-banner-content">
        <h2 id="wiki-heading"><GraduationCap size={29} aria-hidden="true" />CEP University Wiki</h2>
        <p className="wiki-headline">{t('wikiHeadline')}</p>
        <p className="wiki-description">{t('wikiDescription')}</p>
      </div>
    </div>
    <div className="wiki-search" id="tim-truong">
      <SchoolSearch options={catalogOptions(await list())} />
      <Link id="hoc-bong" className="wiki-filter-link text-link" href={localPath(locale, '/schools') + '?filters=advanced'}>
        {t('wikiMoreFilters')}<ArrowRight size={14} aria-hidden="true" />
      </Link>
    </div>
    <FeaturedUniversities locale={locale} />
  </section>;
}

async function FeaturedUniversities({ locale }: { locale: Locale }) {
  const t = await getTranslations();
  const schools = await getFeatured();
  const [featured] = schools;
  const schoolsPath = localPath(locale, '/schools');
  const schoolHref = (slug: string) => localPath(locale, '/schools/' + slug);

  return <section className="editorial-featured" aria-labelledby="featured-schools">
    <div className="editorial-section-heading">
      <h2 id="featured-schools">{t('featured')}</h2>
      <Link className="text-link" href={schoolsPath}>{t('editorialViewAll')} <ArrowRight size={19} aria-hidden="true" /></Link>
    </div>
    {featured ? <div className="featured-split">
      <Link className="featured-photo" href={schoolHref(featured.slug)} aria-label={featured.name[locale]}>
        <Image src={featured.wideCover ?? coverPath(featured)} alt="" fill sizes="(max-width: 759px) 100vw, 57vw" />
        <span className="editorial-photo-note"><strong>{featured.name[locale]}</strong>{(featured.illustrative || !featured.coverUrl) && <small>{t('imageSample')}</small>}</span>
      </Link>
      <ul className="featured-list">
        {schools.map((school) => <li key={school.slug}>
          <Link href={schoolHref(school.slug)}>
            <span className="featured-thumb"><Image src={coverPath(school)} alt="" fill sizes="112px" /></span>
            <span>{school.name[locale]}</span>
            <ArrowRight size={19} aria-hidden="true" />
          </Link>
        </li>)}
      </ul>
    </div> : <div className="empty-state">{t('empty')}</div>}
  </section>;
}

export async function ResourceTiles() {
  const t = await getTranslations();
  function shortcut(id: string, title: string, intro: string, Icon: LucideIcon) {
    return <a className="service-tile" href={'#' + id}>
      <Icon className="service-icon" aria-hidden="true" />
      <span className="service-content"><strong>{title}</strong><span>{intro}</span></span>
      <span className="editorial-arrow"><ArrowRight size={13} aria-hidden="true" /></span>
    </a>;
  }

  return <section className="editorial-services" id="tai-nguyen" aria-label={t('resources')}>
    {shortcut('cam-nang', t('editorialGuides'), t('guideShortcutIntro'), BookOpen)}
    {shortcut('hanh-trinh', t('studyJourney'), t('journeyShortcutIntro'), Flag)}
    <ConsultationCTA editorial />
    {shortcut('cong-dong', t('editorialCommunity'), t('editorialCommunityIntro'), Users)}
  </section>;
}
