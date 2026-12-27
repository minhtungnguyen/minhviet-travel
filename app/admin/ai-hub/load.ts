import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { CHANNEL_SPECS, type ShareChannel } from '@/lib/share-kit/share-kit'
import type { WaitingGroup } from '@/lib/ai-hub/control-room'

/** Social posts waiting for approval, written by an AI or by a colleague. */
export async function loadPendingShares(client: SupabaseClient): Promise<WaitingGroup[]> {
  const { data } = await client.from('share_kit_posts').select('id, content_title, channel').eq('website_id', cmsWebsiteId()).eq('status', 'pending').order('updated_at', { ascending: false }).limit(100)
  const href = '/admin/chia-se?tab=cho-duyet'
  const items = ((data ?? []) as { id: string; content_title: string; channel: string }[]).map((r) => ({ key: r.id, title: `${CHANNEL_SPECS[r.channel as ShareChannel]?.label ?? r.channel}: ${r.content_title}`, href }))
  return items.length ? [{ key: 'share-kit', label: 'Bài mạng xã hội', href, items }] : []
}
