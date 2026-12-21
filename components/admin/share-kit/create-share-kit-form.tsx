'use client'

import { useActionState, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { createShareKitAction, type ShareKitActionResult } from '@/app/admin/chia-se/actions'
import { CHANNEL_SPECS, CONTENT_TYPE_LABEL, SHARE_CHANNELS, SHARE_FORM_CONTENT_TYPES, type ShareFormContentType } from '@/lib/share-kit/share-kit'
import type { ShareSourceOption } from '@/lib/share-kit/sources'
import { cn } from '@/lib/utils'

export function CreateShareKitForm({ sources }: { sources: Record<ShareFormContentType, ShareSourceOption[]> }) {
  const [state, action, pending] = useActionState<ShareKitActionResult | null, FormData>(createShareKitAction, null)
  const [type, setType] = useState<ShareFormContentType>('group_tour')
  const options = sources[type]
  return (
    <form action={action} className="space-y-4 rounded-xl border border-mv-journey-blue/30 bg-card p-5">
      <div className="flex items-center gap-2">
        <Sparkles className="size-5 text-mv-journey-blue" aria-hidden />
        <h2 className="font-display text-lg font-bold text-foreground">Tạo bài chia sẻ</h2>
      </div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Loại nội dung">
        {SHARE_FORM_CONTENT_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={t === type}
            onClick={() => setType(t)}
            className={cn('rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1', t === type ? 'bg-mv-journey-blue text-white ring-mv-journey-blue' : 'bg-card text-foreground ring-border hover:bg-secondary')}
          >
            {CONTENT_TYPE_LABEL[t]} ({sources[t].length})
          </button>
        ))}
      </div>
      <label className="block">
        <span className="text-xs font-semibold text-muted-foreground">Nội dung đã đăng trên website</span>
        <select key={type} name="content" required defaultValue="" className="mt-1.5 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm">
          <option value="" disabled>
            {options.length ? `Chọn ${CONTENT_TYPE_LABEL[type].toLowerCase()}…` : 'Chưa có nội dung nào đang hiển thị'}
          </option>
          {options.map((o) => (
            <option key={o.ref} value={`${o.type}::${o.ref}`}>
              {o.title}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-semibold text-muted-foreground">Tên chiến dịch (không bắt buộc)</span>
          <input name="campaign" maxLength={80} placeholder="Ví dụ: tet-2027 (để trống = tự đặt theo tên bài)" className="mt-1.5 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm" />
          <span className="mt-1 block text-xs text-muted-foreground">Gắn vào link (utm_campaign) để xem trong Admin → Nguồn khách.</span>
        </label>
        <fieldset>
          <legend className="text-xs font-semibold text-muted-foreground">Kênh</legend>
          <div className="mt-2 flex flex-wrap gap-4">
            {SHARE_CHANNELS.map((c) => (
              <label key={c} className="inline-flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" name="channel" value={c} defaultChecked className="size-4 accent-mv-journey-blue" />
                {CHANNEL_SPECS[c].label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-mv-journey-blue px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
          {pending ? 'Đang tạo…' : 'Tạo bài nháp'}
        </button>
        {state && <p className={cn('text-sm', state.ok ? 'text-emerald-700' : 'text-red-700')}>{state.message}</p>}
      </div>
    </form>
  )
}
