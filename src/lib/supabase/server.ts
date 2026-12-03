import 'server-only';
import { createHash } from 'node:crypto';
import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';
import { developmentProject, isLoopbackHost, previewEnabled, previewIdentity, supabaseConfig } from './config';

export function authConfig() {
  const db = supabaseConfig();
  const site = process.env.CEP_AUTH_SITE_URL;
  if (!db || !site || previewEnabled()) return null;
  try {
    const project = new URL(db.url);
    const origin = new URL(site);
    if (project.href !== `${project.origin}/` || origin.href !== `${origin.origin}/`) return null;
    const secure = origin.protocol === 'https:';
    if (!secure && (origin.protocol !== 'http:' || !isLoopbackHost(origin.host))) return null;
    if (project.protocol !== 'https:' && (project.protocol !== 'http:' || !isLoopbackHost(project.host))) return null;
    const preview = project.origin === developmentProject ? previewIdentity() : null;
    if (project.origin === developmentProject && !preview) return null;
    const prefix = secure ? '__Host-' : '';
    const cookieKey = createHash('sha256').update(`${project.origin} ${origin.origin}`).digest('hex').slice(0, 16);
    return { ...db, origin: origin.origin, secure, preview,
      sessionCookie: `${prefix}cep-session-${cookieKey}`, recoveryCookie: `${prefix}cep-recovery-${cookieKey}` };
  } catch {
    return null;
  }
}

export type AuthConfig = NonNullable<ReturnType<typeof authConfig>>;

export function authCookieOptions(config: AuthConfig) {
  return { path: '/', httpOnly: true, secure: config.secure, sameSite: 'lax' as const };
}

export function isSessionCookie(config: AuthConfig, name: string) {
  return name === config.sessionCookie || name.startsWith(`${config.sessionCookie}.`);
}

export function createUserClient(config: AuthConfig, cookies: CookieMethodsServer) {
  return createServerClient(config.url, config.key, {
    cookies,
    cookieOptions: { name: config.sessionCookie, ...authCookieOptions(config) },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}

// Verify credentials and email tokens without writing a session to the response.
export function createStagedClient(config: AuthConfig) {
  type Changes = Parameters<NonNullable<CookieMethodsServer['setAll']>>[0];
  const pending = new Map<string, Changes[number]>();
  const client = createUserClient(config, {
    getAll: () => [...pending.values()].filter(cookie => cookie.value),
    setAll: changes => changes.forEach(cookie => pending.set(cookie.name, cookie)),
  });
  return { client, cookies: () => [...pending.values()] };
}
