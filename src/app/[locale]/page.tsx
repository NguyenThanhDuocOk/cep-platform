import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { HomeResources } from '@/features/home/home-resources';
import { ResourceTiles, UniversityWikiSection } from '@/features/home/home-editorial';
import { LearningSection } from '@/features/home/learning-section';
import { isLocale } from '@/i18n/config';
import '@/features/home/home-editorial.css';

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  return <div className="editorial-home">
    <section className="editorial-hero">
      <div className="editorial-hero-photo">
        <Image src="/images/editorial/students.webp" alt={t('editorialHeroImage')} fill preload
          sizes="(max-width: 759px) 100vw, 73vw" />
      </div>
      <div className="editorial-container">
        <div className="editorial-hero-copy">
          <h1>{t.rich('editorialHeadline', { line: (value) => <span>{value}</span> })}</h1>
          <p>{t('editorialIntro')}</p>
          <a className="button editorial-cta" href="#du-hoc">{t('startExploring')}<ArrowRight size={18} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
    <div className="editorial-container editorial-body">
      <UniversityWikiSection locale={locale} />
      <LearningSection locale={locale} />
      <ResourceTiles />
      <HomeResources />
    </div>
  </div>;
}
