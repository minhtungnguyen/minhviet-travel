'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { saveDealLandingAction } from '@/app/admin/uu-dai/actions'
import { ImageUploadField } from '@/components/admin/content-editor/image-upload-field'
import type { DealLanding } from '@/modules/content/schemas/deal.schema'
import { DEFAULT_DEAL_LANDING as D } from '@/lib/deals/deal-config'

const INPUT = 'h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary disabled:opacity-60'
const AREA = 'w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-primary disabled:opacity-60'

/** The three photos beside the page title (dealLandingSchema.heroImages). */
const HERO_SLOTS = ['Ảnh lớn', 'Ảnh nhỏ 1', 'Ảnh nhỏ 2']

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
    zaloGroupUrl: landing.zaloGroupUrl ?? '',
    zaloGroupName: landing.zaloGroupName ?? '',
    zaloGroupPitch: landing.zaloGroupPitch ?? '',
    hotline: landing.hotline ?? '',
    // Block texts: empty in the database = the default text, shown here so staff edit what visitors see.
    tabAllLabel: landing.tabAllLabel ?? D.tabAllLabel ?? '',
    ownTitle: landing.ownTitle ?? D.ownTitle ?? '',
    ownIntro: landing.ownIntro ?? D.ownIntro ?? '',
    supplierTitle: landing.supplierTitle ?? D.supplierTitle ?? '',
    supplierEyebrow: landing.supplierEyebrow ?? D.supplierEyebrow ?? '',
    supplierCardLabel: landing.supplierCardLabel ?? D.supplierCardLabel ?? '',
    supplierIntro: landing.supplierIntro ?? D.supplierIntro ?? '',
    supplierNote: landing.supplierNote ?? D.supplierNote ?? '',
    partnerTitle: landing.partnerTitle ?? D.partnerTitle ?? '',
    partnerEyebrow: landing.partnerEyebrow ?? D.partnerEyebrow ?? '',
    partnerCardLabel: landing.partnerCardLabel ?? D.partnerCardLabel ?? '',
    partnerIntro: landing.partnerIntro ?? D.partnerIntro ?? '',
    partnerNote: landing.partnerNote ?? D.partnerNote ?? '',
  })
  /** Position matters on the page: the first photo is the big one. */
  const [heroImages, setHeroImages] = useState<string[]>(() => HERO_SLOTS.map((_, i) => landing.heroImages[i] ?? ''))
  const setHero = (index: number, src: string) => {
    setSaved(false)
    setHeroImages((prev) => prev.map((old, i) => (i === index ? src : old)))
  }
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
        heroImages: heroImages.map((src) => src.trim()).filter(Boolean),
        zaloGroupUrl: opt(f.zaloGroupUrl),
        zaloGroupName: opt(f.zaloGroupName),
        zaloGroupPitch: opt(f.zaloGroupPitch),
        hotline: opt(f.hotline),
        tabAllLabel: opt(f.tabAllLabel),
        ownTitle: opt(f.ownTitle),
        ownIntro: opt(f.ownIntro),
        supplierTitle: opt(f.supplierTitle),
        supplierEyebrow: opt(f.supplierEyebrow),
        supplierCardLabel: opt(f.supplierCardLabel),
        supplierIntro: opt(f.supplierIntro),
        supplierNote: opt(f.supplierNote),
        partnerTitle: opt(f.partnerTitle),
        partnerEyebrow: opt(f.partnerEyebrow),
        partnerCardLabel: opt(f.partnerCardLabel),
        partnerIntro: opt(f.partnerIntro),
        partnerNote: opt(f.partnerNote),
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
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Ảnh đầu trang (tối đa 3 ảnh)</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          {HERO_SLOTS.map((label, i) => (
            <ImageUploadField
              key={label}
              label={label}
              src={heroImages[i]}
              readOnly={!canWrite}
              onPick={(image) => setHero(i, image.url)}
              onClear={() => setHero(i, '')}
              onPath={(path) => setHero(i, path)}
              pathPlaceholder="/images/combo/phu-quoc.jpg"
            />
          ))}
        </div>
      </fieldset>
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
      <fieldset className="space-y-4 rounded-lg border border-border p-4">
        <legend className="px-1 text-sm font-semibold">Ba khối ưu đãi và tab lọc</legend>
        <p className="text-xs text-muted-foreground">
          Trang Ưu đãi có tab lọc: Tất cả / Minh Việt / Nhà cung cấp / Đối tác. Tên tab = tiêu đề khối. Khối nhà cung cấp hoặc đối tác chỉ hiện (kèm tab) khi có ít nhất một ưu đãi loại đó
          đang hiển thị và còn hạn.
        </p>
        <label className="block max-w-sm space-y-1.5">
          <span className="text-sm font-medium">Tên tab đầu tiên</span>
          <input className={INPUT} maxLength={40} placeholder={D.tabAllLabel} {...bind('tabAllLabel')} />
        </label>
        <div className="space-y-3 rounded-lg bg-orange-50/50 p-3">
          <p className="text-sm font-semibold text-orange-800">Khối ưu đãi tour Minh Việt</p>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Tiêu đề (cũng là tên tab)</span>
            <input className={INPUT} maxLength={80} placeholder={D.ownTitle} {...bind('ownTitle')} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Giới thiệu</span>
            <textarea className={AREA} rows={2} maxLength={300} {...bind('ownIntro')} />
          </label>
        </div>
        {(
          [
            { prefix: 'supplier', heading: 'Khối ưu đãi từ nhà cung cấp (hãng bay, khách sạn, khu vui chơi, bảo hiểm…)', box: 'bg-teal-50/60', text: 'text-teal-800' },
            { prefix: 'partner', heading: 'Khối ưu đãi từ đối tác (doanh nghiệp ngành khác, voucher)', box: 'bg-sky-50/60', text: 'text-sky-800' },
          ] as const
        ).map(({ prefix, heading, box, text }) => (
          <div key={prefix} className={`space-y-3 rounded-lg p-3 ${box}`}>
            <p className={`text-sm font-semibold ${text}`}>{heading}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Tiêu đề (cũng là tên tab)</span>
                <input className={INPUT} maxLength={80} placeholder={D[`${prefix}Title`]} {...bind(`${prefix}Title`)} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Dòng nhỏ trên tiêu đề</span>
                <input className={INPUT} maxLength={80} placeholder={D[`${prefix}Eyebrow`]} {...bind(`${prefix}Eyebrow`)} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Nhãn trên từng thẻ</span>
                <input className={INPUT} maxLength={40} placeholder={D[`${prefix}CardLabel`]} {...bind(`${prefix}CardLabel`)} />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Giới thiệu</span>
              <textarea className={AREA} rows={2} maxLength={300} {...bind(`${prefix}Intro`)} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Ghi chú cuối khối</span>
              <textarea className={AREA} rows={2} maxLength={300} {...bind(`${prefix}Note`)} />
            </label>
          </div>
        ))}
      </fieldset>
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
