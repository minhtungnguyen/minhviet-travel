'use server'

import { revalidatePath } from 'next/cache'
import { SITE_URL } from '@/constants/seo'
import { resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { callTelegram, telegramBotToken } from '@/lib/ai-marketing/telegram/bot'
import { makeStartCode, webhookSecret } from '@/lib/ai-marketing/telegram/card'
import { mayApproveOnTelegram, removeLink } from '@/lib/ai-marketing/telegram/links'

export type TelegramConnectResult = { ok: true; url?: string; message: string } | { ok: false; message: string }
const PATH = '/admin/ai-hub/truyen-thong'
const WEBHOOK_URL = `${SITE_URL}/api/telegram/webhook`

/**
 * "Kết nối Telegram của tôi": registers this website as the place Telegram
 * sends button presses (once), then returns the personal t.me link.
 */
export async function connectTelegramAction(): Promise<TelegramConnectResult> {
  try {
    const actor = await resolveActor()
    if (!mayApproveOnTelegram(actor)) return { ok: false, message: 'Chỉ Quản trị viên cấp cao kết nối được.' }
    const token = telegramBotToken()
    if (!token) return { ok: false, message: 'Máy chủ chưa có TELEGRAM_BOT_TOKEN.' }
    const [me, hook] = await Promise.all([callTelegram<{ username: string }>('getMe'), callTelegram<{ url: string }>('getWebhookInfo')])
    // Another system may be using the bot: never take it over silently.
    if (hook.url && hook.url !== WEBHOOK_URL) return { ok: false, message: 'Bot này đang nối với một hệ thống khác, nên chưa thay đổi gì. Báo kỹ thuật kiểm tra.' }
    await callTelegram('setWebhook', { url: WEBHOOK_URL, secret_token: webhookSecret(token), allowed_updates: ['message', 'callback_query'], max_connections: 5, ...(hook.url ? {} : { drop_pending_updates: true }) })
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, action: 'telegram.approver.link_requested', entityType: 'user_profile', entityId: actor.userId, requestId: newRequestId(), source: 'admin-ui' })
    return { ok: true, url: `https://t.me/${me.username}?start=${makeStartCode(token, actor.userId)}`, message: 'Mở liên kết rồi bấm Start (Bắt đầu) trong Telegram. Liên kết chỉ dành cho anh/chị, có hiệu lực 15 phút.' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

export async function disconnectTelegramAction(): Promise<TelegramConnectResult> {
  try {
    const actor = await resolveActor()
    await removeLink(actor.userId)
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, action: 'telegram.approver.unlinked', entityType: 'user_profile', entityId: actor.userId, requestId: newRequestId(), source: 'admin-ui' })
    revalidatePath(PATH)
    return { ok: true, message: 'Đã ngắt kết nối.' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
