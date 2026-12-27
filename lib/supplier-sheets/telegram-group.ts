import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getLeadDatabaseEnv } from '@/shared/env'
import { hasPermission } from '@/shared/auth/guards'
import { loadActor } from '@/shared/auth/load-actor'
import { newRequestId } from '@/shared/http/request-id'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { sendHtml, telegramBotToken } from '@/lib/ai-marketing/telegram/bot'
import { linkSeal, readStartCode, safeEqual } from '@/lib/ai-marketing/telegram/card'

/**
 * Which Telegram group gets "Nhắc lịch nhà cung cấp". One WEBSITE-scoped row in
 * `setting_values`, sealed with the bot token: the messages carry Com, so a row
 * edited by hand must not send them to another group. Set by a button in Admin
 * that opens Telegram's own "add the bot to a group" screen.
 */
const KEY = 'telegram.supplier_group'
export const GROUP_CODE = 'supplier-group'
export const GROUP_PERMISSION = 'group_tour.cost.update'
export type SupplierGroup = { chatId: number; title: string }

const admin = () => getAdminSupabaseClient() as unknown as SupabaseClient
const seal = (token: string, websiteId: string, chatId: number) => linkSeal(token, `${GROUP_CODE}:${websiteId}`, chatId)

async function definitionId(create: boolean): Promise<string | null> {
  const { data, error } = await admin().from('setting_definitions').select('id').eq('key', KEY).maybeSingle()
  if (error) throw new Error(error.message)
  if (data || !create) return (data as { id: string } | null)?.id ?? null
  const { data: made, error: failed } = await admin()
    .from('setting_definitions')
    .insert({ key: KEY, namespace: 'telegram', value_type: 'JSON', visibility: 'INTERNAL', description: 'Nhóm Telegram nhận nhắc lịch nhà cung cấp (tự ghi khi bấm Nối nhóm, có mã niêm phong, không sửa tay)' })
    .select('id')
    .single()
  if (failed) throw new Error(failed.message)
  return (made as { id: string }).id
}

export async function linkedGroup(websiteId: string): Promise<SupplierGroup | null> {
  const token = telegramBotToken()
  const definition = token ? await definitionId(false) : null
  if (!token || !definition) return null
  const { data, error } = await admin().from('setting_values').select('value').eq('setting_definition_id', definition).eq('scope_level', 'WEBSITE').eq('scope_resource_id', websiteId).maybeSingle()
  if (error) throw new Error(error.message)
  const v = (data as { value: { chatId?: unknown; title?: unknown; seal?: unknown } | null } | null)?.value
  if (typeof v?.chatId !== 'number' || typeof v.seal !== 'string' || !safeEqual(v.seal, seal(token, websiteId, v.chatId))) return null
  return { chatId: v.chatId, title: String(v.title ?? '') }
}

async function saveGroup(websiteId: string, group: SupplierGroup, userId?: string) {
  const token = telegramBotToken()!
  const { error } = await admin()
    .from('setting_values')
    .upsert(
      { setting_definition_id: await definitionId(true), scope_level: 'WEBSITE', scope_resource_id: websiteId, value: { ...group, seal: seal(token, websiteId, group.chatId) }, ...(userId ? { updated_by: userId } : {}) },
      { onConflict: 'setting_definition_id,scope_level,scope_resource_id' },
    )
  if (error) throw new Error(error.message)
}

export type GroupUpdate = { message?: { text?: string; from?: { id: number; is_bot?: boolean }; chat: { id: number; type: string; title?: string }; migrate_to_chat_id?: number } }

/** Telegram updates from groups. true = handled here; everything a group says apart from our own code is ignored. */
export async function handleGroupUpdate(update: GroupUpdate): Promise<boolean> {
  const m = update.message
  if (!m || !['group', 'supergroup'].includes(m.chat.type)) return false
  const token = telegramBotToken()
  const websiteId = getLeadDatabaseEnv()?.websiteId
  if (!token || !websiteId) return true

  // Telegram gives a group a new number when it grows into a "supergroup".
  if (m.migrate_to_chat_id) {
    const group = await linkedGroup(websiteId)
    if (group?.chatId === m.chat.id) await saveGroup(websiteId, { ...group, chatId: m.migrate_to_chat_id })
    return true
  }

  const code = /^\/start(?:@\w+)?\s+(\S+)$/.exec(m.text?.trim() ?? '')?.[1]
  const userId = code && !m.from?.is_bot ? readStartCode(token, code, Date.now(), GROUP_CODE) : null
  if (!userId) return true
  const actor = await loadActor(getAdminSupabaseClient(), userId).catch(() => null)
  if (!actor || !hasPermission(actor, GROUP_PERMISSION)) return true
  const title = (m.chat.title ?? 'Nhóm Telegram').slice(0, 120)
  await saveGroup(websiteId, { chatId: m.chat.id, title }, userId)
  await recordAuditLog({ actorUserId: userId, organizationId: actor.organizationId, websiteId, action: 'supplier.telegram_group.linked', entityType: 'website', entityId: websiteId, requestId: newRequestId(), source: 'system', reason: title })
  await sendHtml(m.chat.id, '✅ Nhóm này sẽ nhận nhắc lịch nhà cung cấp: tour sắp hết lịch, ngày mới, giá và Com thay đổi.\nTin có Com, nên chỉ mời người được xem giá vốn.')
  return true
}
