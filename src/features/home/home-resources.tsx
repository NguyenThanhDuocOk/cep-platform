import Image from 'next/image';
import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { ClipboardList, Compass, FileCheck2, FileText, Flag, HandHeart, Landmark, X } from 'lucide-react';
import { SectionHeader } from '@/components/ui/section-header';

function ResourcePanel({ id, title, intro, close, children }: {
  id: string; title: string; intro?: string; close: string; children: ReactNode;
}) {
  return <section className="editorial-panel" id={id} tabIndex={-1} aria-label={title}>
    <SectionHeader title={title} intro={intro}
      action={<a className="icon-button" href="#tai-nguyen" aria-label={close} title={close}><X size={20} aria-hidden="true" /></a>} />
    {children}
  </section>;
}

export async function HomeResources() {
  const t = await getTranslations();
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
    <ResourcePanel id="cam-nang" title={t('guides')} intro={t('guideIntro')} close={close}>
        <div className="guide-grid">{guides.map(({ title, body, icon: Icon }) => (
          <article className="resource-card" key={title}><span className="resource-icon"><Icon size={22} /></span><h3>{t(title)}</h3><p>{t(body)}</p></article>
        ))}</div>
    </ResourcePanel>
    <ResourcePanel id="hanh-trinh" title={t('journey')} intro={t('journeyIntro')} close={close}>
      <ol className="journey-grid">{steps.map(({ title, icon: Icon }) => <li key={title}><span className="resource-icon"><Icon size={22} /></span><span>{t(title)}</span></li>)}</ol>
    </ResourcePanel>
    <ResourcePanel id="cong-dong" title={t('editorialCommunity')} intro={t('aboutIntro')} close={close}>
      <div className="community-panel-content">
        <p>{t('mentorIntro')}</p>
        <Image src="/branding/long-long.jpg" alt="Long Long" width={120} height={150} />
      </div>
    </ResourcePanel>
  </>;
}
