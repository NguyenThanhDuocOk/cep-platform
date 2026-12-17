import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from '@/lib/supabase/config';

export async function sweepWikiMedia() {
  const config = supabaseConfig();
  const secret = process.env.CEP_SUPABASE_ADMIN_SECRET;
  if (!config || !secret?.startsWith('sb_secret_')) return;
  const admin = createClient(config.url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  await cleanWikiMedia(admin).catch(() => {});
}

export async function cleanWikiMedia(admin: SupabaseClient, failedAsset: string | null = null) {
  const { data, error } = await admin.rpc('wiki_claim_media_cleanup', { failed_asset: failedAsset });
  if (error || !Array.isArray(data)) return;
  for (const asset of data as { id: string; path: string }[]) {
    const removed = await admin.storage.from('wiki-media').remove([asset.path]);
    if (!removed.error) await admin.rpc('wiki_complete_media_cleanup', { asset: asset.id });
  }
}
