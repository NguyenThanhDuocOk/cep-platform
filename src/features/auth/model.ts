import { localPath, type Locale } from '@/i18n/config';

export type AuthOperation = 'login' | 'signup' | 'forgot' | 'verify' | 'recover' | 'reset' | 'logout';
export type AuthResult = 'invalidInput' | 'invalidCredentials' | 'unavailable' | 'checkEmail' | 'invalidLink' | 'newResetLink' | 'rateLimited';

export function safeNext(locale: Locale, value: FormDataEntryValue | string | null | undefined) {
  const fallback = localPath(locale, '/account');
  if (typeof value !== 'string' || value.trim() !== value || !value.startsWith(`/${locale}/`)) return fallback;
  const path = value.slice(locale.length + 2);
  return /^(?:account\/|learning\/|schools\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)?)?$/.test(path) ? value : fallback;
}

export function tokenHash(value: FormDataEntryValue | string | null | undefined) {
  return typeof value === 'string' && value.trim() === value && /^[A-Za-z0-9_-]{32,256}$/.test(value) ? value : null;
}
