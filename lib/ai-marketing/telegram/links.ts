import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { loadActor } from '@/shared/auth/load-actor'
import { hasPermission, type ActorContext } from '@/shared/auth/guards'
import { telegramBotToken } from '@/lib/ai-marketing/telegram/bot'
import { linkSeal, safeEqual } from '@/lib/ai-marketing/telegram/card'

/**
 * Which staff account a Telegram account belongs to. One USER-scoped row in
 * `setting_values` per person (no new table), sealed with the bot token.
 * Owner 22/12/2026: for now only Quản trị viên cấp cao may approve this way.
 */
const KEY = 'telegram.approver_link'
type Link = { telegramId: number; seal: string }
const admin = () => getAdminSupabaseClient() as unknown as SupabaseClient

export const mayApproveOnTelegram = (actor: ActorContext) => actor.roles.includes('SUPER_ADMIN') && hasPermission(actor, 'content.article.publish')

async function definitionId(create: boolean): Promise<string | null> {
  const db = admin()
  const { data, error } = await db.from('setting_definitions').select('id').eq('key', KEY).maybeSingle()
  if (error) throw new Error(error.message)
  if (data || !create) return (data as { id: string } | null)?.id ?? null
  const { data: made, error: insertError } = await db
    .from('setting_definitions')
    .insert({ key: KEY, namespace: 'telegram', value_type: 'JSON', visibility: 'INTERNAL', description: 'Tài khoản Telegram dùng để duyệt bài (tự ghi khi bấm Kết nối, có mã niêm phong, không sửa tay)' })
    .select('id')
    .single()
  if (insertError) throw new Error(insertError.message)
  return (made as { id: string }).id
}

async function allLinks(): Promise<{ userId: string; telegramId: number }[]> {
  const token = telegramBotToken()
  const def = await definitionId(false)
  if (!token || !def) return []
  const { data, error } = await admin().from('setting_values').select('scope_resource_id, value').eq('setting_definition_id', def).eq('scope_level', 'USER')
  if (error) throw new Error(error.message)
  return ((data ?? []) as { scope_resource_id: string | null; value: Partial<Link> | null }[]).flatMap((r) => {
    const id = r.value?.telegramId
    if (!r.scope_resource_id || typeof id !== 'number' || typeof r.value?.seal !== 'string') return []
    return safeEqual(r.value.seal, linkSeal(token, r.scope_resource_id, id)) ? [{ userId: r.scope_resource_id, telegramId: id }] : []
  })
}

export async function saveLink(userId: string, telegramId: number) {
  const token = telegramBotToken()
  if (!token) throw new Error('Máy chủ chưa có TELEGRAM_BOT_TOKEN.')
  const def = await definitionId(true)
  const db = admin()
  // One Telegram account stands for one person only.
  for (const l of await allLinks()) if (l.telegramId === telegramId && l.userId !== userId) await removeLink(l.userId)
  const { error } = await db
    .from('setting_values')
    .upsert({ setting_definition_id: def, scope_level: 'USER', scope_resource_id: userId, value: { telegramId, seal: linkSeal(token, userId, telegramId) }, updated_by: userId }, { onConflict: 'setting_definition_id,scope_level,scope_resource_id' })
  if (error) throw new Error(error.message)
}

export async function removeLink(userId: string) {
  const def = await definitionId(false)
  if (!def) return
  const { error } = await admin().from('setting_values').delete().eq('setting_definition_id', def).eq('scope_level', 'USER').eq('scope_resource_id', userId)
  if (error) throw new Error(error.message)
}

export const isLinked = async (userId: string) => (await allLinks()).some((l) => l.userId === userId)

/** The staff member behind a Telegram account, with the permissions they hold right now; null = not allowed. */
export async function actorOfTelegram(telegramId: number): Promise<ActorContext | null> {
  const link = (await allLinks()).find((l) => l.telegramId === telegramId)
  return link ? approver(link.userId) : null
}

export async function approver(userId: string): Promise<ActorContext | null> {
  try {
    const actor = await loadActor(getAdminSupabaseClient(), userId)
    return mayApproveOnTelegram(actor) ? actor : null
  } catch {
    return null
  }
}

/** Private chats that receive new drafts. */
export async function approverChats(): Promise<number[]> {
  const out: number[] = []
  for (const l of await allLinks()) if (await approver(l.userId)) out.push(l.telegramId)
  return out
}
