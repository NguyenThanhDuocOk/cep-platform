'use server';
import { revalidatePath } from 'next/cache';
import { readUserContext } from '@/features/auth/session';
import { isLocale, type Locale } from '@/i18n/config';
import { isTrack, mediaKinds, mediaTypes, uuid, type Media } from './model';

export async function saveDraft(form: FormData, draft?: { id: string; version: number }) {
  const ctx = await readUserContext(true);
  if (!ctx?.permissions.includes('learning.edit')) return false;
  const value = (key: string) => String(form.get(key) ?? '').trim();
  if (draft) {
    if (!uuid.test(draft.id) || !Number.isSafeInteger(draft.version)) return false;
    const { data, error } = await ctx.client.rpc('learning_edit_draft', {
      lesson_id: draft.id, expected_version: draft.version, new_chapter: value('chapter'),
      new_title: value('title'), new_objective: value('objective'),
      new_source: value('source'), new_body: value('body'),
    });
    if (error) return false;
    return data === true ? true : 'outdated';
  }
  const track = value('track'), language = value('language'), previous = value('previous');
  if (!isTrack(track) || !isLocale(language) || (previous && !uuid.test(previous))) return false;
  const { error } = await ctx.client.from('learning_lessons').insert({
    track, language, previous_id: previous || null, title: value('title'), chapter: value('chapter'),
    source: value('source'), objective: value('objective'), body: value('body'),
  });
  return !error;
}

export async function uploadTicket(id: string, kind: Media) {
  if (!uuid.test(id) || !mediaKinds.includes(kind)) return null;
  const ctx = await readUserContext(true);
  if (!ctx?.permissions.includes('learning.edit')) return null;
  const { data, error } = await ctx.client.storage.from('learning')
    .createSignedUploadUrl(id + '/' + mediaTypes[kind].name);
  return error ? null : data?.signedUrl;
}

export async function transition(locale: Locale, id: string, operation: 'submit'|'publish'|'reject', files: Media[] = []) {
  if (!isLocale(locale) || !uuid.test(id) || !['submit','publish','reject'].includes(operation)
    || !Array.isArray(files) || files.length > 3 || files.some(kind => !mediaKinds.includes(kind))) return false;
  const ctx = await readUserContext(true);
  const permission = operation === 'submit' ? 'learning.edit' : 'learning.publish';
  if (!ctx?.permissions.includes(permission)) return false;
  const {error} = await ctx.client.rpc('learning_transition', {
    lesson_id: id, operation, attachments: files.map(kind => mediaTypes[kind].name),
  });
  if (!error) revalidatePath('/[locale]/learning','layout');
  return !error;
}

export async function archiveDraft(id: string) {
  if (!uuid.test(id)) return false;
  const ctx = await readUserContext(true);
  if (!ctx?.permissions.includes('learning.edit')) return false;
  const { data, error } = await ctx.client.rpc('learning_archive_draft', { lesson_id: id });
  if (!error) revalidatePath('/[locale]/admin/learning', 'page');
  return !error && data === true;
}
