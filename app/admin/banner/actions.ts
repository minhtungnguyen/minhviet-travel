'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { ZodError } from 'zod'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { PROMO_BANNERS_CACHE_TAG } from '@/lib/promo/get-promo-banners'
import { promoBannerInputSchema } from '@/lib/promo/promo-banners'
import { bannerClient } from '@/app/admin/banner/load'

export type BannerActionResult =
  | { ok: true; id?: string; message: string }
  | { ok: false; message: string; errors?: { path: string; message: string }[] }

const NO_PERMISSION: BannerActionResult = { ok: false, message: 'Bạn không có quyền quản lý banner quảng cáo.' }

function refresh() {
  updateTag(PROMO_BANNERS_CACHE_TAG)
  // Pages are ISR; refresh them now rather than in 5 minutes.
  revalidatePath('/', 'layout')
  revalidatePath('/admin/banner')
}

async function audit(action: string, entityId: string | null, userId: string, organizationId: string | null) {
  await recordAuditLog({
    actorUserId: userId,
    organizationId,
    websiteId: cmsWebsiteId(),
    action,
    entityType: 'promo_banner',
    entityId,
    requestId: newRequestId(),
    source: 'admin-ui',
  })
}

export async function saveBannerAction(id: string | null, input: unknown): Promise<BannerActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'cms.banner.manage')) return NO_PERMISSION
    const v = promoBannerInputSchema.parse(input)
    const row = {
      placement: v.placement,
      name: v.name,
      image_desktop: v.imageDesktop,
      image_mobile: v.imageMobile,
      alt: v.alt,
      link_url: v.linkUrl,
      open_in_new_tab: v.openInNewTab,
      is_sponsored: v.isSponsored,
      sponsor_name: v.isSponsored ? v.sponsorName : null,
      badge_label: v.isSponsored ? null : v.badgeLabel,
      utm_source: v.utmSource,
      utm_medium: v.utmMedium,
      utm_campaign: v.utmCampaign,
      target_paths: v.targetPaths,
      starts_at: v.startsAt,
      ends_at: v.endsAt,
      position: v.position,
      is_active: v.isActive,
      updated_by: actor.userId,
    }
    const client = await bannerClient()
    let savedId = id
    if (id) {
      const { error } = await client.from('promo_banners').update(row).eq('id', id)
      if (error) throw new Error(error.message)
    } else {
      const { data, error } = await client
        .from('promo_banners')
        .insert({ ...row, website_id: cmsWebsiteId(), created_by: actor.userId })
        .select('id')
        .single()
      if (error) throw new Error(error.message)
      savedId = String(data.id)
    }
    await audit(id ? 'promo_banner.update' : 'promo_banner.create', savedId, actor.userId, actor.organizationId)
    refresh()
    return { ok: true, id: savedId ?? undefined, message: 'Đã lưu banner.' }
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        ok: false,
        message: 'Có ô chưa hợp lệ, xem các dòng báo đỏ.',
        errors: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      }
    }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

export async function setBannerActiveAction(id: string, isActive: boolean): Promise<BannerActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'cms.banner.manage')) return NO_PERMISSION
    const client = await bannerClient()
    const { error } = await client.from('promo_banners').update({ is_active: isActive, updated_by: actor.userId }).eq('id', id)
    if (error) throw new Error(error.message)
    await audit(isActive ? 'promo_banner.activate' : 'promo_banner.deactivate', id, actor.userId, actor.organizationId)
    refresh()
    return { ok: true, message: isActive ? 'Đã bật banner.' : 'Đã tắt banner.' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

export async function deleteBannerAction(id: string): Promise<BannerActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'cms.banner.manage')) return NO_PERMISSION
    const client = await bannerClient()
    const { error } = await client
      .from('promo_banners')
      .update({ deleted_at: new Date().toISOString(), is_active: false, updated_by: actor.userId })
      .eq('id', id)
    if (error) throw new Error(error.message)
    await audit('promo_banner.delete', id, actor.userId, actor.organizationId)
    refresh()
    return { ok: true, message: 'Đã chuyển banner vào Thùng rác.' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
