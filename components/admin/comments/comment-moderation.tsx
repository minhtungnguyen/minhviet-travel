'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { BadgeCheck, Check, EyeOff, MessageSquareReply, ShieldAlert, Trash2 } from 'lucide-react'
import {
  deleteCommentAction,
  replyToCommentAction,
  setCommentStatusAction,
  setVerifiedBookingAction,
  type CommentModerationResult,
} from '@/app/admin/binh-luan/actions'
import type { CommentStatus } from '@/lib/comments/comments'
import { cn } from '@/lib/utils'

type Props = { id: string; status: CommentStatus; kind: string; verifiedNote: string | null; isTour: boolean }

export function CommentModeration({ id, status, kind, verifiedNote, isTour }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [mode, setMode] = useState<'none' | 'reply' | 'verify'>('none')
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')

  const run = (fn: () => Promise<CommentModerationResult>, after?: () => void) =>
    start(async () => {
      const result = await fn()
      setMessage(result.message)
      if (result.ok) {
        after?.()
        router.refresh()
      }
    })

  const btn = 'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ring-1 disabled:opacity-50'
  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap gap-2">
        {status !== 'APPROVED' && (
          <button type="button" disabled={pending} onClick={() => run(() => setCommentStatusAction(id, 'APPROVED'))} className={cn(btn, 'bg-emerald-600 text-white ring-emerald-600')}>
            <Check className="size-3.5" /> Duyệt, cho hiện
          </button>
        )}
        <button type="button" disabled={pending} onClick={() => setMode(mode === 'reply' ? 'none' : 'reply')} className={cn(btn, 'bg-white text-mv-journey-blue ring-mv-journey-blue/30')}>
          <MessageSquareReply className="size-3.5" /> Trả lời
        </button>
        {isTour && kind === 'EXPERIENCE' && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setText(verifiedNote ?? '')
              setMode(mode === 'verify' ? 'none' : 'verify')
            }}
            className={cn(btn, 'bg-white text-emerald-700 ring-emerald-600/30')}
          >
            <BadgeCheck className="size-3.5" /> {verifiedNote ? 'Sửa xác minh booking' : 'Xác minh đã tham gia tour'}
          </button>
        )}
        {status !== 'REJECTED' && (
          <button type="button" disabled={pending} onClick={() => run(() => setCommentStatusAction(id, 'REJECTED'))} className={cn(btn, 'bg-white text-foreground ring-border')}>
            <EyeOff className="size-3.5" /> Ẩn
          </button>
        )}
        {status !== 'SPAM' && (
          <button type="button" disabled={pending} onClick={() => run(() => setCommentStatusAction(id, 'SPAM'))} className={cn(btn, 'bg-white text-amber-700 ring-amber-500/40')}>
            <ShieldAlert className="size-3.5" /> Spam
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (window.confirm('Chuyển bài này vào Thùng rác? Vào Thùng rác bấm Khôi phục là lấy lại được.')) run(() => deleteCommentAction(id))
          }}
          className={cn(btn, 'bg-white text-mv-offer-red ring-mv-offer-red/30')}
        >
          <Trash2 className="size-3.5" /> Xóa
        </button>
      </div>
      {mode !== 'none' && (
        <div className="rounded-lg bg-secondary/50 p-3">
          {mode === 'reply' ? (
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Câu trả lời của Minh Việt Travel (hiện công khai dưới bài, đồng thời duyệt bài)" className="w-full rounded-md border border-border bg-white p-2 text-sm" />
          ) : (
            <>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Mã booking hoặc ghi chú đối chiếu (chỉ nội bộ). Để trống = bỏ nhãn." className="w-full rounded-md border border-border bg-white p-2 text-sm" />
              <p className="mt-1 text-xs text-muted-foreground">Chỉ gắn khi đã đối chiếu được booking thật của khách. Ghi chú không hiện công khai.</p>
            </>
          )}
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                run(
                  () => (mode === 'reply' ? replyToCommentAction(id, text) : setVerifiedBookingAction(id, text)),
                  () => {
                    setMode('none')
                    setText('')
                  },
                )
              }
              className="rounded-md bg-mv-journey-blue px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Lưu
            </button>
            <button type="button" onClick={() => setMode('none')} className="rounded-md px-3 py-1.5 text-xs text-muted-foreground">
              Hủy
            </button>
          </div>
        </div>
      )}
      {message && <p className="text-xs text-muted-foreground">{message}</p>}
    </div>
  )
}
