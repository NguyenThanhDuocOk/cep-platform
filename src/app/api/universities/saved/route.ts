import { NextResponse } from 'next/server';
import { readUserContext } from '@/features/auth/session';
import { authConfig } from '@/lib/supabase/server';
import { wikiSlug } from '@/features/admin/wiki-model';
const response = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
export async function GET() {
  const session = await readUserContext();
  if (!session) return response({ user_id: null, saved: [], recent: [] });
  const { data, error } = await session.client.rpc('wiki_saved_universities');
  if (error)
    return response(
      { user_id: session.user.id, error: error.code === 'PGRST202' ? 'unavailable' : 'failed' },
      503
    );
  return response(data);
}
export async function POST(request: Request) {
  const config = authConfig();
  if (!config || request.headers.get('origin') !== config.origin) return response({ error: 'denied' }, 403);
  const session = await readUserContext(true);
  if (!session) return response({ error: 'denied' }, 401);
  try {
    const input = await request.json();
    if (
      typeof input.slug !== 'string' ||
      !wikiSlug.test(input.slug) ||
      input.slug.length > 120 ||
      !['save', 'remove', 'visit'].includes(input.operation)
    )
      return response({ error: 'invalid' }, 400);
    const { data, error } = await session.client.rpc('wiki_save_university', {
      school_slug: input.slug,
      operation: input.operation,
    });
    if (error) return response({ error: error.code === 'PGRST202' ? 'unavailable' : 'failed' }, 503);
    return response(data);
  } catch {
    return response({ error: 'invalid' }, 400);
  }
}
