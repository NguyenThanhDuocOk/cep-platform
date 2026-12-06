import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from '@/lib/supabase/config';
import { lessonFields, mediaKinds, type Lesson, type Media, type Track } from './model';

function publicClient() {
  const config = supabaseConfig();
  if (!config) throw new Error('Learning configuration unavailable');
  return createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}

export async function catalog(track: Track) {
  const { data, error } = await publicClient().from('learning_lessons')
    .select('id,title,chapter,language').eq('track', track).eq('status','published')
    .order('chapter').order('created_at').order('id');
  if (error) throw new Error('Learning catalog unavailable');
  return data;
}

export async function publicLesson(track: Track, id: string) {
  const client = publicClient();
  const { data, error } = await client.from('learning_lessons').select(lessonFields)
    .eq('track', track).eq('id',id).eq('status','published').maybeSingle<Lesson>();
  if (error) throw new Error('Learning lesson unavailable');
  return data && { lesson: data, urls: await mediaUrls(client, data) };
}

export async function mediaUrls(client: SupabaseClient, lesson: Lesson) {
  const urls: Partial<Record<Media, string>> = {};
  await Promise.all(mediaKinds.map(async kind => {
    const path = lesson[kind];
    if (!path) return;
    const { data, error } = await client.storage.from('learning').createSignedUrl(path, 3600);
    if (error || !data) throw new Error('Media unavailable');
    urls[kind] = data.signedUrl;
  }));
  return urls;
}
