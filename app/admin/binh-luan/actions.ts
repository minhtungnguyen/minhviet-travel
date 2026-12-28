'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { COMMENTS_CACHE_TAG } from '@/lib/comments/get-comments'
import { normalizeText, type CommentStatus } from '@/lib/comments/comments'
import { commentClient } from '@/app/admin/binh-luan/load'

export type CommentModerationResult = { ok: true; message: string } | { ok: false; message: string }

const NO_PERMISSION: CommentModerationResult = { ok: false, message: 'Bạn không có quyền duyệt bình luận.' }
const fail = (error: unknown): CommentModerationResult => ({ ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' })

async function guard() {
  const actor = await resolveActor()
  return hasPermission(actor, 'comment.moderate') ? actor : null
}

async function refresh(id: string, action: string, actor: { userId: string; organizationId: string | null }) {
  const client = await commentClient()
  const { data } = await client.from('page_comments').select('page_path').eq('id', id).maybeSingle()
  updateTag(COMMENTS_CACHE_TAG)
  if (data?.page_path) revalidatePath(String(data.page_path))
  revalidatePath('/admin/binh-luan')
  await recordAuditLog({
    actorUserId: actor.userId,
    organizationId: actor.organizationId,
    websiteId: cmsWebsiteId(),
    action,
    entityType: 'page_comment',
    entityId: id,
    requestId: newRequestId(),
    source: 'admin-ui',
  })
}

export async function setCommentStatusAction(id: string, status: CommentStatus): Promise<CommentModerationResult> {
  try {
    const actor = await guard()
    if (!actor) return NO_PERMISSION
    const client = await commentClient()
    const { error } = await client
      .from('page_comments')
      .update({ status, moderated_by: actor.userId, moderated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) throw new Error(error.message)
    await refresh(id, `comment.${status.toLowerCase()}`, actor)
    return { ok: true, message: 'Đã cập nhật.' }
  } catch (error) {
    return fail(error)
  }
}

/** Staff answer, shown under the post as "Minh Việt Travel trả lời". Also approves the post. */
export async function replyToCommentAction(id: string, body: string): Promise<CommentModerationResult> {
  try {
    const actor = await guard()
    if (!actor) return NO_PERMISSION
    const text = normalizeText(body)
    if (text.length < 2 || text.length > 3000) return { ok: false, message: 'Câu trả lời từ 2 đến 3000 ký tự.' }
    const client = await commentClient()
    const { data: parent, error: e1 } = await client.from('page_comments').select('id, page_path, page_title, kind, parent_id, website_id').eq('id', id).single()
    if (e1) throw new Error(e1.message)
    if (parent.parent_id) return { ok: false, message: 'Chỉ trả lời bài gốc, không trả lời một câu trả lời.' }
    const { error } = await client.from('page_comments').insert({
      website_id: parent.website_id,
      page_path: parent.page_path,
      page_title: parent.page_title,
      kind: parent.kind,
      parent_id: parent.id,
      author_name: 'Minh Việt Travel',
      body: text,
      status: 'APPROVED',
      is_staff_reply: true,
      moderated_by: actor.userId,
      moderated_at: new Date().toISOString(),
    })
    if (error) throw new Error(error.message)
    const { error: e2 } = await client
      .from('page_comments')
      .update({ status: 'APPROVED', moderated_by: actor.userId, moderated_at: new Date().toISOString() })
      .eq('id', id)
    if (e2) throw new Error(e2.message)
    await refresh(id, 'comment.reply', actor)
    return { ok: true, message: 'Đã đăng câu trả lời.' }
  } catch (error) {
    return fail(error)
  }
}

/** "Đã tham gia tour": only with a booking code/note staff checked. Empty note = remove the badge. */
export async function setVerifiedBookingAction(id: string, note: string): Promise<CommentModerationResult> {
  try {
    const actor = await guard()
    if (!actor) return NO_PERMISSION
    const v = note.trim().slice(0, 200)
    const client = await commentClient()
    const { error } = await client
      .from('page_comments')
      .update({ verified_booking: Boolean(v), verified_note: v || null, moderated_by: actor.userId, moderated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('kind', 'EXPERIENCE')
    if (error) throw new Error(error.message)
    await refresh(id, v ? 'comment.verify' : 'comment.unverify', actor)
    return { ok: true, message: v ? 'Đã gắn nhãn "Đã tham gia tour".' : 'Đã bỏ nhãn.' }
  } catch (error) {
    return fail(error)
  }
}

export async function deleteCommentAction(id: string): Promise<CommentModerationResult> {
  try {
    const actor = await guard()
    if (!actor) return NO_PERMISSION
    const client = await commentClient()
    const { error } = await client.from('page_comments').update({ deleted_at: new Date().toISOString(), moderated_by: actor.userId, moderated_at: new Date().toISOString() }).eq('id', id)
    if (error) throw new Error(error.message)
    await refresh(id, 'comment.delete', actor)
    return { ok: true, message: 'Đã chuyển vào Thùng rác.' }
  } catch (error) {
    return fail(error)
  }
}
