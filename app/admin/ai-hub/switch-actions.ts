'use server'

import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { ALL_AI } from '@/lib/ai-hub/switch-rules'
import { AI_CONTROL_PERMISSION, AI_WORKERS } from '@/lib/ai-hub/registry'

export type SwitchResult = { ok: boolean; message: string }

/** Turns one AI, or 'all', on or off. RLS (policies/0042) checks the same permission again. */
export async function setAiSwitchAction(key: string, on: boolean, reason: string): Promise<SwitchResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, AI_CONTROL_PERMISSION)) return { ok: false, message: 'Bạn không có quyền bật/tắt AI.' }
    const name = key === ALL_AI ? 'tất cả AI' : AI_WORKERS.find((w) => w.key === key)?.name
    if (!name) return { ok: false, message: 'Không có AI này.' }
    const why = on ? null : reason.trim().slice(0, 300) || null
    const db = (await getServerSupabaseClient()) as unknown as SupabaseClient
    const { error } = await db.from('ai_switches').upsert({ website_id: cmsWebsiteId(), worker_key: key, is_on: on, reason: why }, { onConflict: 'website_id,worker_key' })
    if (error) {
      const missing = error.code === '42P01' || error.code === 'PGRST205'
      return { ok: false, message: missing ? 'Công tắc chưa bật trên hệ thống (cần chạy SQL 0059).' : 'Chưa lưu được công tắc. Thử lại sau ít phút.' }
    }
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: cmsWebsiteId(), action: on ? 'ai_hub.switched_on' : 'ai_hub.switched_off', entityType: 'ai_switch', requestId: newRequestId(), source: 'admin-ui', reason: [key, why].filter(Boolean).join(': ') })
    revalidatePath('/admin/ai-hub', 'layout')
    return { ok: true, message: on ? `Đã bật ${name}.` : `Đã tắt ${name}.` }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
