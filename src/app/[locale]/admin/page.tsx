import { notFound } from 'next/navigation';
import { AdminScreen } from '@/features/admin/admin-screen';
import { isLocale } from '@/i18n/config';

export default async function AdminDashboard({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <AdminScreen locale={locale} page="dashboard" />;
}
