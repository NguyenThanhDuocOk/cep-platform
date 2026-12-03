'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { authConfig, authCookieOptions, createStagedClient, createUserClient, isSessionCookie, type AuthConfig } from '@/lib/supabase/server';
import { isLocale, localPath, type Locale } from '@/i18n/config';
import { safeNext, tokenHash, type AuthOperation, type AuthResult } from './model';
import { isCepUser, isPreviewEmail, readSessionPermissions, readUserContext } from './session';

const recoveryMaxAge = 10 * 60;

function clearSession(store: Awaited<ReturnType<typeof cookies>>, config: AuthConfig) {
  for (const { name } of store.getAll()) {
    if (isSessionCookie(config, name)) store.set(name, '', { ...authCookieOptions(config), maxAge: 0 });
  }
}

function formEmail(form: FormData) {
  const value = form.get('email');
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function formPassword(form: FormData, minimum: number, field = 'password') {
  const value = form.get(field);
  return typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= 72 && [...value].length >= minimum ? value : null;
}

function authFailure(status?: number): AuthResult {
  return status === 429 ? 'rateLimited' : 'unavailable';
}

async function changePassword(config: AuthConfig, form: FormData): Promise<AuthResult> {
  const current = formPassword(form, 1, 'currentPassword');
  const password = formPassword(form, 12);
  if (!current || !password) return 'passwordInputInvalid';
  if (password !== form.get('passwordConfirmation')) return 'passwordMismatch';
  if (password === current) return 'samePassword';

  const context = await readUserContext(true);
  if (!context) return 'freshSignIn';
  const { client: verifier } = createStagedClient(config);
  const { data, error } = await verifier.auth.signInWithPassword({ email: context.user.email, password: current });
  if (error) return error.code === 'invalid_credentials' ? 'currentPasswordIncorrect' : authFailure(error.status);
  if (!data.session) return 'freshSignIn';

  try {
    if (!isCepUser(config, data.user) || data.user.id !== context.user.id) return 'freshSignIn';
    const { error: updateError } = await context.client.auth.updateUser({ password, current_password: current });
    if (!updateError) return 'passwordChanged';
    if (updateError.name === 'AuthSessionMissingError') return 'freshSignIn';
    switch (updateError.code) {
      case 'same_password': return 'samePassword';
      case 'weak_password': return 'passwordRejected';
      case 'current_password_mismatch': return 'currentPasswordIncorrect';
      case 'reauthentication_needed':
      case 'session_expired':
      case 'session_not_found': return 'freshSignIn';
      default: return authFailure(updateError.status);
    }
  } finally {
    await verifier.auth.signOut({ scope: 'local' }).catch(() => undefined);
  }
}

export async function authAction(locale: Locale, operation: AuthOperation, _previous: AuthResult | null, form: FormData): Promise<AuthResult> {
  const config = authConfig();
  if (!config || !isLocale(locale) || (await headers()).get('origin') !== config.origin) return 'unavailable';
  if (operation === 'change') return changePassword(config, form);

  const store = await cookies();
  const cookieOptions = authCookieOptions(config);
  switch (operation) {
    case 'login': {
      const email = formEmail(form);
      const password = formPassword(form, 1);
      if (!email || !password) return 'invalidInput';
      if (isPreviewEmail(config, email)) return 'invalidCredentials';
      const staged = createStagedClient(config);
      const { data, error } = await staged.client.auth.signInWithPassword({ email, password });
      if (error) return error.status === 400 || error.status === 401 || error.status === 422
        ? 'invalidCredentials' : authFailure(error.status);
      if (!data.session || !isCepUser(config, data.user) || !(await readSessionPermissions(staged.client))?.length) {
        if (data.session) await staged.client.auth.signOut({ scope: 'local' });
        return 'invalidCredentials';
      }
      clearSession(store, config);
      for (const { name, value, options } of staged.cookies()) store.set(name, value, options);
      store.set(config.recoveryCookie, '', { ...cookieOptions, maxAge: 0 });
      redirect(safeNext(locale, form.get('next')));
    }
    case 'signup':
    case 'forgot': {
      const email = formEmail(form);
      const password = operation === 'signup' ? formPassword(form, 12) : null;
      if (!email || (operation === 'signup' && !password)) return 'invalidInput';
      if (isPreviewEmail(config, email)) return 'checkEmail';
      const { client } = createStagedClient(config);
      if (password) {
        const { data, error } = await client.auth.signUp({ email, password, options: {
          emailRedirectTo: config.origin + localPath(locale, '/auth/confirm'),
        } });
        if (data.session) await client.auth.signOut({ scope: 'local' });
        if (error?.code === 'weak_password') return 'invalidInput';
        if (error && (error.status ?? 500) >= 500) console.warn('CEP signup email request failed. Check Supabase Auth logs.');
      } else {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: config.origin + localPath(locale, '/auth/recovery'),
        });
        if (error && (error.status ?? 500) >= 500) console.warn('CEP recovery email request failed. Check Supabase Auth logs.');
      }
      return 'checkEmail';
    }
    case 'verify': {
      const token = tokenHash(form.get('token_hash'));
      if (!token) return 'invalidLink';
      const { client } = createStagedClient(config);
      const { data, error } = await client.auth.verifyOtp({ token_hash: token, type: 'email' });
      if (error) return error.status === 429 || (error.status ?? 500) >= 500 ? authFailure(error.status) : 'invalidLink';
      const eligible = data.session && isCepUser(config, data.user) && (await readSessionPermissions(client))?.length;
      if (data.session) await client.auth.signOut({ scope: 'local' });
      if (!eligible) return 'invalidLink';
      redirect(`${localPath(locale, '/login')}?verified=1`);
    }
    case 'recover': {
      const token = tokenHash(form.get('token_hash'));
      if (!token) return 'invalidLink';
      store.set(config.recoveryCookie, token, { ...cookieOptions, maxAge: recoveryMaxAge });
      redirect(localPath(locale, '/reset-password'));
    }
    case 'reset': {
      const password = formPassword(form, 12);
      if (!password) return 'invalidInput';
      const token = tokenHash(store.get(config.recoveryCookie)?.value);
      if (!token) return 'invalidLink';
      const { client } = createStagedClient(config);
      const { data, error } = await client.auth.verifyOtp({ token_hash: token, type: 'recovery' });
      if (error && (error.status === 429 || (error.status ?? 500) >= 500)) return authFailure(error.status);
      store.set(config.recoveryCookie, '', { ...cookieOptions, maxAge: 0 });
      if (error || !data.session || !isCepUser(config, data.user) || !(await readSessionPermissions(client))?.length) {
        if (data.session) await client.auth.signOut({ scope: 'local' });
        return 'invalidLink';
      }
      const { error: updateError } = await client.auth.updateUser({ password });
      const { error: signOutError } = await client.auth.signOut({ scope: updateError ? 'local' : 'global' });
      if (updateError) return 'newResetLink';
      clearSession(store, config);
      redirect(`${localPath(locale, '/login')}?reset=${signOutError ? 'partial' : '1'}`);
    }
    case 'logout': {
      const client = createUserClient(config, {
        getAll: () => store.getAll(),
        setAll: changes => changes.forEach(({ name, value, options }) => store.set(name, value, options)),
      });
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error && error.name !== 'AuthSessionMissingError' && ![401, 403, 404].includes(error.status ?? 0)) {
        return authFailure(error.status);
      }
      clearSession(store, config);
      store.set(config.recoveryCookie, '', { ...cookieOptions, maxAge: 0 });
      redirect(localPath(locale));
    }
    default: return 'unavailable';
  }
}
