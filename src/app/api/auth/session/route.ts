import { NextResponse } from 'next/server';
import { privateNoStore, readUser } from '@/features/auth/session';

export async function GET(request: Request) {
  const site = request.headers.get('sec-fetch-site');
  const user = !site || site === 'same-origin' ? await readUser(true) : null;
  return NextResponse.json({ authenticated: !!user }, {
    status: user ? 200 : 401,
    headers: { 'Cache-Control': privateNoStore },
  });
}
