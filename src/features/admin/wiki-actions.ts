'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { locales, localPath, type Locale } from '@/i18n/config';
import { authorizedWiki } from './wiki-auth';
import { staleTranslations } from './wiki-translations-model';
import { sweepWikiMedia } from './wiki-media-cleanup';
import {
  emptyDraft,
  suggestSlug,
  validateDraft,
  wikiId,
  wikiSlug,
  type Draft,
  type Labels,
  type Operation,
} from './wiki-model';

export type WikiResult = {
  status:
    'saved' | 'invalid' | 'denied' | 'conflict' | 'duplicate' | 'failed' | 'unavailable' | 'prerequisite';
  field?: string;
  updatedAt?: string;
  published?: boolean;
};

function result(error: { code?: string } | null): WikiResult {
  switch (error?.code) {
    case undefined:
      return { status: error ? 'failed' : 'saved' };
    case '42501':
      return { status: 'denied' };
    case 'PGRST202':
      return { status: 'unavailable' };
    case '40001':
    case '40P01':
    case '55000':
      return { status: 'conflict' };
    case '23505':
      return { status: 'duplicate' };
    case '23502':
    case '23503':
    case '23514':
    case '22003':
    case '22007':
    case '22008':
    case '22023':
    case '22P02':
      return { status: 'invalid' };
    default:
      return { status: 'failed' };
  }
}

export async function saveWikiDraft(
  locale: Locale,
  slug: string,
  target: string | null,
  updated: string | null,
  input: Draft,
  managed = false
): Promise<WikiResult> {
  return persistWikiDraft(locale, slug, target, updated, input, false, managed);
}

export async function publishWikiDraft(
  locale: Locale, slug: string, target: string | null, updated: string | null, input: Draft | null,
  managed = false
): Promise<WikiResult> {
  return persistWikiDraft(locale, slug, target, updated, input, true, managed);
}

async function persistWikiDraft(
  locale: Locale, slug: string, target: string | null, updated: string | null, input: Draft | null,
  publish: boolean, managed = false
): Promise<WikiResult> {
  const db = await authorizedWiki(locale, 'wiki.edit');
  if (!db) return { status: 'denied' };
  if (managed && (await db.rpc('wiki_v1_capabilities')).data?.contentManagement !== true)
    return { status: 'unavailable' };
  if (!wikiSlug.test(slug) || slug.length > 120 || (target && !wikiId.test(target)))
    return { status: 'invalid', field: 'slug' };
  let draft: Draft | null;
  try {
    if (!input && (!publish || !target)) return { status: 'invalid' };
    draft = input ? validateDraft(input) : null;
    if (publish && !managed) {
      let checked = draft;
      if (!checked) {
        const current = await db.rpc('wiki_get_revision', { school_slug: slug, revision: target });
        if (current.error || !current.data) return { status: 'failed' };
        checked = { fields: { ...current.data.revision, translation_state: JSON.stringify(current.data.revision.translation_state ?? {}) }, content: { ...emptyDraft().content, ...current.data.content } };
      }
      if ((await staleTranslations(checked)).stale) return { status: 'invalid', field: 'translation_state' };
    }
  } catch (error) {
    return {
      status: 'invalid',
      field: error instanceof Error && /^[a-z_]+$/.test(error.message) ? error.message : undefined,
    };
  }
  const mediaNeeded = draft?.content.university_media.some(
    (row) => row.asset_id || row.kind === 'logo' || row.usage_rights || row.attribution
  );
  if (
    mediaNeeded ||
    draft?.content.university_rankings.length ||
    (typeof draft?.fields.translation_state === 'string' && draft.fields.translation_state !== '{}')
  ) {
    const capability = await db.rpc('wiki_v1_capabilities');
    if (capability.error || !capability.data?.rankings || (mediaNeeded && !capability.data?.media))
      return { status: 'unavailable' };
  }
  const { data, error } = await db.rpc(publish ? 'wiki_publish_draft' : 'wiki_save_draft', {
    school_slug: slug,
    target,
    expected_updated_at: updated,
    ...(draft ?? { fields: null, content: null }),
  });
  if (error) return publish && error.code === '23514' ? { status: 'prerequisite' } : result(error);
  if (managed && target) after(sweepWikiMedia);
  if (publish) {
    refreshWiki(slug);
    return { status: 'saved', published: true, updatedAt: data.updated_at };
  }
  revalidatePath(localPath(locale, '/admin/wiki'));
  revalidatePath(localPath(locale, '/admin/wiki/' + slug));
  if (!target) redirect(localPath(locale, '/admin/wiki/' + slug) + '?saved=1');
  return { status: 'saved', updatedAt: data.updated_at };
}

function refreshWiki(slug: string) {
  for (const language of locales) {
    for (const path of ['', '/schools', '/schools/' + slug, '/admin/wiki', '/admin/wiki/' + slug, '/account'])
      revalidatePath(localPath(language, path));
  }
}

export async function manageWikiUniversity(locale: Locale, slug: string, target: string,
  updated: string, operation: 'edit' | 'hide' | 'trash' | 'restore'): Promise<WikiResult> {
  if (!wikiSlug.test(slug) || !wikiId.test(target) || !['edit','hide','trash','restore'].includes(operation))
    return { status: 'invalid' };
  const db = await authorizedWiki(locale, 'wiki.edit');
  if (!db) return { status: 'denied' };
  const { error } = await db.rpc('wiki_manage_university', {
    school_slug: slug, target, expected_updated_at: updated, operation,
  });
  if (error) return error.code === '23514' ? { status: 'prerequisite' } : result(error);
  refreshWiki(slug);
  return { status: 'saved' };
}

export async function manageWikiMajor(locale: Locale, id: string, expected: Labels, form: FormData): Promise<WikiResult | {status:'referenced'}> {
  if (!wikiId.test(id)) return { status: 'invalid' };
  const db = await authorizedWiki(locale, 'wiki.edit');
  if (!db) return { status: 'denied' };
  const names = Object.fromEntries(locales.flatMap(language => {
    const name = String(form.get(language) ?? '').trim();
    return name ? [[language, name]] : [];
  }));
  const deleting = form.get('operation') === 'delete';
  if (!deleting && (!Object.keys(names).length || Object.values(names).some(name => name.length > 500)))
    return { status: 'invalid' };
  const { error } = await db.rpc('wiki_manage_major', { major: id, expected_names: expected, new_names: deleting ? null : names });
  if (error?.code === '23503') return { status: 'referenced' };
  if (error) return result(error);
  revalidatePath(localPath(locale, '/admin/wiki'));
  return { status: 'saved' };
}

export async function suggestWikiSlug(locale: Locale, name: string): Promise<string | null> {
  const db = await authorizedWiki(locale, 'wiki.edit');
  if (!db || typeof name !== 'string' || name.length > 500) return null;
  const base = suggestSlug(name);
  for (let suffix = 0; suffix < 100; suffix++) {
    const slug = base + (suffix ? '-' + suffix : '');
    const { data, error } = await db.from('universities').select('slug').eq('slug', slug).limit(1);
    if (error) return null;
    if (!data?.length) return slug;
  }
  return null;
}

export async function wikiWorkflow(
  locale: Locale,
  slug: string,
  target: string,
  updated: string,
  operation: Operation | 'copy',
  _previous: WikiResult | null,
  form: FormData
): Promise<WikiResult> {
  if (
    !wikiSlug.test(slug) ||
    !wikiId.test(target) ||
    !['copy', 'submit', 'approve', 'reject', 'publish'].includes(operation)
  )
    return { status: 'invalid' };
  const db = await authorizedWiki(
    locale,
    operation === 'submit' || operation === 'copy' ? 'wiki.edit' : 'wiki.publish'
  );
  if (!db) return { status: 'denied' };
  const note = String(form.get('note') ?? '').trim();
  if (note.length > 500 || (operation === 'reject' && !note)) return { status: 'invalid' };
  if (operation === 'submit' || operation === 'approve') {
    const current = await db.rpc('wiki_get_revision', { school_slug: slug, revision: target });
    if (current.error) return result(current.error);
    if (!current.data) return { status: 'invalid' };
    const state = current.data.revision.translation_state;
    if (
      (
        await staleTranslations({
          fields: { ...current.data.revision, translation_state: JSON.stringify(state ?? {}) },
          content: { ...emptyDraft().content, ...current.data.content },
        })
      ).stale
    )
      return { status: 'invalid', field: 'translation_state' };
  }
  const response =
    operation === 'copy'
      ? await db.rpc('wiki_copy_draft', { school_slug: slug, source_revision: target })
      : await db.rpc('wiki_review_revision', { target, expected_updated_at: updated, operation, note });
  if (response.error)
    return response.error.code === '23514' ? { status: 'prerequisite' } : result(response.error);
  for (const language of locales) {
    revalidatePath(localPath(language, '/admin/wiki'));
    revalidatePath(localPath(language, '/admin/wiki/' + slug));
    if (operation === 'publish') {
      revalidatePath(localPath(language));
      revalidatePath(localPath(language, '/schools'));
      revalidatePath(localPath(language, '/schools/' + slug));
    }
  }
  if (operation === 'copy') redirect(localPath(locale, '/admin/wiki/' + slug));
  return { status: 'saved' };
}

export async function addWikiReference(
  locale: Locale,
  kind: 'province' | 'city' | 'major',
  _previous: WikiResult | null,
  form: FormData
): Promise<WikiResult> {
  const db = await authorizedWiki(locale, 'wiki.edit');
  if (!db) return { status: 'denied' };
  const code = String(form.get('code') ?? '').trim();
  const parent = String(form.get('parent') ?? '');
  const names = Object.fromEntries(
    locales.flatMap((language) => {
      const name = String(form.get(language) ?? '').trim();
      return name ? [[language, name]] : [];
    })
  );
  if (
    !wikiSlug.test(code) ||
    code.length > 120 ||
    !Object.keys(names).length ||
    (kind === 'city' && !wikiId.test(parent))
  )
    return { status: 'invalid' };
  const { error } = await db.rpc('wiki_add_reference', {
    kind,
    reference_code: code,
    reference_names: names,
    parent: parent || null,
  });
  if (error) return result(error);
  revalidatePath(localPath(locale, '/admin/wiki'));
  return { status: 'saved' };
}
