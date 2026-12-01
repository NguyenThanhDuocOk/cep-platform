import { NextResponse, type NextRequest } from 'next/server';
import { authConfig, createUserClient, isSessionCookie } from '@/lib/supabase/server';

export async function proxy(request: NextRequest) {
  let response = NextResponse.next();
  const config = authConfig();
  if (config && /\/account\/?$/.test(request.nextUrl.pathname)
      && request.cookies.getAll().some(cookie => isSessionCookie(config, cookie.name))) {
    const client = createUserClient(config, {
      getAll: () => request.cookies.getAll(),
      setAll: (changes) => {
        for (const { name, value } of changes) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of changes) response.cookies.set(name, value, options);
      },
    });
    await client.auth.getClaims();
  }
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
}

export const config = {
  matcher: ['/:locale(vi|en|zh-cn)/:page(login|signup|forgot-password|reset-password|account)',
    '/:locale(vi|en|zh-cn)/auth/:page(confirm|recovery)'],
};
