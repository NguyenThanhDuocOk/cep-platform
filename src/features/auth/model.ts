import { isAdminSection, localPath, type Locale } from '@/i18n/config';

export type AuthOperation = 'login' | 'signup' | 'forgot' | 'verify' | 'recover' | 'reset' | 'logout' | 'change';
export type AuthResult = 'invalidInput' | 'invalidCredentials' | 'unavailable' | 'checkEmail' | 'invalidLink' | 'newResetLink' | 'rateLimited'
  | 'passwordChanged' | 'passwordInputInvalid' | 'passwordMismatch' | 'samePassword' | 'currentPasswordIncorrect' | 'passwordRejected' | 'freshSignIn';

export function safeNext(locale: Locale, value: FormDataEntryValue | string | null | undefined) {
  const fallback = localPath(locale, '/account');
  if (typeof value !== 'string' || value.trim() !== value || !value.startsWith(`/${locale}/`)) return fallback;
  const path = value.slice(locale.length + 2);
  if (/^admin\/users\/CEP-USR-\d{6,19}\/$/.test(path)) return value;
  if (/^admin\/wiki\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(path)) return value;
  if (path === 'admin/' || (path.startsWith('admin/') && path.endsWith('/') && isAdminSection(path.slice(6, -1)))) return value;
  return /^(?:account\/(?:profile\/)?|learning\/|schools\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)?)?$/.test(path) ? value : fallback;
}

export function tokenHash(value: FormDataEntryValue | string | null | undefined) {
  return typeof value === 'string' && value.trim() === value && /^[A-Za-z0-9_-]{32,256}$/.test(value) ? value : null;
}
