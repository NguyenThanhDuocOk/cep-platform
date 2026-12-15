import './wiki-ux.css';
import Image from 'next/image';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { BookOpen, CalendarDays, CircleHelp, ExternalLink, Globe2, GraduationCap, Info, Landmark, MapPin } from 'lucide-react';
import { Breadcrumb } from '@/components/layout/public-layout';
import { ConsultationCTA } from '@/components/shared/consultation-cta';
import { SectionHeader } from '@/components/ui/section-header';
import { localPath, type Locale } from '@/i18n/config';
import { classifications, degrees, institutionTypes, languages, schoolLabel, scholarships, type University, type Localized } from './catalog';
import { CampusGallery, DetailTabs } from './detail-tabs';
import { SchoolActions } from './school-actions';
import { SchoolGrid } from './school-card';
import { coverPath } from './search';
import { ResearchVisit } from './research-visit';
import { tuitionSummary } from './tuition';

export async function SchoolDetail({ school, related, locale }: { school: University; related: University[]; locale: Locale }) {
  const t = await getTranslations();
  const ux=await getTranslations('wikiUx');
  const fee=tuitionSummary(school,locale);
  const schoolPath = localPath(locale, '/schools');
  const cover = school.wideCover ?? coverPath(school);
  const verified = t('notVerified');
  const city = schoolLabel(school, 'city', school.city)[locale];
  const province = schoolLabel(school, 'province', school.province)[locale];
  const location = city === province ? city : city + ', ' + province;
  const modes = school.degree.map((key) => degrees[key][locale]).join(', ');
  const heading = school.name[locale];
  const otherNames = (['vi', 'en', 'zh-cn'] as const).filter(key => key !== locale && school.name[key] !== heading);
  const official = school.website ? <a className="text-link external-link" href={school.website} target="_blank" rel="noreferrer">{t('official')} <ExternalLink size={15} /></a> : verified;
  const quickInfo = [
    { label: t('city'), value: location, icon: MapPin },
    { label: t('institutionType'), value: institutionTypes[school.institutionType][locale], icon: Landmark },
    { label: t('degree'), value: modes || verified, icon: GraduationCap },
    ...(school.foundedYear?[{ label: t('founded'), value: school.foundedYear, icon: CalendarDays }]:[]),
    { label: t('official'), value: official, icon: Globe2 },
  ];

  const sampleNotice = school.source.status === 'sample' && <p className="data-callout"><Info size={17} />{t('mockNote')}</p>;
  const noData = <div className="data-unavailable"><CircleHelp size={20} /><div><strong>{verified}</strong><p>{t('checkOfficial')}</p><a className="text-link" href="#wiki-sources">{ux('checkSources')}</a></div></div>;
  const d = school.details;
  const loc = (value: Localized | null | undefined) => value?.[locale] || value?.vi || value?.en || value?.['zh-cn'] || verified;
  const localizedText = (value: Localized | undefined) => value?.[locale]
    ? <p className="whitespace-pre-line">{value[locale]}</p>
    : value?.vi ? <><p className="whitespace-pre-line" lang="vi">{value.vi}</p><small className="muted">{t('contentFallback')}</small></> : noData;
  const period = (value: string | null) => value ? t('period_' + value) : '';
  const amount = (cost: NonNullable<University['details']>['costs'][number]) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency: cost.currency }).format(cost.amount) + (cost.period ? ' / ' + period(cost.period) : '');
  const named = (items: { id: string; name: Localized; details: Localized | null }[] | undefined) =>
    items?.length ? <ul className="detail-bullet">{items.map(item => <li key={item.id}><strong>{loc(item.name)}</strong>{item.details && <p>{loc(item.details)}</p>}</li>)}</ul> : noData;
  const heroMedia = d?.media.find(m => m.kind === 'wide_cover') ?? d?.media.find(m => m.kind === 'cover');
  const tabs = [
    { key: 'overview', label: t('overview'), content: <>
      <h2>{t('introSchool')}</h2>{sampleNotice}
      {localizedText(d?.overview)}
      {!!d?.rankings?.length && <section>
        <h3>{t('wikiCms.section.university_rankings')}</h3>
        <dl className="source-list">{d.rankings.map(rank => {
          const source = d.sources.find(item => item.id === rank.source_id);
          return <div key={rank.id}><dt>{rank.publisher_name} · {rank.ranking_year} · {loc(rank.scope)}</dt>
            <dd>{rank.rank_value} · {t('verifiedAt')} {new Date(rank.verified_at).toLocaleDateString(locale)}
              {source && <> · <a className="text-link" href={source.url} target="_blank" rel="noreferrer">{t('sources')}</a></>}</dd>
          </div>;
        })}</dl>
      </section>}
      <div className="tag-row">{school.major.map(key => <Link key={key} href={schoolPath + '?major=' + encodeURIComponent(key)} className="tag">{schoolLabel(school, 'major', key)[locale]}</Link>)}</div>
    </> },
    { key: 'programs', label: t('programs'), content: <>
      <h2>{t('programs')}</h2>{sampleNotice}
      {d?.programs.length ? <div className="table-wrap" tabIndex={0} aria-label={t('programs')}>
        <table><thead><tr>{(['major', 'degree', 'instruction', 'duration', 'cost', 'cycle'] as const).map(key => <th scope="col" key={key}>{t(key)}</th>)}</tr></thead>
          <tbody>{d.programs.map(program => {
            const cycles = d.cycles.filter(c => c.program_id === program.id);
            const costs = d.costs.filter(c => c.cycle_id && cycles.some(cycle => cycle.id === c.cycle_id) && c.category === 'tuition');
            return <tr key={program.id}><th scope="row">{loc(program.name)}</th><td>{degrees[program.degree_code][locale]}</td>
              <td>{program.instruction_codes.map(key => languages[key][locale]).join(', ')}</td>
              <td>{program.duration_months ? program.duration_months + ' ' + t('period_month') : verified}</td>
              <td>{costs.map(amount).join(' / ') || verified}</td><td>{cycles.map(c => loc(c.label)).join(', ') || verified}</td></tr>;
          })}</tbody></table>
      </div> : noData}
    </> },
    { key: 'admission', label: t('admission'), content: <><h2>{t('admission')}</h2>{d?.cycles.length ? d.cycles.map(cycle => <div key={cycle.id}>
      <h3>{loc(cycle.label)} ({cycle.admission_year})</h3>
      <p>{cycle.opens_on ?? '—'} – {cycle.closes_on ?? '—'}</p>
      {d.requirements.some(r => r.cycle_id === cycle.id) ? <ul className="detail-bullet">{d.requirements.filter(r => r.cycle_id === cycle.id).map(r => <li key={r.id}>{loc(r.requirement)}</li>)}</ul> : noData}
    </div>) : noData}</> },
    { key: 'scholarships', label: t('scholarships'), content: <><h2>{t('scholarships')}</h2>{sampleNotice}
      {d?.scholarships.length ? <ul className="detail-bullet">{d.scholarships.map(item => <li key={item.id}><strong>{loc(item.name)}</strong> · {scholarships[item.type_code][locale]}{item.details && <p>{loc(item.details)}</p>}</li>)}</ul> : noData}
    </> },
    { key: 'cost', label: t('cost'), content: <><h2>{t('cost')}</h2>{d?.costs.length ? <dl className="source-list">{d.costs.map(c => <div key={c.id}><dt>{loc(c.label)}</dt><dd>{amount(c)}</dd></div>)}</dl> : noData}</> },
    { key: 'housing', label: t('housing'), content: <><h2>{t('housing')}</h2>{named(d?.housing)}</> },
    { key: 'studentLife', label: t('studentLife'), content: <><h2>{t('studentLife')}</h2>{localizedText(d?.studentLife)}</> },
    { key: 'documents', label: t('documents'), content: <><h2>{t('documents')}</h2>{named(d?.documents)}</> },
    { key: 'gallery', label: t('gallery'), content: <><h2>{t('gallery')}</h2>{d?.media.length ? d.media.map(m => <div key={m.id}>
      <CampusGallery cover={m.asset_url} alt={m.alt_text?.[locale] || heading} illustrative={m.is_illustrative} />
      {m.attribution && <p className="muted">{m.attribution}{m.usage_rights && <> · {t('wikiCms.option.' + m.usage_rights)}</>}</p>}
    </div>) : noData}</> },
    { key: 'sources', label: t('sources'), content: <>
      <h2>{t('sources')}</h2>{sampleNotice}
      <dl className="source-list">
        <div><dt>{t('official')}</dt><dd>{official}</dd></div>
        <div><dt>{t('sourceStatus')}</dt><dd>{school.source.status === 'sample' ? t('mock') : t('published')}</dd></div>
      </dl>
      {d?.sources.length ? d.sources.map(source => <dl key={source.id} className="source-list">
        <div><dt>{t('sources')}</dt><dd><a className="text-link" href={source.url} target="_blank" rel="noreferrer">{source.title?.[locale] || source.url}</a></dd></div>
        <div><dt>{t('admissionYear')}</dt><dd>{source.applicable_year ?? '—'}</dd></div>
        <div><dt>{t('verifiedAt')}</dt><dd>{source.verified_at ? new Date(source.verified_at).toLocaleDateString(locale) : verified}</dd></div>
      </dl>) : noData}
    </> },
  ];
  return <div className="container detail-page">
    <ResearchVisit slug={school.slug}/>
    <Breadcrumb items={[{ label: t('schools'), href: schoolPath }, { label: heading }]} />
    <section className="school-hero">
      <div className="school-cover">
        <Image src={cover} alt={heroMedia?.is_illustrative || !heroMedia ? t('imageSample') : heroMedia.alt_text?.[locale] || heading} fill sizes="(max-width: 1240px) 100vw, 1240px" preload />
        {(heroMedia?.is_illustrative || !heroMedia) && <span className="school-image-note">{t('imageSample')}</span>}
      </div>
      <div className="school-identity">
        <span className="school-identity-logo" aria-hidden="true">{school.logoUrl
          ? <Image src={school.logoUrl} alt="" width={56} height={56} /> : <GraduationCap size={36} strokeWidth={1.6} />}</span>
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
    <nav className="school-research-facts" aria-label={t('quickInfo')}>
      <a href="#wiki-cost"><span>{ux('tuition')}</span><strong>{fee?(fee.text?fee.text+(fee.period?' / '+t('period_'+fee.period):''):ux('costLevels',{count:fee.rates})):ux('noTuition')}</strong></a>
      <a href="#wiki-scholarships"><span>{t('scholarships')}</span><strong>{ux(school.scholarshipType.length?'scholarshipAvailable':'scholarshipMissing')}</strong></a>
      <a href="#wiki-admission"><span>{ux('admission')}</span><strong>{ux('viewRequirements')}</strong></a>
      <a href="#wiki-programs"><span>{t('programs')}</span><strong>{school.programCount?ux('programCount',{count:school.programCount}):verified}</strong></a>
    </nav>
    <div className="detail-main">
      <DetailTabs tabs={tabs} />
      <aside className="quick-info">
        <h2><BookOpen size={19} />{t('quickInfo')}</h2>
        <dl>{quickInfo.map(({ label, value, icon: Icon }) => <div key={label}>
          <Icon size={17} /><div><dt>{label}</dt><dd>{value}</dd></div>
        </div>)}</dl>
      </aside>
    </div>
    {school.source.status === 'sample' && <p className="data-callout detail-note"><Info size={18} />{t('dataNote')}</p>}
    <section className="home-section detail-related">
      <SectionHeader title={t('related')} action={<Link className="button button-outline" href={schoolPath}>{t('viewAll')}</Link>} />
      <SchoolGrid schools={related} locale={locale} />
    </section>
    <div className="home-section"><ConsultationCTA /></div>
  </div>;
}
