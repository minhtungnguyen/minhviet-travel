'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, Trash2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { ImageField, type ImageValue } from '@/components/admin/content-editor/media-picker'
import { BannerCreative } from '@/components/promo/promo-banner-view'
import { deleteBannerAction, saveBannerAction } from '@/app/admin/banner/actions'
import type { AdminBanner } from '@/app/admin/banner/load'
import {
  PLACEMENT_INFO,
  PROMO_PLACEMENTS,
  TARGETABLE_PAGES,
  bannerStatus,
  clickRate,
  isExternalLink,
  type PromoBanner,
  type PromoPlacement,
} from '@/lib/promo/promo-banners'
import { cn } from '@/lib/utils'

const INPUT =
  'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-mv-journey-blue focus:outline-none disabled:opacity-60'

/** ISO → value for <input type="datetime-local"> in the browser's time zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const toIso = (local: string) => (local ? new Date(local).toISOString() : '')

type FormState = {
  placement: PromoPlacement
  name: string
  desktop: ImageValue | null
  mobile: ImageValue | null
  linkUrl: string
  openInNewTab: boolean
  isSponsored: boolean
  sponsorName: string
  badgeLabel: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
  targetPaths: string[]
  startsAt: string
  endsAt: string
  position: number
  isActive: boolean
}

function initialState(b: AdminBanner | null, placement: PromoPlacement): FormState {
  return {
    placement: b?.placement ?? placement,
    name: b?.name ?? '',
    desktop: b ? { src: b.imageDesktop, alt: b.alt } : null,
    mobile: b?.imageMobile ? { src: b.imageMobile, alt: b.alt } : null,
    linkUrl: b?.linkUrl ?? '',
    openInNewTab: b?.openInNewTab ?? false,
    isSponsored: b?.isSponsored ?? false,
    sponsorName: b?.sponsorName ?? '',
    badgeLabel: b?.badgeLabel ?? '',
    utmSource: b?.utmSource ?? 'minhviettravel',
    utmMedium: b?.utmMedium ?? 'banner',
    utmCampaign: b?.utmCampaign ?? '',
    targetPaths: b?.targetPaths ?? [],
    startsAt: toLocalInput(b?.startsAt ?? null),
    endsAt: toLocalInput(b?.endsAt ?? null),
    position: b?.position ?? 0,
    isActive: b?.isActive ?? true,
  }
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-foreground">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
    </label>
  )
}

export function BannerForm({ initial, defaultPlacement, canManage }: { initial: AdminBanner | null; defaultPlacement: PromoPlacement; canManage: boolean }) {
  const router = useRouter()
  const [form, setForm] = useState<FormState>(() => initialState(initial, defaultPlacement))
  const [errors, setErrors] = useState<Map<string, string>>(new Map())
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const info = PLACEMENT_INFO[form.placement]
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))
  const readOnly = !canManage
  const external = isExternalLink(form.linkUrl)

  const preview: PromoBanner | null = useMemo(
    () =>
      form.desktop?.src
        ? {
            id: initial?.id ?? 'preview',
            placement: form.placement,
            imageDesktop: form.desktop.src,
            imageMobile: form.mobile?.src || null,
            alt: form.desktop.alt,
            linkUrl: '#',
            openInNewTab: false,
            isSponsored: form.isSponsored,
            sponsorName: form.sponsorName || null,
            badgeLabel: form.badgeLabel || null,
            utmSource: null,
            utmMedium: null,
            utmCampaign: null,
            targetPaths: [],
            startsAt: null,
            endsAt: null,
            position: 0,
          }
        : null,
    [form, initial?.id],
  )

  const save = () =>
    start(async () => {
      setMessage(null)
      const result = await saveBannerAction(initial?.id ?? null, {
        placement: form.placement,
        name: form.name,
        imageDesktop: form.desktop?.src ?? '',
        imageMobile: form.mobile?.src ?? '',
        alt: form.desktop?.alt ?? '',
        linkUrl: form.linkUrl,
        openInNewTab: form.openInNewTab,
        isSponsored: form.isSponsored,
        sponsorName: form.sponsorName,
        badgeLabel: form.badgeLabel,
        utmSource: form.utmSource,
        utmMedium: form.utmMedium,
        utmCampaign: form.utmCampaign,
        targetPaths: info.pageTargeting ? form.targetPaths : [],
        startsAt: toIso(form.startsAt),
        endsAt: toIso(form.endsAt),
        position: form.position,
        isActive: form.isActive,
      })
      if (!result.ok) {
        setErrors(new Map((result.errors ?? []).map((e) => [e.path, e.message])))
        setMessage({ ok: false, text: result.message })
        return
      }
      setErrors(new Map())
      setMessage({ ok: true, text: result.message })
      if (!initial && result.id) router.replace(`/admin/banner/${result.id}`)
      else router.refresh()
    })

  const remove = () =>
    start(async () => {
      if (!initial || !window.confirm('Chuyển banner này vào Thùng rác? Banner mất khỏi web ngay, khôi phục được trong Thùng rác. Số liệu lượt xem/nhấp vẫn được giữ trong hệ thống.')) return
      const result = await deleteBannerAction(initial.id)
      if (!result.ok) return setMessage({ ok: false, text: result.message })
      router.replace('/admin/banner')
    })

  const status = initial ? bannerStatus(initial) : null

  return (
    <div className="max-w-4xl space-y-5 pb-24">
      <div>
        <Link href="/admin/banner" className="text-xs text-muted-foreground hover:underline">
          ← Banner quảng cáo
        </Link>
        <h1 className="mt-1 font-display text-2xl font-bold text-foreground">{initial ? initial.name : 'Thêm banner'}</h1>
        {initial && (
          <p className="mt-1 text-sm text-muted-foreground">
            {status?.label} · {initial.viewCount.toLocaleString('vi-VN')} lượt xem · {initial.clickCount.toLocaleString('vi-VN')} lượt nhấp · tỉ lệ nhấp {clickRate(initial.viewCount, initial.clickCount)}
          </p>
        )}
      </div>

      <section className="space-y-4 rounded-xl border border-border bg-card p-4">
        <h2 className="font-display text-base font-semibold">1. Vị trí</h2>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Field label="Hiện ở đâu" hint={info.where}>
            <select className={INPUT} value={form.placement} disabled={readOnly} onChange={(e) => set('placement', e.target.value as PromoPlacement)}>
              {PROMO_PLACEMENTS.map((p) => (
                <option key={p} value={p}>
                  {PLACEMENT_INFO[p].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Thứ tự" hint="Số nhỏ chạy trước" error={errors.get('position')}>
            <input type="number" min={0} max={999} className={cn(INPUT, 'w-24')} value={form.position} disabled={readOnly} onChange={(e) => set('position', Number(e.target.value) || 0)} />
          </Field>
        </div>
        {info.pageTargeting && (
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-foreground">Chỉ hiện ở trang</legend>
            <p className="mb-2 text-xs text-muted-foreground">Không chọn trang nào = hiện ở mọi trang của vị trí này.</p>
            <div className="flex flex-wrap gap-2">
              {TARGETABLE_PAGES.map((page) => {
                const on = form.targetPaths.includes(page.path)
                return (
                  <button
                    key={page.path}
                    type="button"
                    disabled={readOnly}
                    aria-pressed={on}
                    onClick={() => set('targetPaths', on ? form.targetPaths.filter((p) => p !== page.path) : [...form.targetPaths, page.path])}
                    className={cn('rounded-full border px-3 py-1 text-xs', on ? 'border-mv-journey-blue bg-mv-journey-blue/10 font-semibold text-mv-journey-blue' : 'border-border text-muted-foreground hover:bg-secondary')}
                  >
                    {page.label}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}
        <Field label="Tên banner (chỉ hiện trong Admin)" error={errors.get('name')}>
          <input className={INPUT} value={form.name} disabled={readOnly} placeholder="vd. Hè 2027 – Combo Cát Bà" onChange={(e) => set('name', e.target.value)} />
        </Field>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-4">
        <h2 className="font-display text-base font-semibold">2. Ảnh banner</h2>
        {info.vertical ? (
          <p className="text-xs text-muted-foreground">
            Kích thước gợi ý: {info.desktopSize}. Ảnh hiện nguyên khung, rộng khoảng 200 đến 300px trên màn hình, nên dùng chữ to, ít chữ; mã QR khó quét trên máy tính nên hãy đặt đường dẫn bấm vào ở mục 3.
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Kích thước gợi ý: máy tính {info.desktopSize}, điện thoại {info.mobileSize}. Chữ quan trọng nên đặt giữa ảnh để không bị cắt.
          </p>
        )}
        <ImageField label="Ảnh cho máy tính" value={form.desktop} readOnly={readOnly} onChange={(v) => set('desktop', v)} />
        {(errors.get('imageDesktop') || errors.get('alt')) && <p className="text-xs text-destructive">{errors.get('imageDesktop') ?? errors.get('alt')}</p>}
        {!info.vertical && (
          <ImageField label="Ảnh cho điện thoại (không bắt buộc, để trống sẽ dùng ảnh máy tính)" value={form.mobile} optional readOnly={readOnly} onChange={(v) => set('mobile', v)} />
        )}
        {preview && (
          <div>
            <p className="mb-2 text-sm font-medium text-foreground">Xem trước</p>
            <div className={cn(form.placement === 'NEWS_SIDEBAR' || form.placement === 'POPUP' ? 'max-w-xs' : '', info.vertical && 'max-w-[260px]')}>
              <BannerCreative banner={preview} className="pointer-events-none" natural={info.vertical} />
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-4">
        <h2 className="font-display text-base font-semibold">3. Đường dẫn</h2>
        <Field
          label="Bấm vào banner sẽ đến"
          hint="Trang trong web: bắt đầu bằng / (vd. /uu-dai/combo-cat-ba). Trang ngoài hoặc landing page: dán đủ https://…"
          error={errors.get('linkUrl')}
        >
          <input className={INPUT} value={form.linkUrl} disabled={readOnly} placeholder="/uu-dai hoặc https://…" onChange={(e) => set('linkUrl', e.target.value)} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={form.openInNewTab} disabled={readOnly} onChange={(e) => set('openInNewTab', e.target.checked)} />
          Mở ở tab mới
        </label>
        {external && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="UTM source" error={errors.get('utmSource')}>
              <input className={INPUT} value={form.utmSource} disabled={readOnly} onChange={(e) => set('utmSource', e.target.value)} />
            </Field>
            <Field label="UTM medium" error={errors.get('utmMedium')}>
              <input className={INPUT} value={form.utmMedium} disabled={readOnly} onChange={(e) => set('utmMedium', e.target.value)} />
            </Field>
            <Field label="UTM campaign" error={errors.get('utmCampaign')}>
              <input className={INPUT} value={form.utmCampaign} disabled={readOnly} placeholder="vd. he-2027" onChange={(e) => set('utmCampaign', e.target.value)} />
            </Field>
            <p className="text-xs text-muted-foreground sm:col-span-3">Mã UTM chỉ gắn vào đường dẫn ra trang ngoài, để trang đích đo được khách đến từ banner nào.</p>
          </div>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={form.isSponsored} disabled={readOnly} onChange={(e) => set('isSponsored', e.target.checked)} />
          Banner tài trợ / của đối tác (hiện nhãn “Tài trợ”, báo cho Google đây là liên kết quảng cáo)
        </label>
        {form.isSponsored && (
          <Field label="Tên đối tác (hiện cạnh nhãn Tài trợ, không bắt buộc)">
            <input className={INPUT} value={form.sponsorName} disabled={readOnly} onChange={(e) => set('sponsorName', e.target.value)} />
          </Field>
        )}
        {!form.isSponsored && (
          <Field label="Nhãn góc banner (không bắt buộc, vd. “Thông tin hữu ích”, để trống thì không hiện nhãn)" error={errors.get('badgeLabel')}>
            <input className={INPUT} value={form.badgeLabel} disabled={readOnly} maxLength={40} onChange={(e) => set('badgeLabel', e.target.value)} />
          </Field>
        )}
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-4">
        <h2 className="font-display text-base font-semibold">4. Thời gian chạy</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bắt đầu" hint="Để trống = chạy ngay" error={errors.get('startsAt')}>
            <input type="datetime-local" className={INPUT} value={form.startsAt} disabled={readOnly} onChange={(e) => set('startsAt', e.target.value)} />
          </Field>
          <Field label="Kết thúc" hint="Để trống = không hạn. Hết hạn banner tự ẩn." error={errors.get('endsAt')}>
            <input type="datetime-local" className={INPUT} value={form.endsAt} disabled={readOnly} onChange={(e) => set('endsAt', e.target.value)} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={form.isActive} disabled={readOnly} onChange={(e) => set('isActive', e.target.checked)} />
          Bật banner
        </label>
      </section>

      {canManage && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-4 py-3">
            {message && (
              <p className={cn('flex items-center gap-1.5 text-sm', message.ok ? 'text-emerald-700' : 'text-destructive')}>
                {message.ok ? <CheckCircle2 className="size-4" /> : <AlertCircle className="size-4" />} {message.text}
              </p>
            )}
            <div className="ml-auto flex gap-2">
              {initial && (
                <MVButton type="button" variant="outline" size="sm" disabled={pending} onClick={remove}>
                  <Trash2 className="size-4" /> Xóa
                </MVButton>
              )}
              <MVButton type="button" size="sm" loading={pending} onClick={save}>
                Lưu banner
              </MVButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
