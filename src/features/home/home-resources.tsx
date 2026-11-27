import Link from 'next/link';
import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { BookOpen, Calculator, ClipboardList, Compass, FileCheck2, FileText, Flag, GraduationCap, HandHeart, Landmark, Languages, Laptop, Microscope, Stethoscope, X } from 'lucide-react';
import { SectionHeader } from '@/components/ui/section-header';
import { majors, scholarships } from '@/features/universities/catalog';
import { localPath, type Locale } from '@/i18n/config';

const subjectIcons = { engineering: Laptop, economics: Calculator, languages: Languages, education: BookOpen, medicine: Stethoscope, science: Microscope };

function ResourcePanel({ id, title, intro, close, children }: {
  id: string; title: string; intro?: string; close: string; children: ReactNode;
}) {
  return <section className="editorial-panel" id={id} tabIndex={-1} aria-label={title}>
    <SectionHeader title={title} intro={intro}
      action={<a className="icon-button" href="#tai-nguyen" aria-label={close} title={close}><X size={20} aria-hidden="true" /></a>} />
    {children}
  </section>;
}

export async function HomeResources({ locale }: { locale: Locale }) {
  const t = await getTranslations();
  const schoolPath = localPath(locale, '/schools');
  const guides = [
    { title: 'guideFirst', body: 'guideFirstText', icon: Compass },
    { title: 'guideSecond', body: 'guideSecondText', icon: ClipboardList },
    { title: 'guideThird', body: 'guideThirdText', icon: HandHeart },
  ] as const;
  const steps = [
    { title: 'research', icon: Compass }, { title: 'choose', icon: Landmark },
    { title: 'profile', icon: ClipboardList }, { title: 'prepare', icon: FileText },
    { title: 'apply', icon: FileCheck2 }, { title: 'enroll', icon: Flag },
  ] as const;
  const close = t('close');
  return <>
    <ResourcePanel id="hoc-bong" title={t('scholarships')} intro={t('scholarshipIntro')} close={close}>
        <div className="scholarship-grid">{Object.entries(scholarships).map(([key, name]) => (
          <Link className="resource-card" href={schoolPath + '?scholarshipType=' + key} key={key}>
            <span className="resource-icon"><GraduationCap size={22} /></span>
            <h3>{name[locale]}{key === 'csc' && ' (CSC)'}</h3><p>{t('scholarOfficial')}</p>
          </Link>
        ))}</div>
    </ResourcePanel>
    <ResourcePanel id="nganh-hoc" title={t('majors')} intro={t('majorIntro')} close={close}>
      <div className="major-grid">{Object.entries(majors).map(([key, name]) => {
        const Icon = subjectIcons[key as keyof typeof subjectIcons];
        return <Link className="major-card" href={schoolPath + '?major=' + key} key={key}><Icon size={21} /><span>{name[locale]}</span></Link>;
      })}</div>
    </ResourcePanel>
    <ResourcePanel id="cam-nang" title={t('guides')} intro={t('guideIntro')} close={close}>
        <div className="guide-grid">{guides.map(({ title, body, icon: Icon }) => (
          <article className="resource-card" key={title}><span className="resource-icon"><Icon size={22} /></span><h3>{t(title)}</h3><p>{t(body)}</p></article>
        ))}</div>
    </ResourcePanel>
    <ResourcePanel id="hanh-trinh" title={t('journey')} intro={t('journeyIntro')} close={close}>
      <ol className="journey-grid">{steps.map(({ title, icon: Icon }) => <li key={title}><span className="resource-icon"><Icon size={22} /></span><span>{t(title)}</span></li>)}</ol>
    </ResourcePanel>
    <ResourcePanel id="cong-dong" title={t('editorialCommunity')} intro={t('aboutIntro')} close={close}>
      <p>{t('mentorIntro')}</p>
    </ResourcePanel>
  </>;
}
