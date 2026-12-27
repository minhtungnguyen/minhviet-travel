'use server'

import { revalidatePath } from 'next/cache'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId, getCmsPageContent } from '@/lib/cms/page-content'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { SITE_URL } from '@/constants/seo'
import { getShareSource } from '@/lib/share-kit/sources'
import { SHARE_KIT_CMS_KEY, shareTemplate, type ShareKitContent } from '@/lib/share-kit/share-kit-content'
import {
  buildCaption,
  CHANNEL_SPECS,
  buildHashtags,
  buildShareUrl,
  checkPost,
  defaultCampaign,
  isShareChannel,
  isShareFormContentType,
  isValidCampaign,
  slugifyCampaign,
  toHashtag,
  type ShareChannel,
} from '@/lib/share-kit/share-kit'
import { shareKitClient } from '@/app/admin/chia-se/load'
import { vnLocalToIso } from '@/lib/marketing/calendar'

export type ShareKitActionResult = { ok: boolean; message: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const NO_PERMISSION: ShareKitActionResult = { ok: false, message: 'Bạn không có quyền dùng Bộ chia sẻ.' }

/** Trigger messages (migration 0040) are already Vietnamese: show them as they are. */
function failure(error: unknown): ShareKitActionResult {
  const text = error instanceof Error ? error.message : typeof error === 'object' && error && 'message' in error ? String((error as { message: unknown }).message) : ''
  return { ok: false, message: text || 'Có lỗi xảy ra.' }
}

async function audit(actor: Awaited<ReturnType<typeof resolveActor>>, action: string, entityId: string, reason?: string) {
  await recordAuditLog({
    actorUserId: actor.userId,
    organizationId: actor.organizationId,
    websiteId: cmsWebsiteId(),
    action,
    entityType: 'share_kit_post',
    entityId,
    requestId: newRequestId(),
    source: 'admin-ui',
    reason,
  })
}

/** "Tạo bài chia sẻ": one draft per chosen channel, caption and link built from the published page. */
export async function createShareKitAction(_prev: ShareKitActionResult | null, formData: FormData): Promise<ShareKitActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'share_kit.create')) return NO_PERMISSION
    const [type, ref] = String(formData.get('content') ?? '').split('::')
    if (!isShareFormContentType(type) || !ref) return { ok: false, message: 'Hãy chọn bài tin, tour ghép hoặc ưu đãi cần chia sẻ.' }
    const channels = formData.getAll('channel').filter(isShareChannel)
    if (channels.length === 0) return { ok: false, message: 'Chọn ít nhất một kênh.' }
    const source = await getShareSource(type, ref)
    if (!source) return { ok: false, message: 'Không tìm thấy nội dung này trên website (có thể đã ẩn hoặc hết hạn).' }
    const typed = slugifyCampaign(String(formData.get('campaign') ?? ''))
    const campaign = typed || defaultCampaign(source)
    if (!isValidCampaign(campaign)) return { ok: false, message: 'Tên chiến dịch chỉ gồm chữ không dấu, số và dấu gạch ngang.' }

    const [content, site] = await Promise.all([getCmsPageContent(SHARE_KIT_CMS_KEY) as unknown as Promise<ShareKitContent>, getSiteInfo()])
    const hashtags = buildHashtags(content.hashtags.brand, content.hashtags[type], source.tagWords)
    const rows = channels.map((channel) => {
      const shareUrl = buildShareUrl(SITE_URL, source.path, channel, campaign)
      return {
        website_id: cmsWebsiteId(),
        content_type: type,
        content_ref: source.ref,
        content_title: source.title.slice(0, 300),
        content_path: source.path,
        channel,
        caption: buildCaption({ source, channel, template: shareTemplate(content, channel), hashtags, shareUrl, hotline: site.hotline.display }),
        // Only the tags this channel's caption uses (CHANNEL_SPECS.recommendedHashtags).
        hashtags: hashtags.slice(0, CHANNEL_SPECS[channel].recommendedHashtags),
        utm_campaign: campaign,
        share_url: shareUrl,
        image_url: source.image?.src ?? null,
        status: 'draft',
      }
    })
    const client = await shareKitClient()
    const { data, error } = await client.from('share_kit_posts').insert(rows).select('id')
    if (error) return failure(error)
    for (const r of (data ?? []) as { id: string }[]) await audit(actor, 'share_kit.create', r.id, `${type}:${source.ref}`)
    revalidatePath('/admin/chia-se')
    return { ok: true, message: `Đã tạo ${rows.length} bài nháp. Kiểm tra nội dung rồi bấm "Gửi duyệt".` }
  } catch (error) {
    return failure(error)
  }
}

async function update(id: string, patch: Record<string, unknown>, action: string, okMessage: string, permission: 'share_kit.create' | 'share_kit.approve' | 'any', reason?: string): Promise<ShareKitActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã bài không hợp lệ.' }
    const actor = await resolveActor()
    const allowed = permission === 'any' ? hasPermission(actor, 'share_kit.create') || hasPermission(actor, 'share_kit.approve') : hasPermission(actor, permission)
    if (!allowed) return NO_PERMISSION
    const client = await shareKitClient()
    const { data, error } = await client.from('share_kit_posts').update(patch).eq('id', id).eq('website_id', cmsWebsiteId()).select('id, status')
    if (error) return failure(error)
    if (!data || data.length === 0) return { ok: false, message: 'Không tìm thấy bài hoặc bạn không có quyền sửa.' }
    await audit(actor, action, id, reason)
    revalidatePath('/admin/chia-se')
    const status = (data[0] as { status: string }).status
    return { ok: true, message: action === 'share_kit.edit' && status === 'pending' ? 'Đã lưu. Bài cần được duyệt lại trước khi đăng.' : okMessage }
  } catch (error) {
    return failure(error)
  }
}

export async function saveShareKitPostAction(id: string, channel: ShareChannel, caption: string, hashtagText: string, campaignText: string, contentPath: string): Promise<ShareKitActionResult> {
  if (!isShareChannel(channel)) return { ok: false, message: 'Kênh không hợp lệ.' }
  const hashtags = [...new Set(hashtagText.split(/[\s,]+/).map((t) => toHashtag(t)).filter((t): t is string => Boolean(t)))].slice(0, 30)
  const campaign = slugifyCampaign(campaignText)
  if (!isValidCampaign(campaign)) return { ok: false, message: 'Tên chiến dịch chỉ gồm chữ không dấu, số và dấu gạch ngang.' }
  if (!contentPath.startsWith('/')) return { ok: false, message: 'Đường dẫn nội dung không hợp lệ.' }
  const errors = checkPost({ channel, caption, hashtags, image: { src: 'x' } }).filter((w) => w.level === 'error')
  if (errors.length) return { ok: false, message: errors[0].message }
  return update(
    id,
    { caption: caption.trim(), hashtags, utm_campaign: campaign, share_url: buildShareUrl(SITE_URL, contentPath, channel, campaign) },
    'share_kit.edit',
    'Đã lưu.',
    'share_kit.create',
  )
}

export async function submitShareKitPostAction(id: string) {
  return update(id, { status: 'pending' }, 'share_kit.submit', 'Đã gửi duyệt.', 'share_kit.create')
}

export async function reviewShareKitPostAction(id: string, decision: 'approved' | 'rejected', note: string) {
  const reviewNote = note.trim().slice(0, 500) || null
  if (decision === 'rejected' && !reviewNote) return { ok: false, message: 'Ghi lý do trả lại để người soạn biết cần sửa gì.' }
  return update(id, { status: decision, review_note: reviewNote }, decision === 'approved' ? 'share_kit.approve' : 'share_kit.reject', decision === 'approved' ? 'Đã duyệt. Nhân viên có thể sao chép và đăng.' : 'Đã trả lại cho người soạn.', 'share_kit.approve', reviewNote ?? undefined)
}

export async function markShareKitPostSharedAction(id: string, postUrl: string) {
  const url = postUrl.trim()
  if (url && !/^https:\/\/\S{4,590}$/.test(url)) return { ok: false, message: 'Link bài đăng phải bắt đầu bằng https://' }
  return update(id, { status: 'shared', shared_post_url: url || null }, 'share_kit.shared', 'Đã ghi nhận bài đã đăng.', 'share_kit.create')
}

export async function archiveShareKitPostAction(id: string) {
  return update(id, { status: 'archived' }, 'share_kit.archive', 'Đã chuyển vào lưu trữ.', 'any')
}

/** "Giờ hẹn đăng" (migration 0056): when staff plan to post it by hand. Empty clears it. */
export async function scheduleShareKitPostAction(id: string, localTime: string) {
  const trimmed = localTime.trim()
  const at = trimmed ? vnLocalToIso(trimmed) : null
  if (trimmed && !at) return { ok: false, message: 'Giờ hẹn không hợp lệ.' }
  if (at && new Date(at).getTime() < Date.now() - 5 * 60_000) return { ok: false, message: 'Giờ hẹn đã qua, chọn giờ khác.' }
  return update(id, { scheduled_at: at }, 'share_kit.schedule', at ? 'Đã lưu giờ hẹn đăng.' : 'Đã bỏ giờ hẹn.', 'any', at ?? undefined)
}
