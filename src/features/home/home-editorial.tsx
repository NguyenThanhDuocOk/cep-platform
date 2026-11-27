import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ConsultationCTA } from '@/components/shared/consultation-cta';
import { localPath, type Locale } from '@/i18n/config';
import { cities } from '@/features/universities/catalog';
import { listUniversities } from '@/features/universities/repository';
import { coverPath } from '@/features/universities/search';

const imageRoot = '/images/editorial/';

export async function HomeTopics() {
  const t = await getTranslations();
  const topics = [
    { heading: 'editorialScholarships', id: 'hoc-bong', image: 'books.webp', number: '01' },
    { heading: 'editorialMajors', id: 'nganh-hoc', image: 'library.webp', number: '02' },
  ] as const;

  return <div className="editorial-topics">
    {topics.map(({ heading, id, image, number }) => (
      <a href={'#' + id} key={id} className="editorial-topic">
        <div className="topic-content">
          <span className="editorial-number" aria-hidden="true">{number}</span>
          <h2>{t(heading)}</h2>
          <span className="editorial-arrow"><ArrowRight size={19} aria-hidden="true" /></span>
        </div>
        <div className="topic-photo">
          <Image src={imageRoot + image} alt="" fill sizes="(max-width: 759px) 45vw, 26vw" />
        </div>
      </a>
    ))}
  </div>;
}

export async function FeaturedUniversities({ locale }: { locale: Locale }) {
  const t = await getTranslations();
  const schools = listUniversities().slice(0, 3);
  const [featured] = schools;
  const schoolsPath = localPath(locale, '/schools');
  const schoolHref = (slug: string) => localPath(locale, '/schools/' + slug);

  return <section className="editorial-featured" aria-labelledby="featured-schools">
    <div className="editorial-section-heading">
      <h2 id="featured-schools">{t('featured')}</h2>
      <Link className="text-link" href={schoolsPath}>{t('editorialViewAll')} <ArrowRight size={19} aria-hidden="true" /></Link>
    </div>
    <div className="featured-split">
      <Link className="featured-photo" href={schoolHref(featured.slug)} aria-label={featured.name[locale]}>
        <Image src={featured.wideCover ?? coverPath(featured)} alt="" fill sizes="(max-width: 759px) 100vw, 57vw" />
        <span className="editorial-photo-note">{t('imageSample')}</span>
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
    </div>
  </section>;
}

export async function StudyDestinations({ locale }: { locale: Locale }) {
  const t = await getTranslations();
  const schoolPath = localPath(locale, '/schools');
  const destinations = ['beijing', 'shanghai', 'hangzhou'] as const;

  return <section className="editorial-destinations" id="thanh-pho" aria-labelledby="study-destinations">
    <div className="destinations-heading">
      <span className="editorial-number" aria-hidden="true">03</span>
      <h2 id="study-destinations">{t('editorialCities')}</h2>
    </div>
    <div className="destination-strip">
      {destinations.map((key) => (
        <Link className="destination-tile" href={schoolPath + '?city=' + key} key={key}>
          <Image src={imageRoot + key + '.webp'} alt="" fill sizes="(max-width: 479px) 65vw, 25vw" />
          <span><MapPin size={17} aria-hidden="true" />{cities[key][locale]}</span>
        </Link>
      ))}
    </div>
    <p className="sr-only">{t('editorialDestinationImages')}</p>
  </section>;
}

export async function ResourceTiles() {
  const t = await getTranslations();
  const resources = [
    { title: 'editorialGuides', id: 'cam-nang', image: 'notes.webp' },
    { title: 'editorialJourney', id: 'hanh-trinh', image: 'stairs.webp' },
  ] as const;

  return <section className="editorial-services" id="tai-nguyen" aria-label={t('resources')}>
    {resources.map(({ title, id, image }) => (
      <a className="service-tile service-photo-tile" href={'#' + id} key={id}>
        <div className="service-content">
          <h2>{t(title)}</h2>
          <span className="editorial-arrow"><ArrowRight size={16} aria-hidden="true" /></span>
        </div>
        <div className="service-photo"><Image src={imageRoot + image} alt="" fill sizes="(max-width: 759px) 48vw, 25vw" /></div>
      </a>
    ))}
    <ConsultationCTA editorial />
    <a className="service-tile service-community" href="#cong-dong">
      <div className="service-content">
        <h2>{t('editorialCommunity')}</h2>
        <p>{t('editorialCommunityIntro')}</p>
      </div>
      <Image src="/branding/long-long.jpg" alt="Long Long" width={1122} height={1402} sizes="130px" />
    </a>
  </section>;
}
