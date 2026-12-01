import { NextResponse } from 'next/server';
import { getBySlugs } from '@/features/universities/repository';

export async function GET(request: Request) {
  const slugs = [...new Set(new URL(request.url).searchParams.getAll('slug'))];
  if (slugs.length > 3 || slugs.some(slug => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 150)) {
    return NextResponse.json({ error: 'Invalid schools' }, { status: 400 });
  }
  try {
    return NextResponse.json(await getBySlugs(slugs), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'University Wiki unavailable' }, { status: 503 });
  }
}
