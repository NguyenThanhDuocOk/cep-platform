import { notFound } from 'next/navigation';
import { AdminScreen } from '@/features/admin/admin-screen';
import type { QueryParams } from '@/features/admin/account-data';
import { wikiSlug } from '@/features/admin/wiki-model';
import { isLocale } from '@/i18n/config';

export default async function WikiDetailPage({ params, searchParams }: {
  params: Promise<{ locale: string; slug: string }>; searchParams: Promise<QueryParams>;
}) {
  const [{ locale, slug }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale) || !wikiSlug.test(slug)) notFound();
  return <AdminScreen locale={locale} page="wiki" wikiSchool={slug} query={query} />;
}
