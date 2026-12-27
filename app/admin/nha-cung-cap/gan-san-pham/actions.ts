'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { ZodError } from 'zod'
import { resolveActor } from '@/shared/auth/session'
import { expirePublicData } from '@/shared/cache/public-data'
import { newRequestId } from '@/shared/http/request-id'
import { SCHEDULED_COMBOS_TAG } from '@/lib/scheduled-combos/public'
import type { LinkOutcome, LinkRequest } from '@/lib/suppliers/product-links-service'
import { loadProductLinks } from '@/app/admin/nha-cung-cap/gan-san-pham/load'

export async function linkProductsAction(websiteId: string, request: LinkRequest): Promise<({ ok: true } & LinkOutcome) | { ok: false; message: string }> {
  try {
    const { service } = await loadProductLinks()
    const outcome = await service.link(await resolveActor(), websiteId, request, newRequestId())
    const saved = new Set(outcome.done.map((p) => p.kind))
    // The web never shows a supplier, so its pages stay; only the kept answers of the changed tables go.
    if (saved.has('TOUR')) expirePublicData('group-tours')
    if (saved.has('HOTEL') || saved.has('CRUISE')) expirePublicData('showroom')
    if (saved.has('COMBO')) updateTag(SCHEDULED_COMBOS_TAG)
    revalidatePath('/admin/nha-cung-cap', 'layout')
    return { ok: true, ...outcome }
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, message: error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ' }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
