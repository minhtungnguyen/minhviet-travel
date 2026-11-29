'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { saveDealLandingAction } from '@/app/admin/uu-dai/actions'
import { parseLines } from '@/lib/deals/deal-form-codec'
import type { DealLanding } from '@/modules/content/schemas/deal.schema'

const INPUT = 'h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary disabled:opacity-60'
const AREA = 'w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-primary disabled:opacity-60'

/** Texts at the top of /uu-dai and the Zalo group the buttons point to. */
export function DealLandingForm({ categoryId, landing, canWrite }: { categoryId: string; landing: DealLanding; canWrite: boolean }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [f, setF] = useState({
    heroTitle: landing.heroTitle,
    heroHighlight: landing.heroHighlight ?? '',
    heroSubtitle: landing.heroSubtitle ?? '',
    heroImages: landing.heroImages.join('\n'),
    zaloGroupUrl: landing.zaloGroupUrl ?? '',
    zaloGroupName: landing.zaloGroupName ?? '',
    zaloGroupPitch: landing.zaloGroupPitch ?? '',
    hotline: landing.hotline ?? '',
  })
  const bind = (key: keyof typeof f) => ({
    value: f[key],
    disabled: !canWrite,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setSaved(false)
      setF((prev) => ({ ...prev, [key]: e.target.value }))
    },
  })

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    const opt = (v: string) => v.trim() || undefined
    startTransition(async () => {
      const result = await saveDealLandingAction(categoryId, {
        heroTitle: f.heroTitle.trim(),
        heroHighlight: opt(f.heroHighlight),
        heroSubtitle: opt(f.heroSubtitle),
        heroImages: parseLines(f.heroImages),
        zaloGroupUrl: opt(f.zaloGroupUrl),
        zaloGroupName: opt(f.zaloGroupName),
        zaloGroupPitch: opt(f.zaloGroupPitch),
        hotline: opt(f.hotline),
      })
      if (!result.ok) setError(result.message)
      else {
        setSaved(true)
        router.refresh()
      }
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Tiêu đề lớn</span>
          <input className={INPUT} required maxLength={120} {...bind('heroTitle')} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Phần tô màu sau tiêu đề</span>
          <input className={INPUT} maxLength={80} {...bind('heroHighlight')} />
        </label>
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Mô tả dưới tiêu đề</span>
        <textarea className={AREA} rows={3} maxLength={400} {...bind('heroSubtitle')} />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Ảnh đầu trang (tối đa 3, mỗi dòng một ảnh)</span>
        <textarea className={`${AREA} font-mono text-[13px]`} rows={3} {...bind('heroImages')} />
        <span className="block text-xs text-muted-foreground">Đường dẫn ảnh có sẵn (/images/...) hoặc link ảnh copy từ mục Media.</span>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Link nhóm Zalo</span>
          <input className={INPUT} placeholder="https://zalo.me/g/..." {...bind('zaloGroupUrl')} />
          <span className="block text-xs text-muted-foreground">Hiện tại: https://zalo.me/g/iqjkjm489. Để trống thì nút dẫn tới Zalo 0934 368 132.</span>
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Tên nhóm Zalo</span>
          <input className={INPUT} maxLength={80} {...bind('zaloGroupName')} />
        </label>
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Lời mời vào nhóm</span>
        <textarea className={AREA} rows={2} maxLength={300} {...bind('zaloGroupPitch')} />
      </label>
      <label className="block max-w-xs space-y-1.5">
        <span className="text-sm font-medium">Hotline hiển thị</span>
        <input className={INPUT} maxLength={20} {...bind('hotline')} />
      </label>
      {error && (
        <p className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
        </p>
      )}
      {saved && (
        <p className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 className="size-4" /> Đã lưu cài đặt trang.
        </p>
      )}
      {canWrite && (
        <MVButton type="submit" loading={pending}>
          Lưu cài đặt trang
        </MVButton>
      )}
    </form>
  )
}
