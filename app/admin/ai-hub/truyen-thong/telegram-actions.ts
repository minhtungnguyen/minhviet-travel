'use server'

import { revalidatePath } from 'next/cache'
import { resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { makeStartCode } from '@/lib/ai-marketing/telegram/card'
import { mayApproveOnTelegram, removeLink } from '@/lib/ai-marketing/telegram/links'
import { connectBot } from '@/lib/ai-marketing/telegram/webhook'

export type TelegramConnectResult = { ok: true; url?: string; message: string } | { ok: false; message: string }
const PATH = '/admin/ai-hub/truyen-thong'

/**
 * "Kết nối Telegram của tôi": registers this website as the place Telegram
 * sends button presses (once), then returns the personal t.me link.
 */
export async function connectTelegramAction(): Promise<TelegramConnectResult> {
  try {
    const actor = await resolveActor()
    if (!mayApproveOnTelegram(actor)) return { ok: false, message: 'Chỉ Quản trị viên cấp cao kết nối được.' }
    const { token, username } = await connectBot()
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, action: 'telegram.approver.link_requested', entityType: 'user_profile', entityId: actor.userId, requestId: newRequestId(), source: 'admin-ui' })
    return { ok: true, url: `https://t.me/${username}?start=${makeStartCode(token, actor.userId)}`, message: 'Mở liên kết rồi bấm Start (Bắt đầu) trong Telegram. Liên kết chỉ dành cho anh/chị, có hiệu lực 15 phút.' }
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
