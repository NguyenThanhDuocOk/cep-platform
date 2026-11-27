import { Suspense } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { Landmark } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Breadcrumb } from '@/components/layout/public-layout';
import { SchoolListing } from '@/features/universities/school-listing';
import { listUniversities } from '@/features/universities/repository';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale });
  return { title: t('listingTitle'), description: t('listingIntro') };
}

export default async function Schools({ params }: Props) {
  setRequestLocale((await params).locale);
  const t = await getTranslations();
  return <>
    <section className="directory-hero">
      <Image src="/images/hero-campus.webp" alt="" fill sizes="100vw" preload />
      <div className="container directory-hero-inner">
        <Breadcrumb items={[{ label: t('schools') }]} />
        <div className="eyebrow"><Landmark size={17} />{t('wiki')}</div>
        <h1>{t('listingTitle')}</h1>
        <p>{t('listingIntro')}</p>
      </div>
      <span className="directory-image-credit">{t('imageSample')}</span>
    </section>
    <Suspense fallback={<div className="container loading-panel" role="status">{t('loading')}</div>}>
      <SchoolListing schools={listUniversities()} />
    </Suspense>
  </>;
}
