'use server'

import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getLeadDatabaseEnv } from '@/shared/env'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { refreshProductTags } from '@/lib/product-tags/run'

export type RefreshResult = { ok: boolean; message: string }

/**
 * "Tính lại ngay": same job as the nightly run, for staff who may change
 * settings (e.g. right after editing a threshold). Writes with the service
 * role because the tag table has no staff write policy (policies/0050).
 */
export async function refreshProductTagsAction(): Promise<RefreshResult> {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'settings.website.update')) return { ok: false, message: 'Bạn không có quyền tính lại nhãn.' }
  const db = getLeadDatabaseEnv()
  if (!db) return { ok: false, message: 'Thiếu cấu hình database.' }
  try {
    const r = await refreshProductTags(getAdminSupabaseClient() as unknown as SupabaseClient, db.websiteId)
    await recordAuditLog({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: db.websiteId,
      action: 'product_tags.refresh',
      entityType: 'product_popularity_tags',
      entityId: db.websiteId,
      requestId: newRequestId(),
      source: 'admin-ui',
      reason: `tags=${r.tags}`,
    })
    expirePublicData('product-tags')
    revalidatePath('/admin/san-pham-quan-tam')
    for (const p of ['/tour-ghep-quoc-te', '/tour-ghep-trong-nuoc', '/hotels', '/cruises', '/ve-vui-choi']) revalidatePath(p, 'layout')
    if (!r.enabled) return { ok: true, message: 'Nhãn đang tắt trong Cài đặt, web không hiện nhãn nào.' }
    return { ok: true, message: r.tags > 0 ? `Đã tính lại: ${r.tags} sản phẩm có nhãn.` : 'Đã tính lại: chưa sản phẩm nào đủ ngưỡng, web chưa hiện nhãn.' }
  } catch (error) {
    console.error('[product-tags] refresh failed', error instanceof Error ? error.message : error)
    return { ok: false, message: 'Không tính được nhãn. Có thể migration 0070 chưa chạy trên database.' }
  }
}
