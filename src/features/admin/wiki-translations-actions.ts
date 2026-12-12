'use server';
import { isLocale, type Locale } from '@/i18n/config';
import { authorizedWiki } from './wiki-auth';
import { sameProtectedValues, textHash, type Segment, type TranslationFile } from './wiki-translations-model';

export async function generateWikiTranslations(
  locale: Locale,
  source: Locale,
  target: Locale,
  segments: Segment[]
): Promise<
  | { status: 'ready'; file: TranslationFile }
  | { status: 'unavailable' | 'denied' | 'invalid' | 'failed' | 'rateLimited' }
> {
  const db = await authorizedWiki(locale, 'wiki.edit');
  if (!db) return { status: 'denied' };
  if (
    !isLocale(source) ||
    !isLocale(target) ||
    source === target ||
    !Array.isArray(segments) ||
    !segments.length ||
    segments.length > 500 ||
    segments.some(
      (item) => typeof item.source !== 'string' || typeof item.key !== 'string' || item.key.length > 250
    )
  )
    return { status: 'invalid' };
  const characters = segments.reduce((total, item) => total + item.source.length, 0);
  if (!characters || characters > 20000) return { status: 'invalid' };
  const endpoint = process.env.CEP_WIKI_TRANSLATE_URL;
  if (!endpoint) return { status: 'unavailable' };
  const url = URL.parse(endpoint);
  if (
    !url ||
    (url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)))
  )
    return { status: 'unavailable' };
  const hash = await textHash(
    JSON.stringify({
      endpoint,
      source,
      target,
      text: [...new Set(segments.filter((item) => !item.preserve).map((item) => item.source))].sort(),
    })
  );
  const reservation = await db.rpc('wiki_translation_request', { request_hash: hash, characters });
  if (reservation.error)
    return { status: reservation.error.code === 'PGRST202' ? 'unavailable' : 'rateLimited' };
  if (reservation.data?.cached) {
    const previous = reservation.data.cached as TranslationFile;
    return {
      status: 'ready',
      file: {
        format: 'cep-wiki-translations-v1',
        source,
        target,
        segments: segments.map((item) => ({
          ...item,
          translated: item.preserve
            ? item.source
            : (previous.segments.find((row) => row.source === item.source)?.translated ?? ''),
        })),
      },
    };
  }
  const unique = [...new Set(segments.filter((item) => !item.preserve).map((item) => item.source))];
  const translated = new Map<string, string>();
  try {
    for (let offset = 0; offset < unique.length; offset += 20) {
      const batch = unique.slice(offset, offset + 20);
      const response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(45000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q: batch,
          source: source === 'zh-cn' ? 'zh' : source,
          target: target === 'zh-cn' ? 'zh' : target,
          format: 'text',
          api_key: process.env.CEP_WIKI_TRANSLATE_API_KEY || undefined,
        }),
      });
      if (!response.ok || Number(response.headers.get('content-length')) > 200000)
        throw Error('Translation failed');
      const body = await response.text();
      if (body.length > 200000) throw Error('Translation response too large');
      const data = JSON.parse(body);
      const results: unknown[] = Array.isArray(data.translatedText)
        ? data.translatedText
        : [data.translatedText];
      if (results.length !== batch.length) throw Error('Translation response mismatch');
      batch.forEach((text, index) => {
        const output = results[index];
        if (typeof output !== 'string' || !output.trim() || !sameProtectedValues(text, output))
          throw Error('Protected content changed');
        translated.set(text, output);
      });
    }
    const file: TranslationFile = {
      format: 'cep-wiki-translations-v1',
      source,
      target,
      segments: segments.map((item) => ({
        ...item,
        translated: item.preserve ? item.source : translated.get(item.source)!,
      })),
    };
    const saved = await db.rpc('wiki_translation_request', {
      request_hash: hash,
      characters,
      completed: file,
    });
    if (saved.error) throw Error('Translation cache unavailable');
    return { status: 'ready', file };
  } catch {
    return { status: 'failed' };
  }
}
