import 'server-only';

export const developmentProject = 'https://ljsdatzmtqltlevobzif.supabase.co';
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const loopbackAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key?.startsWith('sb_publishable_') ? { url, key } : null;
}

export function previewEnabled() {
  return process.env.NODE_ENV === 'development' && process.env.CEP_WIKI_DEV_PREVIEW === '1';
}

export function isLoopbackHost(host: string | null) {
  if (!host) return false;
  try {
    const url = new URL(`http://${host}`);
    return url.host === host && loopbackHosts.has(url.hostname);
  } catch {
    return false;
  }
}

export function isLocalPreviewRequest(headers: Headers) {
  const host = headers.get('host');
  const forwarded = headers.get('x-forwarded-host');
  const address = headers.get('x-forwarded-for');
  const site = headers.get('sec-fetch-site');
  return isLoopbackHost(host) && (!forwarded || forwarded === host)
    && (!address || loopbackAddresses.has(address))
    && (!site || site === 'none' || site === 'same-origin');
}

export function previewIdentity() {
  const id = process.env.CEP_WIKI_PREVIEW_USER_ID?.trim().toLowerCase();
  const email = process.env.CEP_WIKI_PREVIEW_EMAIL?.trim().toLowerCase();
  return id && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) && email ? { id, email } : null;
}
