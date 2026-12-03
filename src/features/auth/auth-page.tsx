import 'server-only';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { isLocale, localPath } from '@/i18n/config';
import { authConfig } from '@/lib/supabase/server';
import { AuthForm } from './auth-form';
import { safeNext, tokenHash, type AuthOperation } from './model';

export type AuthPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function AuthPage({ params, searchParams, operation }: AuthPageProps & { operation: Exclude<AuthOperation, 'logout' | 'change'> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const query = await searchParams;
  const t = await getTranslations({ locale, namespace: 'auth' });
  const config = authConfig();
  const fromEmail = operation === 'verify' || operation === 'recover';
  const token = fromEmail && typeof query.token_hash === 'string' ? tokenHash(query.token_hash) : null;
  const ready = config && (fromEmail ? !!token : operation !== 'reset' || !!tokenHash((await cookies()).get(config.recoveryCookie)?.value));
  const newLinkPath = operation === 'verify' ? '/signup' : '/forgot-password';

  return <section className="container auth-panel">
    <h1>{t(`title.${operation}`)}</h1>
    {operation === 'login' && query.reset === '1' && <p className="data-callout" role="status">{t('resetComplete')}</p>}
    {operation === 'login' && query.reset === 'partial' && <p className="data-callout" role="status">{t('resetPartial')}</p>}
    {operation === 'login' && query.verified === '1' && <p className="data-callout" role="status">{t('verified')}</p>}
    {!config && <p className="data-callout" role="status">{t('unavailable')}</p>}
    {config && !ready && <p className="data-callout" role="alert">{t('invalidLink')}</p>}
    {ready && <AuthForm locale={locale} operation={operation} token={token ?? undefined}
      next={operation === 'login' ? safeNext(locale, typeof query.next === 'string' ? query.next : null) : undefined} />}
    <div className="auth-links">
      {operation === 'login' ? <>
        <Link href={localPath(locale, '/signup')} className="text-link">{t('title.signup')}</Link>
        <Link href={localPath(locale, '/forgot-password')} className="text-link">{t('title.forgot')}</Link>
      </> : <Link href={localPath(locale, '/login')} className="text-link">{t('title.login')}</Link>}
      {(fromEmail || operation === 'reset') && <Link href={localPath(locale, newLinkPath)} className="text-link">{t('newLink')}</Link>}
    </div>
  </section>;
}
