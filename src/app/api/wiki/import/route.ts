import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { isLocale } from '@/i18n/config';
import { readUserContext } from '@/features/auth/session';
import { authorizedWiki } from '@/features/admin/wiki-auth';
import { boundedFormData } from '@/features/admin/wiki-request-body';
import { importTemplate, parseImport, prepareImport } from '@/features/admin/wiki-import-model';
import type { ImportItem } from '@/features/admin/wiki-import-columns';
import { emptyDraft, validateDraft, type Reference, type References } from '@/features/admin/wiki-model';

export const runtime = 'nodejs';
export async function GET(request: Request) {
  const session = await readUserContext();
  if (!session?.permissions.includes('wiki.edit') || !session.permissions.includes('admin.access'))
    return NextResponse.json({ error: 'denied' }, { status: 403 });
  const format = new URL(request.url).searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';
  const content = await importTemplate(format);
  return new Response(new Uint8Array(content), {
    headers: {
      'Content-Type':
        format === 'csv'
          ? 'text/csv; charset=utf-8'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="cep-universities.${format}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
export async function POST(request: Request) {
  if (Number(request.headers.get('content-length')) > 5500000)
    return NextResponse.json({ error: 'size' }, { status: 413 });
  try {
    const db = await authorizedWiki('vi', 'wiki.edit');
    if (!db) return NextResponse.json({ error: 'denied' }, { status: 403 });
    const form = await boundedFormData(request, 5500000);
    const language = String(form.get('locale'));
    if (!isLocale(language)) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    const allowUpdates = form.get('allowUpdates') === 'yes';
    if (form.get('phase') === 'apply') {
      const items = JSON.parse(String(form.get('items'))) as ImportItem[];
      const batchHash = String(form.get('batchHash'));
      if (
        !Array.isArray(items) ||
        items.length > 200 ||
        !/^[a-f0-9]{64}$/.test(batchHash) ||
        form.get('confirmed') !== 'yes'
      )
        throw Error('invalid');
      const records = items
        .filter((item) => ['create', 'update'].includes(item.action))
        .map((item) => {
          if (!item.draft) throw Error('invalid');
          const draft = validateDraft({
            ...item.draft,
            content: { ...emptyDraft().content, ...item.draft.content },
          });
          return {
            slug: item.slug,
            action: item.action,
            target: item.target ?? null,
            expected: item.expected ?? null,
            ...draft,
          };
        });
      const { data, error } = await db.rpc('wiki_import_drafts', {
        batch_hash: batchHash,
        records,
        allow_updates: allowUpdates,
      });
      if (error)
        return NextResponse.json(
          { error: error.code === 'PGRST202' ? 'unavailable' : 'failed' },
          { status: 503 }
        );
      return NextResponse.json({ results: data }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    const file = form.get('file');
    if (!(file instanceof File) || file.size > 5000000) throw Error('size');
    const buffer = Buffer.from(await file.arrayBuffer());
    const mapping = JSON.parse(String(form.get('mapping') || '{}')) as Record<string, string>;
    if (
      !mapping ||
      typeof mapping !== 'object' ||
      Array.isArray(mapping) ||
      Object.values(mapping).some((value) => typeof value !== 'string')
    )
      throw Error('mapping');
    const parsed = await parseImport(buffer, file.name, mapping);
    const references = {} as References;
    for (const [kind, table] of [
      ['city', 'cities'],
      ['province', 'provinces'],
      ['major', 'majors'],
    ] as const) {
      const rows: Reference[] = [];
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await db
          .from(table)
          .select('id,code,names')
          .order('id')
          .range(offset, offset + 499);
        if (error) throw Error('failed');
        rows.push(...data);
        if (data.length < 500) break;
      }
      references[kind] = rows;
    }
    const items = prepareImport(parsed.rows, references);
    for (const item of items) {
      if (item.action === 'error') continue;
      const response = await db.rpc('wiki_get_revision', { school_slug: item.slug, revision: null });
      if (response.error) throw Error('failed');
      if (response.data) {
        item.action = allowUpdates ? 'update' : 'skip';
        item.target = response.data.revision.id;
        item.expected = response.data.revision.updated_at;
        if (response.data.revision.status === 'pending_review') {
          item.action = 'error';
          item.error = 'pending_review';
        }
      } else {
        const existing = await db.from('universities').select('slug').eq('slug', item.slug).limit(1);
        if (existing.error) throw Error('failed');
        if (existing.data.length) {
          item.action = 'error';
          item.error = 'development_sample';
        }
      }
    }
    return NextResponse.json(
      { items, references, columns: parsed.columns, batchHash: createHash('sha256').update(buffer).digest('hex') },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error && /^[a-z_]+$/.test(error.message) ? error.message : 'invalid' },
      { status: 400 }
    );
  }
}
