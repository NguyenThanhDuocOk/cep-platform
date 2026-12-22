import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '@/components/layout/public-layout';
import { LearningSection, learningTracks } from '@/features/home/learning-section';
import { isLocale } from '@/i18n/config';
import '@/features/home/home-editorial.css';
import { LearnerStats, LearningOverview } from '@/features/learning/activity';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = await getTranslations({ locale });
  return { title: 'CEP Learning', description: t('learningIntro') };
}

export default async function LearningPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();

  return <div className="editorial-home">
    <div className="editorial-container editorial-body learning-page">
      <Breadcrumb items={[{ label: 'CEP Learning' }]} />
      <LearningSection locale={locale} preview />
      <LearnerStats />
      <LearningOverview locale={locale} />
      <section className="learning-programs" id="chuong-trinh" aria-labelledby="tracks-heading">
        <h2 id="tracks-heading">{t('learningTracks')}</h2>
        <div className="learning-program-grid">
          {learningTracks.map(({ id, label, icon: Icon, description }) => (
            <article key={id} id={id} tabIndex={-1}>
              <Icon size={28} aria-hidden="true" />
              <h3><Link href={`/${locale}/learning/${id}/`}>{label}</Link></h3>
              <p>{t(description)}</p>
              <Link className="button button-outline" href={`/${locale}/learning/${id}/`}>{t('study.outline')}</Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  </div>;
}
