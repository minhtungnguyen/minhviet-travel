'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { ZodError } from 'zod'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { PARTNERS_CACHE_TAG } from '@/lib/partners/get-partners'
import { partnerInputSchema } from '@/lib/partners/partners'
import { partnerClient } from '@/app/admin/doi-tac/load'

export type PartnerActionResult =
  | { ok: true; id?: string; message: string }
  | { ok: false; message: string; errors?: { path: string; message: string }[] }

const NO_PERMISSION: PartnerActionResult = { ok: false, message: 'Bạn không có quyền quản lý đối tác.' }
const fail = (error: unknown): PartnerActionResult => ({ ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' })

function refresh() {
  updateTag(PARTNERS_CACHE_TAG)
  revalidatePath('/', 'layout')
  revalidatePath('/admin/doi-tac')
}

async function audit(action: string, entityId: string | null, userId: string, organizationId: string | null) {
  await recordAuditLog({
    actorUserId: userId,
    organizationId,
    websiteId: cmsWebsiteId(),
    action,
    entityType: 'partner',
    entityId,
    requestId: newRequestId(),
    source: 'admin-ui',
  })
}

export async function savePartnerAction(id: string | null, input: unknown): Promise<PartnerActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'cms.partner.manage')) return NO_PERMISSION
    const v = partnerInputSchema.parse(input)
    const row = {
      name: v.name,
      category: v.category,
      logo_url: v.logoUrl,
      website_url: v.websiteUrl,
      show_on_home: v.showOnHome,
      position: v.position,
      is_active: v.isActive,
      updated_by: actor.userId,
    }
    const client = await partnerClient()
    let savedId = id
    if (id) {
      const { error } = await client.from('partners').update(row).eq('id', id)
      if (error) throw new Error(error.message)
    } else {
      const { data, error } = await client
        .from('partners')
        .insert({ ...row, website_id: cmsWebsiteId(), created_by: actor.userId })
        .select('id')
        .single()
      if (error) throw new Error(/duplicate|unique/i.test(error.message) ? 'Đã có đối tác cùng tên.' : error.message)
      savedId = String(data.id)
    }
    await audit(id ? 'partner.update' : 'partner.create', savedId, actor.userId, actor.organizationId)
    refresh()
    return { ok: true, id: savedId ?? undefined, message: 'Đã lưu đối tác.' }
  } catch (error) {
    if (error instanceof ZodError) {
      return { ok: false, message: 'Có ô chưa hợp lệ.', errors: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) }
    }
    return fail(error)
  }
}

export async function setPartnerFlagAction(id: string, flag: 'is_active' | 'show_on_home', value: boolean): Promise<PartnerActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'cms.partner.manage')) return NO_PERMISSION
    const client = await partnerClient()
    const { error } = await client.from('partners').update({ [flag]: value, updated_by: actor.userId }).eq('id', id)
    if (error) throw new Error(error.message)
    await audit(`partner.${flag}.${value ? 'on' : 'off'}`, id, actor.userId, actor.organizationId)
    refresh()
    return { ok: true, message: 'Đã cập nhật.' }
  } catch (error) {
    return fail(error)
  }
}

/** Swap positions with the neighbour in the same category. */
export async function movePartnerAction(id: string, direction: 'up' | 'down'): Promise<PartnerActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'cms.partner.manage')) return NO_PERMISSION
    const client = await partnerClient()
    const { data: me, error: e1 } = await client.from('partners').select('id, category').eq('id', id).single()
    if (e1) throw new Error(e1.message)
    const { data: list, error: e2 } = await client
      .from('partners')
      .select('id, position')
      .eq('website_id', cmsWebsiteId())
      .eq('category', me.category)
      .is('deleted_at', null)
      .order('position')
      .order('name')
    if (e2) throw new Error(e2.message)
    const ids = (list ?? []).map((r) => String(r.id))
    const i = ids.indexOf(id)
    const j = direction === 'up' ? i - 1 : i + 1
    if (i < 0 || j < 0 || j >= ids.length) return { ok: true, message: '' }
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    // Renumber the whole category so ties from the seed never block a move.
    for (const [position, partnerId] of ids.entries()) {
      const { error } = await client.from('partners').update({ position, updated_by: actor.userId }).eq('id', partnerId)
      if (error) throw new Error(error.message)
    }
    refresh()
    return { ok: true, message: 'Đã đổi thứ tự.' }
  } catch (error) {
    return fail(error)
  }
}

export async function deletePartnerAction(id: string): Promise<PartnerActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'cms.partner.manage')) return NO_PERMISSION
    const client = await partnerClient()
    const { error } = await client
      .from('partners')
      .update({ deleted_at: new Date().toISOString(), is_active: false, updated_by: actor.userId })
      .eq('id', id)
    if (error) throw new Error(error.message)
    await audit('partner.delete', id, actor.userId, actor.organizationId)
    refresh()
    return { ok: true, message: 'Đã chuyển đối tác vào Thùng rác.' }
  } catch (error) {
    return fail(error)
  }
}
