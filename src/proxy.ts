import { NextResponse, type NextRequest } from 'next/server';
import { authConfig, createUserClient, isSessionCookie } from '@/lib/supabase/server';
import { isAdminPath, isPortalPath } from '@/i18n/config';

export async function proxy(request: NextRequest) {
  let response = NextResponse.next();
  const config = authConfig();
  const { pathname } = request.nextUrl;
  if (config && (isPortalPath(pathname) || isAdminPath(pathname))
      && request.cookies.getAll().some(cookie => isSessionCookie(config, cookie.name))) {
    const client = createUserClient(config, {
      getAll: () => request.cookies.getAll(),
      setAll: (changes) => {
        for (const { name, value } of changes) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of changes) response.cookies.set(name, value, options);
      },
    });
    // Refresh cookies here when needed. The portal verifies identity with getUser().
    await client.auth.getSession();
  }
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
}

export const config = {
  matcher: ['/:locale(vi|en|zh-cn)/:page(login|signup|forgot-password|reset-password|account)',
    '/:locale(vi|en|zh-cn)/account/profile',
    '/:locale(vi|en|zh-cn)/admin/:section*',
    '/:locale(vi|en|zh-cn)/auth/:page(confirm|recovery)'],
};
