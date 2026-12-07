'use server'

import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getLeadDatabaseEnv } from '@/shared/env'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { getCommentContent } from '@/lib/comments/get-comments'
import {
  checkComment,
  COMMENT_LIMITS,
  KIND_LABEL,
  kindAllowed,
  normalizeText,
  normalizeVietnamPhone,
  type CommentField,
} from '@/lib/comments/comments'
import { escapeTelegramHtml, getTelegramConfig, sendTelegramMessage } from '@/lib/telegram'

export type CommentActionState =
  | { status: 'idle' }
  | { status: 'error'; message: string; field?: CommentField }
  | { status: 'success'; message: string }

const UNAVAILABLE = 'Chưa gửi được lúc này. Bạn thử lại sau ít phút, hoặc gọi hotline / nhắn Zalo để được trả lời ngay.'

function field(formData: FormData, name: string, max: number): string {
  const v = formData.get(name)
  return typeof v === 'string' ? v.slice(0, max) : ''
}

async function clientIpHash(): Promise<string | null> {
  const h = await headers()
  const ip = (h.get('x-forwarded-for')?.split(',')[0] ?? h.get('x-real-ip') ?? '').trim()
  if (!ip) return null
  // Salted so the stored value cannot be turned back into an IP.
  const salt = process.env.COMMENT_IP_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || 'mv'
  return createHash('sha256').update(`${salt}|${ip}`).digest('hex')
}

async function recentCount(db: SupabaseClient, ipHash: string, sinceMs: number): Promise<number> {
  const { count, error } = await db
    .from('page_comments')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', ipHash)
    .gte('created_at', new Date(Date.now() - sinceMs).toISOString())
  if (error) throw new Error(error.message)
  return count ?? 0
}

/**
 * Public submit for the Hỏi đáp / Bình luận form (brief mục 19).
 * No account needed. Order of defences: honeypot + fill time (bots get a
 * fake success and nothing is stored), field rules (no links, no phone
 * numbers or emails in the text; email + Vietnamese phone required in
 * their own private fields), rate limit per salted IP hash, blocked
 * words → stored as SPAM. Everything else is stored PENDING and only
 * appears after staff approve it in Admin → Bình luận.
 *
 * Written with the service role, like form_submissions: the table has no
 * anon INSERT policy (policies/0018).
 */
export async function submitCommentAction(_prev: CommentActionState, formData: FormData): Promise<CommentActionState> {
  const content = await getCommentContent()
  const pending: CommentActionState = { status: 'success', message: content.form.pendingMessage }

  // Bots: fill the hidden field or post faster than a person can type.
  const startedAt = Number(field(formData, 'startedAt', 20))
  if (field(formData, 'website', 200) || !Number.isFinite(startedAt) || Date.now() - startedAt < COMMENT_LIMITS.minFillMs) {
    return pending
  }

  const pagePath = field(formData, 'pagePath', 300)
  const kind = field(formData, 'kind', 20)
  if (!kindAllowed(pagePath, kind)) return { status: 'error', message: 'Trang này chưa nhận bình luận.' }
  const variantOn = pagePath.startsWith('/tin-tuc/') ? content.settings.showOnArticles : content.settings.showOnTours
  if (!variantOn) return { status: 'error', message: 'Trang này chưa nhận bình luận.' }

  const authorName = normalizeText(field(formData, 'authorName', 200))
  const authorEmail = field(formData, 'authorEmail', 200).trim().toLowerCase()
  const authorPhoneRaw = field(formData, 'authorPhone', 40)
  const body = normalizeText(field(formData, 'body', 5000))
  // Email and phone are required (owner, 07/12/2026): people who mean well
  // leave a way to reach them; anonymous junk stops here.
  const check = checkComment({ authorName, authorEmail, authorPhone: authorPhoneRaw, body }, content.settings.blockedWords)
  if (!check.ok) return { status: 'error', message: check.message, field: check.field }
  const authorPhone = normalizeVietnamPhone(authorPhoneRaw)

  if (!getLeadDatabaseEnv()) {
    console.error('[comments] SUPABASE_SERVICE_ROLE_KEY/DEFAULT_WEBSITE_ID chưa cấu hình, không lưu được bình luận.')
    return { status: 'error', message: UNAVAILABLE }
  }

  try {
    const db = getAdminSupabaseClient() as unknown as SupabaseClient
    const ipHash = await clientIpHash()
    if (ipHash) {
      const [tenMin, day] = await Promise.all([recentCount(db, ipHash, 10 * 60_000), recentCount(db, ipHash, 24 * 3_600_000)])
      if (tenMin >= COMMENT_LIMITS.perTenMinutes || day >= COMMENT_LIMITS.perDay) {
        return { status: 'error', message: 'Bạn vừa gửi khá nhiều nội dung. Vui lòng đợi một lúc rồi gửi tiếp.' }
      }
      // Same text twice (double click, resend): keep one.
      const { count } = await db
        .from('page_comments')
        .select('id', { count: 'exact', head: true })
        .eq('ip_hash', ipHash)
        .eq('page_path', pagePath)
        .eq('body', body)
      if ((count ?? 0) > 0) return pending
    }

    const h = await headers()
    const pageTitle = normalizeText(field(formData, 'pageTitle', 200))
    const row = {
      website_id: cmsWebsiteId(),
      page_path: pagePath,
      page_title: pageTitle,
      kind,
      author_name: authorName,
      author_email: authorEmail,
      author_phone: authorPhone,
      body,
      status: check.spam ? 'SPAM' : 'PENDING',
      ip_hash: ipHash,
      user_agent: (h.get('user-agent') ?? '').slice(0, 300) || null,
    }
    let { error } = await db.from('page_comments').insert(row)
    if (error && /author_phone/.test(error.message)) {
      // Code deployed before migration 0033: keep the post (email is still
      // saved) instead of failing the visitor. Fixed by applying 0033.
      console.error('[comments] Thiếu cột author_phone (migration 0033 chưa chạy), lưu bình luận không kèm SĐT.')
      const { author_phone: _skip, ...withoutPhone } = row
      void _skip
      ;({ error } = await db.from('page_comments').insert(withoutPhone))
    }
    if (error) throw new Error(error.message)

    if (!check.spam) {
      const telegram = getTelegramConfig()
      if (telegram) {
        const base = (process.env.APP_URL || '').replace(/\/$/, '')
        const html = [
          `💬 <b>${KIND_LABEL[kind]} mới chờ duyệt</b>`,
          `Trang: ${escapeTelegramHtml(pageTitle || pagePath)}`,
          `Người gửi: ${escapeTelegramHtml(authorName)}`,
          '',
          escapeTelegramHtml(body.slice(0, 600)),
          '',
          base ? `Duyệt tại: ${base}/admin/binh-luan` : 'Duyệt tại Admin → Bình luận',
        ].join('\n')
        await sendTelegramMessage(telegram, html).catch((e) => console.error('[comments] Telegram lỗi', e))
      }
    }
    return pending
  } catch (error) {
    console.error('[comments] Lưu bình luận thất bại', error)
    return { status: 'error', message: UNAVAILABLE }
  }
}
