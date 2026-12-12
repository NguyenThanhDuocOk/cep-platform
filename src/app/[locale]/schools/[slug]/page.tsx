import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { isLocale, locales, localPath } from '@/i18n/config';
import { getBySlug, list } from '@/features/universities/repository';
import { SchoolDetail } from '@/features/universities/school-detail';

type Props = { params: Promise<{ locale: string; slug: string }> };

export const dynamicParams = true;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const school = await getBySlug(slug);
  if (!isLocale(locale) || !school) notFound();
  const t = await getTranslations({ locale });
  const title = school.name[locale];
  const description = school.details?.overview[locale] || school.details?.overview.vi || t('schoolIntroBlurb');
  return { title, description,
    alternates: { canonical: localPath(locale, '/schools/' + slug),
      languages: Object.fromEntries(locales.map(language => [language, localPath(language, '/schools/' + slug)])) },
    openGraph: { title, description, siteName: 'China Entrance Pro', type: 'website' } };
}

export default async function Detail({ params }: Props) {
  const { locale, slug } = await params;
  const school = await getBySlug(slug);
  if (!isLocale(locale) || !school) notFound();
  setRequestLocale(locale);
  const candidates = (await list()).filter((item) => item.slug !== slug);
  const related = [...candidates.filter((item) => item.city === school.city), ...candidates.filter((item) => item.city !== school.city)].slice(0, 3);
  return <SchoolDetail school={school} related={related} locale={locale} />;
}
