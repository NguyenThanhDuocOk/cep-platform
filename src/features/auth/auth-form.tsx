'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import { authAction } from './actions';
import type { AuthOperation } from './model';

export function AuthForm({ locale, operation, next, token }: {
  locale: Locale; operation: AuthOperation; next?: string; token?: string;
}) {
  const t = useTranslations('auth');
  const [result, action, pending] = useActionState(authAction.bind(null, locale, operation), null);
  const hasEmail = operation === 'login' || operation === 'signup' || operation === 'forgot';
  const newPassword = operation === 'signup' || operation === 'reset';
  const success = result === 'checkEmail';

  return <form className="auth-form" action={action} aria-busy={pending}>
    {!success && <>
      {hasEmail && <label className="field" htmlFor="auth-email">
        {t('email')}
        <input id="auth-email" name="email" type="email" autoComplete={operation === 'forgot' ? 'email' : 'username'} maxLength={254} required />
      </label>}
      {(operation === 'login' || newPassword) && <label className="field" htmlFor="auth-password">
        {t(newPassword ? 'newPassword' : 'password')}
        <input id="auth-password" name="password" type="password" autoComplete={newPassword ? 'new-password' : 'current-password'}
          minLength={newPassword ? 12 : undefined} maxLength={72} aria-describedby={newPassword ? 'auth-password-help' : undefined} required />
      </label>}
      {newPassword && <p id="auth-password-help" className="muted">{t('passwordHelp')}</p>}
      {next && <input type="hidden" name="next" value={next} />}
      {token && <input type="hidden" name="token_hash" value={token} />}
      <Button type="submit" disabled={pending}>{t(pending ? 'working' : `submit.${operation}`)}</Button>
    </>}
    {result && <p className="data-callout" role={success ? 'status' : 'alert'}>{t(result)}</p>}
  </form>;
}
