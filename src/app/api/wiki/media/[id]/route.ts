import { createClient } from '@supabase/supabase-js';
import { readUserContext } from '@/features/auth/session';
import { supabaseConfig } from '@/lib/supabase/config';
import { wikiId } from '@/features/admin/wiki-model';
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!wikiId.test(id)) return new Response(null, { status: 404 });
  const config = supabaseConfig();
  if (!config) return new Response(null, { status: 503 });
  const session = await readUserContext();
  const db =
    session?.client ??
    createClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false } });
  const asset = await db.rpc('wiki_media_asset', { asset: id });
  if (asset.error) return new Response(null, { status: 503 });
  if (!asset.data) return new Response(null, { status: 404 });
  const downloaded = await db.storage.from('wiki-media').download(asset.data.path);
  if (downloaded.error || !downloaded.data) return new Response(null, { status: 404 });
  return new Response(await downloaded.data.arrayBuffer(), {
    headers: {
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
      'Content-Disposition': 'inline; filename="university.webp"',
    },
  });
}
