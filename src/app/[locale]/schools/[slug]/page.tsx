import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { isLocale } from '@/i18n/config';
import { findUniversity, listUniversities } from '@/features/universities/repository';
import { SchoolDetail } from '@/features/universities/school-detail';

type Props = { params: Promise<{ locale: string; slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return listUniversities().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const school = findUniversity(slug);
  if (!isLocale(locale) || !school) notFound();
  const t = await getTranslations({ locale });
  const title = school.name[locale];
  const description = locale === 'vi' ? school.description : t('schoolIntroBlurb');
  return { title, description, openGraph: { title, description, siteName: 'China Entrance Pro', type: 'website' } };
}

export default async function Detail({ params }: Props) {
  const { locale, slug } = await params;
  const school = findUniversity(slug);
  if (!isLocale(locale) || !school) notFound();
  setRequestLocale(locale);
  const candidates = listUniversities().filter((item) => item.slug !== slug);
  const related = [...candidates.filter((item) => item.city === school.city), ...candidates.filter((item) => item.city !== school.city)].slice(0, 3);
  return <SchoolDetail school={school} related={related} locale={locale} />;
}
