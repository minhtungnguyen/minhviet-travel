'use client'

import { useState, useTransition } from 'react'
import { Check, Copy, Download, ExternalLink, ImageOff, TriangleAlert } from 'lucide-react'
import {
  archiveShareKitPostAction,
  markShareKitPostSharedAction,
  reviewShareKitPostAction,
  saveShareKitPostAction,
  scheduleShareKitPostAction,
  submitShareKitPostAction,
  type ShareKitActionResult,
} from '@/app/admin/chia-se/actions'
import type { ShareKitPost } from '@/app/admin/chia-se/load'
import { allowedActions, CHANNEL_SPECS, checkPost, CONTENT_TYPE_LABEL, SHARE_STATUS_LABEL, type ShareStatus } from '@/lib/share-kit/share-kit'
import { postCodeLine, postWithCode, type PostCodeLines } from '@/lib/share-kit/post-code'
import { isOverdue, isoToVnLocal } from '@/lib/marketing/calendar'
import { cn } from '@/lib/utils'

const CHANNEL_TONE = { facebook: 'bg-[#1877F2] text-white', zalo: 'bg-[#0068FF] text-white', tiktok: 'bg-black text-white', google_business: 'bg-[#34A853] text-white' } as const
const STATUS_TONE: Record<ShareStatus, string> = {
  draft: 'bg-slate-100 text-slate-700',
  pending: 'bg-amber-100 text-amber-900',
  approved: 'bg-sky-100 text-sky-900',
  rejected: 'bg-red-50 text-red-700',
  shared: 'bg-emerald-50 text-emerald-700',
  archived: 'bg-slate-100 text-slate-500',
}

const when = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const fmt = (iso: string) => (iso ? when.format(new Date(iso)) : '')

function CopyButton({ text, label, disabled }: { text: string; label: string; disabled?: boolean }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={async () => {
        await navigator.clipboard.writeText(text)
        setDone(true)
        window.setTimeout(() => setDone(false), 2000)
      }}
      className="inline-flex items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:bg-slate-300"
    >
      {done ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      {done ? 'Đã sao chép' : label}
    </button>
  )
}

export function ShareKitPostCard({
  post,
  names,
  actor,
  codeLines,
  scheduleReady = false,
}: {
  post: ShareKitPost
  names: Record<string, string>
  actor: { userId: string; canCreate: boolean; canApprove: boolean; isSuperAdmin: boolean }
  codeLines: PostCodeLines
  scheduleReady?: boolean
}) {
  const can = allowedActions(post, actor)
  const spec = CHANNEL_SPECS[post.channel]
  const [caption, setCaption] = useState(post.caption)
  const [hashtags, setHashtags] = useState(post.hashtags.join(' '))
  const [campaign, setCampaign] = useState(post.utmCampaign)
  const [note, setNote] = useState('')
  const [postUrl, setPostUrl] = useState('')
  const [schedule, setSchedule] = useState(isoToVnLocal(post.scheduledAt))
  const canSchedule = scheduleReady && (actor.canCreate || actor.canApprove) && ['draft', 'pending', 'rejected', 'approved'].includes(post.status)
  const overdue = post.status === 'approved' && isOverdue(post.scheduledAt, new Date())
  const [imageWidth, setImageWidth] = useState<number | undefined>()
  const [imageFailed, setImageFailed] = useState(false)
  const [result, setResult] = useState<ShareKitActionResult | null>(null)
  const [pending, start] = useTransition()
  const dirty = caption !== post.caption || hashtags !== post.hashtags.join(' ') || campaign !== post.utmCampaign
  const run = (fn: () => Promise<ShareKitActionResult>) => start(async () => setResult(await fn()))
  const warnings = checkPost({ channel: post.channel, caption, hashtags: hashtags.split(/\s+/).filter(Boolean), image: post.imageUrl && !imageFailed ? { src: post.imageUrl, width: imageWidth } : null })
  const codeLine = postCodeLine(codeLines, post.contentType, post.postCode)
  // What staff publish: the approved caption plus the code line, both links naming this post.
  const ready = postWithCode(post, codeLine)
  const name = (id: string) => (id === actor.userId ? 'bạn' : names[id] || 'nhân viên khác')
  const download = `/admin/chia-se/anh?src=${encodeURIComponent(post.imageUrl)}&kenh=${post.channel}&ten=${encodeURIComponent(post.utmCampaign)}`

  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={cn('rounded-full px-2.5 py-0.5 font-bold', CHANNEL_TONE[post.channel])}>{spec.label}</span>
        <span className={cn('rounded-full px-2.5 py-0.5 font-semibold', STATUS_TONE[post.status])}>{SHARE_STATUS_LABEL[post.status]}</span>
        {post.postCode && <span className="rounded-full bg-violet-50 px-2.5 py-0.5 font-bold text-violet-800">Mã bài {post.postCode}</span>}
        <span className="text-muted-foreground">{CONTENT_TYPE_LABEL[post.contentType]}</span>
        <a href={post.contentPath} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-foreground hover:text-mv-journey-blue">
          {post.contentTitle} <ExternalLink className="size-3" aria-hidden />
        </a>
        <span className="ml-auto text-muted-foreground">
          Tạo bởi {name(post.createdBy)} · {fmt(post.createdAt)}
          {post.reviewedBy && ` · ${post.status === 'rejected' ? 'Trả lại' : 'Duyệt'} bởi ${name(post.reviewedBy)} ${fmt(post.reviewedAt)}`}
          {post.sharedAt && ` · Đăng ${fmt(post.sharedAt)}`}
        </span>
      </div>

      {post.status === 'rejected' && post.reviewNote && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Lý do trả lại: {post.reviewNote}</p>}

      <div className="mt-4 grid gap-4 md:grid-cols-[1fr_220px]">
        <div className="space-y-3">
          <label className="block">
            <span className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              Nội dung bài <span className={cn(caption.length > spec.maxCaption && 'text-red-700')}>{caption.length.toLocaleString('vi-VN')}/{spec.maxCaption.toLocaleString('vi-VN')}</span>
            </span>
            <textarea value={caption} onChange={(e) => setCaption(e.target.value)} readOnly={!can.edit} rows={9} className="mt-1.5 w-full rounded-lg border border-border bg-background p-3 text-sm leading-relaxed read-only:bg-secondary/50" />
          </label>
          {codeLine && (
            <p className="rounded-lg bg-violet-50 px-3 py-2 text-xs text-violet-900">
              {ready.caption.includes(codeLine) ? (
                <>
                  Khi sao chép, bài có thêm câu: <span className="font-semibold">{codeLine}</span>
                </>
              ) : (
                `Bài gần chạm giới hạn ký tự của ${spec.label} nên câu mời nhắn mã ${post.postCode} không được thêm. Rút ngắn bài nếu cần.`
              )}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground">Hashtag (cách nhau bằng dấu cách)</span>
              <input value={hashtags} onChange={(e) => setHashtags(e.target.value)} readOnly={!can.edit} className="mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm read-only:bg-secondary/50" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground">Chiến dịch (utm_campaign)</span>
              <input value={campaign} onChange={(e) => setCampaign(e.target.value)} readOnly={!can.edit} className="mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm read-only:bg-secondary/50" />
            </label>
          </div>
          <div className="rounded-lg bg-secondary/60 px-3 py-2 text-xs">
            <span className="font-semibold text-muted-foreground">Link có UTM: </span>
            <span className="break-all text-foreground">{ready.shareUrl}</span>
            {!spec.clickableLinks && <span className="mt-1 block text-muted-foreground">TikTok không bấm được link trong caption: dán link này vào phần giới thiệu (bio).</span>}
          </div>
          {warnings.length > 0 && (
            <ul className="space-y-1">
              {warnings.map((w) => (
                <li key={w.message} className={cn('flex items-start gap-1.5 text-xs', w.level === 'error' ? 'text-red-700' : 'text-amber-800')}>
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {w.message}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <div className="overflow-hidden rounded-lg border border-border bg-secondary/40" style={{ aspectRatio: `${spec.image.width} / ${spec.image.height}` }}>
            {post.imageUrl && !imageFailed ? (
              // eslint-disable-next-line @next/next/no-img-element -- preview of the exact source file, not an optimised copy
              <img src={post.imageUrl} alt="" className="size-full object-cover" onLoad={(e) => setImageWidth(e.currentTarget.naturalWidth)} onError={() => setImageFailed(true)} />
            ) : (
              <div className="grid size-full place-items-center text-xs text-muted-foreground">
                <ImageOff className="size-6" aria-hidden />
              </div>
            )}
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">{spec.image.note}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        {can.edit && dirty && (
          <button type="button" disabled={pending} onClick={() => run(() => saveShareKitPostAction(post.id, post.channel, caption, hashtags, campaign, post.contentPath))} className="rounded-lg bg-mv-deep-navy px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
            Lưu thay đổi
          </button>
        )}
        {can.submit && !dirty && (
          <button type="button" disabled={pending || warnings.some((w) => w.level === 'error')} onClick={() => run(() => submitShareKitPostAction(post.id))} className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
            Gửi duyệt
          </button>
        )}
        {(can.approve || can.reject) && !dirty && (
          <>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Ghi chú duyệt / lý do trả lại" className="h-8 min-w-48 flex-1 rounded-lg border border-border bg-background px-2.5 text-xs" />
            {can.approve && (
              <button type="button" disabled={pending} onClick={() => run(() => reviewShareKitPostAction(post.id, 'approved', note))} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
                Duyệt
              </button>
            )}
            <button type="button" disabled={pending} onClick={() => run(() => reviewShareKitPostAction(post.id, 'rejected', note))} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
              Trả lại
            </button>
          </>
        )}
        {actor.canApprove && post.status === 'pending' && !can.approve && <span className="text-xs text-muted-foreground">Bài của bạn: cần người khác duyệt.</span>}

        {can.copy ? (
          <>
            <CopyButton text={ready.caption} label="Sao chép nội dung" />
            <CopyButton text={ready.shareUrl} label="Sao chép link" />
            {post.imageUrl && (
              <a href={download} className="inline-flex items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90">
                <Download className="size-3.5" aria-hidden /> Tải ảnh {spec.image.width}×{spec.image.height}
              </a>
            )}
          </>
        ) : (
          post.status !== 'archived' && <span className="text-xs text-muted-foreground">Sao chép và tải ảnh mở sau khi bài được duyệt.</span>
        )}

        {canSchedule && (
          <span className="inline-flex flex-wrap items-center gap-2">
            <label className="text-xs font-medium text-foreground" htmlFor={`hen-${post.id}`}>
              Giờ hẹn đăng
            </label>
            <input
              id={`hen-${post.id}`}
              type="datetime-local"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
              className="h-8 rounded-lg border border-border bg-background px-2 text-xs"
            />
            <button type="button" disabled={pending || schedule === isoToVnLocal(post.scheduledAt)} onClick={() => run(() => scheduleShareKitPostAction(post.id, schedule))} className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50">
              Lưu giờ
            </button>
            {overdue && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">Trễ hẹn</span>}
          </span>
        )}
        {can.markShared && (
          <span className="ml-auto inline-flex flex-wrap items-center gap-2">
            <input value={postUrl} onChange={(e) => setPostUrl(e.target.value)} placeholder="Link bài đã đăng (không bắt buộc)" className="h-8 w-56 rounded-lg border border-border bg-background px-2.5 text-xs" />
            <button type="button" disabled={pending} onClick={() => run(() => markShareKitPostSharedAction(post.id, postUrl))} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
              Đánh dấu đã đăng
            </button>
          </span>
        )}
        {post.sharedPostUrl && (
          <a href={post.sharedPostUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-mv-journey-blue hover:underline">
            Xem bài trên {spec.label} <ExternalLink className="size-3" aria-hidden />
          </a>
        )}
        {can.archive && (
          <button type="button" disabled={pending} onClick={() => run(() => archiveShareKitPostAction(post.id))} className="ml-auto text-xs font-medium text-muted-foreground hover:text-red-700">
            Lưu trữ
          </button>
        )}
        {result && <p className={cn('basis-full text-xs', result.ok ? 'text-emerald-700' : 'text-red-700')}>{result.message}</p>}
      </div>
    </li>
  )
}
