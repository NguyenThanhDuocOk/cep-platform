import { notFound } from 'next/navigation';
import { AdminScreen } from '@/features/admin/admin-screen';
import type { QueryParams } from '@/features/admin/account-data';
import { isAdminSection, isLocale } from '@/i18n/config';

export const dynamicParams = true;

export default async function AdminSectionPage({ params, searchParams }: {
  params: Promise<{ locale: string; section: string }>; searchParams: Promise<QueryParams>;
}) {
  const [{ locale, section }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale) || !isAdminSection(section)) notFound();
  return <AdminScreen locale={locale} page={section} query={query}/>;
}
