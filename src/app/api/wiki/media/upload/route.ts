import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isLocale } from '@/i18n/config';
import { authorizedWiki } from '@/features/admin/wiki-auth';
import { wikiId } from '@/features/admin/wiki-model';
import { optimizeWikiImage } from '@/features/admin/wiki-image';
import { boundedFormData } from '@/features/admin/wiki-request-body';
import { supabaseConfig } from '@/lib/supabase/config';
import { cleanWikiMedia } from '@/features/admin/wiki-media-cleanup';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (Number(request.headers.get('content-length')) > 8500000)
    return NextResponse.json({ error: 'size' }, { status: 413 });
  try {
    const db = await authorizedWiki('vi', 'wiki.edit');
    if (!db) return NextResponse.json({ error: 'denied' }, { status: 403 });
    const form = await boundedFormData(request, 8500000);
    const locale = String(form.get('locale'));
    const revision = String(form.get('revision'));
    const managed = form.get('managed') === 'yes';
    const expected = String(form.get('expected') ?? '');
    const sourceId = String(form.get('source_id') ?? '');
    const replace = String(form.get('replace') ?? '');
    const kind = String(form.get('kind') ?? '');
    if (!isLocale(locale) || !wikiId.test(revision)) throw Error('invalid');
    if (managed && (!wikiId.test(sourceId) || (replace && !wikiId.test(replace)) ||
      !Number.isFinite(Date.parse(expected)) || !['logo','cover','gallery'].includes(kind))) throw Error('invalid');
    const file = form.get('file');
    if (
      !(file instanceof File) ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 8388608
    )
      throw Error('format');
    const rights = String(form.get('usage_rights'));
    const attribution = String(form.get('attribution') ?? '').trim();
    const source = String(form.get('source_url') ?? '').trim();
    if (
      !['owned', 'licensed', 'permission', 'public_domain'].includes(rights) ||
      !attribution ||
      attribution.length > 1000 ||
      !/^https?:\/\/\S+$/.test(source) ||
      form.get('rights_confirmed') !== 'yes'
    )
      throw Error('rights');
    const config = supabaseConfig();
    const secret = process.env.CEP_SUPABASE_ADMIN_SECRET;
    if (!config || !secret?.startsWith('sb_secret_'))
      return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    const optimized = await optimizeWikiImage(Buffer.from(await file.arrayBuffer()));
    const admin = createClient(config.url, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    if (managed) await cleanWikiMedia(admin).catch(() => {});
    const registered = await db.rpc(managed ? 'wiki_register_managed_media' : 'wiki_register_media', {
      target: revision,
      width: optimized.info.width,
      height: optimized.info.height,
      usage_rights: rights,
      attribution,
      source_url: source,
    });
    if (registered.error)
      return NextResponse.json(
        { error: registered.error.code === 'PGRST202' ? 'unavailable' : 'failed' },
        { status: 503 }
      );
    const upload = await admin.storage.from('wiki-media')
      .upload(registered.data.path, optimized.data, { contentType: 'image/webp', upsert: false });
    if (managed) {
      const attached = upload.error ? null : await db.rpc('wiki_attach_media', {
        target: revision, expected_updated_at: expected, asset: registered.data.id,
        kind, replace_row: replace || null, source: sourceId,
      });
      if (attached && !attached.error) return NextResponse.json(attached.data, {
        headers: { 'Cache-Control': 'private, no-store' },
      });
      await cleanWikiMedia(admin, registered.data.id).catch(() => {});
      const conflict = attached?.error?.code === '40001';
      return NextResponse.json({ error: conflict ? 'conflict' : 'failed' }, { status: conflict ? 409 : 503 });
    }
    if (upload.error) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    const finished = await db.rpc('wiki_finish_media', { asset: registered.data.id });
    if (finished.error) return NextResponse.json({ error: 'failed' }, { status: 503 });
    return NextResponse.json(
      {
        asset_id: registered.data.id,
        asset_url: '/api/wiki/media/' + registered.data.id + '/',
        attribution,
        usage_rights: rights,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error && ['size', 'format', 'rights', 'invalid'].includes(error.message)
            ? error.message
            : 'failed',
      },
      { status: 400 }
    );
  }
}
