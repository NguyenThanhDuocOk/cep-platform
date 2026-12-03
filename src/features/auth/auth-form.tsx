'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { localPath, type Locale } from '@/i18n/config';
import { authAction } from './actions';
import type { AuthOperation } from './model';

export function AuthForm({ locale, operation, next, token, buttonVariant }: {
  locale: Locale; operation: AuthOperation; next?: string; token?: string; buttonVariant?: 'primary' | 'outline';
}) {
  const t = useTranslations('auth');
  const [result, action, pending] = useActionState(authAction.bind(null, locale, operation), null);
  const hasEmail = operation === 'login' || operation === 'signup' || operation === 'forgot';
  const changingPassword = operation === 'change';
  const newPassword = operation === 'signup' || operation === 'reset' || changingPassword;
  const success = result === 'checkEmail';

  return <form className="auth-form" action={action} aria-busy={pending}>
    {!success && <>
      {hasEmail && <label className="field" htmlFor="auth-email">
        {t('email')}
        <input id="auth-email" name="email" type="email" autoComplete={operation === 'forgot' ? 'email' : 'username'} maxLength={254} required />
      </label>}
      {changingPassword && <label className="field" htmlFor="auth-current-password">
        {t('currentPassword')}
        <input id="auth-current-password" name="currentPassword" type="password" autoComplete="current-password" maxLength={72} required />
      </label>}
      {(operation === 'login' || newPassword) && <label className="field" htmlFor="auth-password">
        {t(newPassword ? 'newPassword' : 'password')}
        <input id="auth-password" name="password" type="password" autoComplete={newPassword ? 'new-password' : 'current-password'}
          minLength={newPassword ? 12 : undefined} maxLength={72} aria-describedby={newPassword ? 'auth-password-help' : undefined} required />
      </label>}
      {newPassword && <p id="auth-password-help" className="muted">{t('passwordHelp')}</p>}
      {changingPassword && <label className="field" htmlFor="auth-password-confirmation">
        {t('passwordConfirmation')}
        <input id="auth-password-confirmation" name="passwordConfirmation" type="password" autoComplete="new-password" minLength={12} maxLength={72} required />
      </label>}
      {next && <input type="hidden" name="next" value={next} />}
      {token && <input type="hidden" name="token_hash" value={token} />}
      <Button type="submit" variant={buttonVariant} disabled={pending}>{t(pending ? 'working' : `submit.${operation}`)}</Button>
    </>}
    {result && <p className="data-callout" role={success || result === 'passwordChanged' ? 'status' : 'alert'}>{t(result)}</p>}
    {result === 'freshSignIn' && <Link className="text-link"
      href={`${localPath(locale, '/login')}?next=${encodeURIComponent(localPath(locale, '/account/profile'))}`}>{t('title.login')}</Link>}
  </form>;
}
