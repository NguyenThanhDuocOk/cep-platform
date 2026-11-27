import Image from 'next/image';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { BookOpen, CalendarDays, CircleHelp, ExternalLink, Globe2, GraduationCap, Info, Landmark, MapPin } from 'lucide-react';
import { Breadcrumb } from '@/components/layout/public-layout';
import { ConsultationCTA } from '@/components/shared/consultation-cta';
import { SectionHeader } from '@/components/ui/section-header';
import { localPath, type Locale } from '@/i18n/config';
import { cities, classifications, degrees, institutionTypes, languages, majors, provinces, scholarships, type University } from './catalog';
import { CampusGallery, DetailTabs } from './detail-tabs';
import { SchoolActions } from './school-actions';
import { SchoolGrid } from './school-card';
import { coverPath } from './search';

export async function SchoolDetail({ school, related, locale }: { school: University; related: University[]; locale: Locale }) {
  const t = await getTranslations();
  const schoolPath = localPath(locale, '/schools');
  const cover = school.wideCover ?? coverPath(school);
  const verified = t('notVerified');
  const city = cities[school.city][locale];
  const province = provinces[school.province][locale];
  const location = city === province ? city : city + ', ' + province;
  const modes = school.degree.map((key) => degrees[key][locale]).join(', ');
  const heading = school.name[locale];
  const otherNames = (['vi', 'en', 'zh-cn'] as const).filter((key) => key !== locale);
  const official = school.website ? <a className="text-link external-link" href={school.website} target="_blank" rel="noreferrer">{t('official')} <ExternalLink size={15} /></a> : verified;
  const quickInfo = [
    { label: t('city'), value: location, icon: MapPin },
    { label: t('institutionType'), value: institutionTypes[school.institutionType][locale], icon: Landmark },
    { label: t('degree'), value: modes, icon: GraduationCap },
    { label: t('founded'), value: verified, icon: CalendarDays },
    { label: t('official'), value: official, icon: Globe2 },
  ];

  const sampleNotice = <p className="data-callout"><Info size={17} />{t('mockNote')}</p>;
  const noData = <div className="data-unavailable"><CircleHelp size={20} /><div><strong>{verified}</strong><p>{t('checkOfficial')}</p></div></div>;
  const tabs = [
    { key: 'overview', label: t('overview'), content: <>
      <h2>{t('introSchool')}</h2>
      {locale !== 'vi' && <p className="content-fallback">{t('contentFallback')}</p>}
      <p lang="vi">{school.description}</p>
      <h3>{t('campus')}</h3><p>{t('schoolIntroBlurb')}</p>
      <div className="tag-row">{school.major.map((key) => <Link key={key} href={schoolPath + '?major=' + key} className="tag">{majors[key][locale]}</Link>)}</div>
    </> },
    { key: 'programs', label: t('programs'), content: <>
      <h2>{t('programs')}</h2>{sampleNotice}
      <div className="table-wrap" tabIndex={0} aria-label={t('programs')}>
        <table><thead><tr>{(['major', 'degree', 'instruction', 'duration', 'cost', 'cycle'] as const).map((key) => <th scope="col" key={key}>{t(key)}</th>)}</tr></thead>
          <tbody>{school.major.map((major) => <tr key={major}>
            <th scope="row">{majors[major][locale]}</th><td>{modes}</td>
            <td>{school.instruction.map((key) => languages[key][locale]).join(', ')}</td>
            <td>—</td><td>{verified}</td><td>—</td>
          </tr>)}</tbody></table>
      </div>
    </> },
    { key: 'admission', label: t('admission'), content: <><h2>{t('admission')}</h2>{noData}</> },
    { key: 'scholarships', label: t('scholarships'), content: <>
      <h2>{t('scholarships')}</h2>{sampleNotice}
      <ul className="detail-bullet">{school.scholarshipType.map((key) => <li key={key}>{scholarships[key][locale]}</li>)}</ul>
      <p>{t('scholarOfficial')}</p>
    </> },
    { key: 'cost', label: t('cost'), content: <><h2>{t('cost')}</h2>{noData}</> },
    { key: 'housing', label: t('housing'), content: <><h2>{t('housing')}</h2>{noData}</> },
    { key: 'studentLife', label: t('studentLife'), content: <><h2>{t('studentLife')}</h2>{noData}</> },
    { key: 'documents', label: t('documents'), content: <><h2>{t('documents')}</h2>{noData}<p>{t('guideSecondText')}</p></> },
    { key: 'gallery', label: t('gallery'), content: <><h2>{t('gallery')}</h2><CampusGallery cover={cover} /></> },
    { key: 'sources', label: t('sources'), content: <>
      <h2>{t('sources')}</h2>
      <dl className="source-list">
        <div><dt>{t('official')}</dt><dd>{official}</dd></div>
        <div><dt>{t('admissionYear')}</dt><dd>{school.source.admissionYear ?? '—'}</dd></div>
        <div><dt>{t('verifiedAt')}</dt><dd>{school.source.verifiedAt ?? '—'}</dd></div>
        <div><dt>{t('sourceStatus')}</dt><dd>{t('mock')}</dd></div>
      </dl>
    </> },
  ];

  return <div className="container detail-page">
    <Breadcrumb items={[{ label: t('schools'), href: schoolPath }, { label: heading }]} />
    <section className="school-hero">
      <div className="school-cover">
        <Image src={cover} alt={t('imageSample')} fill sizes="(max-width: 1240px) 100vw, 1240px" preload />
        <span className="school-image-note">{t('imageSample')}</span>
      </div>
      <div className="school-identity">
        <span className="school-identity-logo" aria-hidden="true"><GraduationCap size={36} strokeWidth={1.6} /></span>
        <div className="school-identity-content">
          <div className="tag-row">
            {[institutionTypes[school.institutionType][locale], ...school.classification.map((tag) => classifications[tag][locale])].map((tag) => <span className="tag" key={tag}>{tag}</span>)}
          </div>
          <h1>{heading}</h1>
          <div className="other-names">{otherNames.map((key) => <span key={key} lang={key === 'zh-cn' ? 'zh-CN' : key}>{school.name[key]}</span>)}</div>
          <p className="school-location"><MapPin size={17} />{location}</p>
        </div>
        <div className="identity-actions"><SchoolActions slug={school.slug} variant="both" />{school.website && official}</div>
      </div>
    </section>
    <div className="detail-main">
      <DetailTabs tabs={tabs} />
      <aside className="quick-info">
        <h2><BookOpen size={19} />{t('quickInfo')}</h2>
        <dl>{quickInfo.map(({ label, value, icon: Icon }) => <div key={label}>
          <Icon size={17} /><div><dt>{label}</dt><dd>{value}</dd></div>
        </div>)}</dl>
      </aside>
    </div>
    <p className="data-callout detail-note"><Info size={18} />{t('dataNote')}</p>
    <section className="home-section detail-related">
      <SectionHeader title={t('related')} action={<Link className="button button-outline" href={schoolPath}>{t('viewAll')}</Link>} />
      <SchoolGrid schools={related} locale={locale} />
    </section>
    <div className="home-section"><ConsultationCTA /></div>
  </div>;
}
