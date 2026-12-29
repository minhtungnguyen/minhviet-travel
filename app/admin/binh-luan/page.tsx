import type { Metadata } from 'next'
import Link from 'next/link'
import { BadgeCheck, ExternalLink, Mail, Phone } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { TrashLink } from '@/components/admin/trash/trash-link'
import { CommentModeration } from '@/components/admin/comments/comment-moderation'
import { KIND_LABEL, pageVariant, STATUS_LABEL, type CommentStatus } from '@/lib/comments/comments'
import { isMissingTable, listAdminComments, type AdminComment } from '@/app/admin/binh-luan/load'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Bình luận | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

const TABS: CommentStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'SPAM']
/** 0912345678 → 0912 345 678; 02253123456 → 0225 312 3456. */
function formatPhone(p: string) {
  return `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}`
}
const dateFmt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })

export default async function AdminComments({ searchParams }: { searchParams: Promise<{ trang_thai?: string }> }) {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'comment.read')) return <AdminUnauthorized />
  const canModerate = hasPermission(actor, 'comment.moderate')
  const q = await searchParams
  const status = (TABS as string[]).includes(q.trang_thai ?? '') ? (q.trang_thai as CommentStatus) : 'PENDING'

  let items: AdminComment[] = []
  let counts: Record<CommentStatus, number> = { PENDING: 0, APPROVED: 0, REJECTED: 0, SPAM: 0 }
  let setupMissing = false
  try {
    ;({ items, counts } = await listAdminComments(status))
  } catch (error) {
    if (!isMissingTable(error)) throw error
    setupMissing = true
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Bình luận & Hỏi đáp</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Câu hỏi, trải nghiệm và bình luận khách gửi ở trang chi tiết tour và bài viết. Bài mới chỉ hiện lên web sau khi được duyệt. Email và số điện thoại khách (bắt buộc từ 07/12/2026) chỉ hiện ở đây để xác minh người gửi và liên hệ riêng, không bao giờ hiện công khai. Chữ của khu này sửa ở Nội dung trang → Bình luận & Chia sẻ.
        </p>
      </div>

      {setupMissing && (
        <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
          Cơ sở dữ liệu chưa có bảng bình luận (migration 0032). Trên web, khu Hỏi đáp/Bình luận đang tự ẩn; nút Chia sẻ vẫn dùng được.
        </p>
      )}

      <nav className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/admin/binh-luan?trang_thai=${t}`}
            className={cn('rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1', t === status ? 'bg-mv-journey-blue text-white ring-mv-journey-blue' : 'bg-card text-foreground ring-border hover:bg-secondary')}
          >
            {STATUS_LABEL[t]} <span className="opacity-75">({counts[t]})</span>
          </Link>
        ))}
        {canModerate && (
          <span className="ml-auto">
            <TrashLink kind="binh-luan" />
          </span>
        )}
      </nav>

      {!setupMissing && items.length === 0 && <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Không có bài nào ở mục này.</p>}

      <ul className="space-y-3">
        {items.map((c) => (
          <li key={c.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold text-foreground">{KIND_LABEL[c.kind]}</span>
              <Link href={`${c.pagePath}#hoi-dap`} target="_blank" className="inline-flex items-center gap-1 font-medium text-mv-journey-blue hover:underline">
                {c.pageTitle || c.pagePath} <ExternalLink className="size-3" />
              </Link>
              <span>{dateFmt.format(new Date(c.createdAt))}</span>
            </div>
            <p className="mt-2 text-sm">
              <span className="font-semibold text-foreground">{c.authorName}</span>
              {c.authorEmail && (
                <>
                  {' · '}
                  <a href={`mailto:${c.authorEmail}`} className="inline-flex items-center gap-1 text-mv-journey-blue hover:underline">
                    <Mail className="size-3.5" aria-hidden /> {c.authorEmail}
                  </a>
                </>
              )}
              {c.authorPhone && (
                <>
                  {' · '}
                  <a href={`tel:${c.authorPhone}`} className="inline-flex items-center gap-1 text-mv-journey-blue hover:underline">
                    <Phone className="size-3.5" aria-hidden /> {formatPhone(c.authorPhone)}
                  </a>
                </>
              )}
              {!c.isStaffReply && (!c.authorEmail || !c.authorPhone) && (
                <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Gửi trước khi bắt buộc Email/SĐT</span>
              )}
              {c.verifiedBooking && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                  <BadgeCheck className="size-3.5" /> Đã tham gia tour · {c.verifiedNote}
                </span>
              )}
            </p>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-foreground/85">{c.body}</p>
            {c.replies.map((r) => (
              <div key={r.id} className="mt-2 rounded-lg border-l-4 border-mv-gold bg-secondary/40 px-3 py-2 text-sm">
                <p className="text-xs font-semibold text-mv-royal">Minh Việt Travel trả lời · {dateFmt.format(new Date(r.createdAt))}</p>
                <p className="whitespace-pre-line">{r.body}</p>
              </div>
            ))}
            {canModerate && <CommentModeration id={c.id} status={c.status} kind={c.kind} verifiedNote={c.verifiedNote} isTour={pageVariant(c.pagePath) === 'tour'} />}
          </li>
        ))}
      </ul>
    </div>
  )
}
