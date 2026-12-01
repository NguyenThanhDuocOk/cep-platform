import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { isLocale } from '@/i18n/config';
import { AuthForm } from '@/features/auth/auth-form';
import { requireUser } from '@/features/auth/session';

export const dynamic = 'force-dynamic';

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await requireUser(locale);
  const t = await getTranslations({ locale, namespace: 'auth' });

  return <section className="container auth-panel">
    <h1>{t('account')}</h1>
    <p className="muted">{user.email}</p>
    <AuthForm locale={locale} operation="logout" />
  </section>;
}
