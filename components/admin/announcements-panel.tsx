'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, Pencil } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { createAnnouncementAction, updateAnnouncementAction } from '@/app/admin/cms/announcements/actions'
import type { Announcement } from '@/modules/cms/domain/types'
import { cn } from '@/lib/utils'

const INPUT =
  'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary disabled:opacity-60'

/** ISO → <input type="datetime-local"> value in the browser's time zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

type Draft = {
  title: string
  message: string
  linkHref: string
  ctaLabel: string
  showContacts: boolean
  startsAt: string
  endsAt: string
}

const EMPTY: Draft = { title: '', message: '', linkHref: '', ctaLabel: '', showContacts: true, startsAt: '', endsAt: '' }

const fromAnnouncement = (a: Announcement): Draft => ({
  title: a.title ?? '',
  message: a.message,
  linkHref: a.linkHref ?? '',
  ctaLabel: a.ctaLabel ?? '',
  showContacts: a.showContacts,
  startsAt: toLocalInput(a.startsAt),
  endsAt: toLocalInput(a.endsAt),
})

function liveState(a: Announcement, now = Date.now()) {
  if (a.status !== 'ACTIVE') return { label: 'Đã tắt', live: false }
  if (a.startsAt && new Date(a.startsAt).getTime() > now) return { label: 'Sắp hiện', live: false }
  if (a.endsAt && new Date(a.endsAt).getTime() < now) return { label: 'Hết hạn', live: false }
  return { label: 'Đang hiện', live: true }
}

/**
 * Admin → Popup / Thông báo. The site shows the most recently edited
 * announcement that is switched on and inside its dates; switch them all
 * off for no pop-up. Blank line in the text = new paragraph.
 */
export function AnnouncementsPanel({ websiteId, announcements, canWrite }: { websiteId: string; announcements: Announcement[]; canWrite: boolean }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const liveOnSite = announcements.find((a) => liveState(a).live)

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>, okText: string, after?: () => void) =>
    startTransition(async () => {
      setNotice(null)
      const result = await fn()
      if (!result.ok) return setNotice({ ok: false, text: result.message ?? 'Có lỗi xảy ra.' })
      setNotice({ ok: true, text: okText })
      after?.()
      router.refresh()
    })

  const payload = () => ({
    title: draft.title,
    message: draft.message,
    linkHref: draft.linkHref || undefined,
    ctaLabel: draft.ctaLabel,
    showContacts: draft.showContacts,
    startsAt: draft.startsAt ? new Date(draft.startsAt).toISOString() : undefined,
    endsAt: draft.endsAt ? new Date(draft.endsAt).toISOString() : undefined,
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingId) {
      run(() => updateAnnouncementAction(editingId, payload()), 'Đã lưu. Web cập nhật ngay.', () => {
        setEditingId(null)
        setDraft(EMPTY)
      })
    } else {
      run(() => createAnnouncementAction({ websiteId, ...payload() }), 'Đã tạo và bật popup.', () => setDraft(EMPTY))
    }
  }

  return (
    <div className="space-y-6">
      <p className="rounded-lg bg-secondary/60 px-3.5 py-3 text-sm text-foreground">
        {liveOnSite ? (
          <>
            Web đang hiện: <strong>{liveOnSite.title || 'Thông báo'}</strong>. Khách đóng popup sẽ không thấy lại trong 24 giờ; sửa nội dung thì popup hiện lại cho mọi người.
          </>
        ) : (
          'Web đang không hiện popup nào.'
        )}
      </p>

      {notice && (
        <p className={cn('flex items-start gap-2 rounded-lg px-3.5 py-3 text-sm', notice.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-destructive/10 text-destructive')}>
          {notice.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <AlertCircle className="mt-0.5 size-4 shrink-0" />}
          {notice.text}
        </p>
      )}

      {canWrite && (
        <form onSubmit={submit} className="space-y-3 rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-base font-semibold text-foreground">{editingId ? 'Sửa popup' : 'Tạo popup mới'}</h2>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Tiêu đề</span>
            <input className={INPUT} value={draft.title} maxLength={160} onChange={(e) => set('title', e.target.value)} placeholder="vd. Lịch nghỉ Tết Nguyên đán" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Nội dung</span>
            <textarea required rows={6} className={INPUT} value={draft.message} maxLength={3000} onChange={(e) => set('message', e.target.value)} placeholder="Để một dòng trống giữa các đoạn." />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Nút bấm dẫn đến (không bắt buộc)</span>
              <input className={INPUT} value={draft.linkHref} onChange={(e) => set('linkHref', e.target.value)} placeholder="/uu-dai hoặc https://…" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Chữ trên nút</span>
              <input className={INPUT} value={draft.ctaLabel} maxLength={60} onChange={(e) => set('ctaLabel', e.target.value)} placeholder={draft.linkHref ? 'Xem chi tiết' : 'Tiếp tục vào website'} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Bắt đầu hiện (để trống = ngay)</span>
              <input type="datetime-local" className={INPUT} value={draft.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Ngừng hiện (để trống = không hạn)</span>
              <input type="datetime-local" className={INPUT} value={draft.endsAt} onChange={(e) => set('endsAt', e.target.value)} />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4" checked={draft.showContacts} onChange={(e) => set('showContacts', e.target.checked)} />
            Kèm số hotline và nút Gọi ngay (lấy từ Cài đặt)
          </label>
          <div className="flex gap-2">
            <MVButton type="submit" size="sm" loading={isPending}>
              {editingId ? 'Lưu thay đổi' : 'Tạo popup'}
            </MVButton>
            {editingId && (
              <MVButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingId(null)
                  setDraft(EMPTY)
                }}
              >
                Hủy
              </MVButton>
            )}
          </div>
        </form>
      )}

      <div className="space-y-3">
        {announcements.map((a) => {
          const state = liveState(a)
          return (
            <div key={a.id} className={cn('rounded-xl border bg-card p-4', state.live && liveOnSite?.id === a.id ? 'border-primary' : 'border-border')}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">{a.title || 'Thông báo'}</p>
                  <p className="mt-1 line-clamp-2 whitespace-pre-line text-sm text-muted-foreground">{a.message}</p>
                  {a.linkHref && <p className="mt-1 text-xs text-muted-foreground">Nút: {a.ctaLabel || 'Xem chi tiết'} → {a.linkHref}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className={state.live ? 'rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary' : 'rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground'}>
                    {state.label}
                  </span>
                  {canWrite && (
                    <>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setEditingId(a.id)
                          setDraft(fromAnnouncement(a))
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline disabled:opacity-50"
                      >
                        <Pencil className="size-3.5" /> Sửa
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => run(() => updateAnnouncementAction(a.id, { status: a.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }), a.status === 'ACTIVE' ? 'Đã tắt popup.' : 'Đã bật popup.')}
                        className="text-xs font-semibold text-primary hover:underline disabled:opacity-50"
                      >
                        {a.status === 'ACTIVE' ? 'Tắt' : 'Bật'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )
        })}
        {announcements.length === 0 && <p className="text-sm text-muted-foreground">Chưa có popup nào.</p>}
      </div>
    </div>
  )
}
