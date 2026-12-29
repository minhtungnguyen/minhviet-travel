'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { deleteShowroomItemAction, saveShowroomItemAction } from '@/app/admin/showroom/actions'
import {
  formatFacts,
  formatGallery,
  formatItinerary,
  formatRoomTypes,
  formatSources,
  parseFacts,
  parseGallery,
  parseItinerary,
  parseList,
  parseRoomTypes,
  parseSources,
  slugify,
} from '@/lib/showroom/showroom-form-codec'
import type { ShowroomArea, ShowroomItem, ShowroomKind, ShowroomStatus } from '@/modules/showroom/schemas/showroom.schema'
import { GalleryEditor } from '@/components/admin/group-tours/gallery-editor'
import { SHOWROOM_GALLERY_MAX, showroomGalleryAdvice } from '@/lib/group-tours/gallery-rules'
import { HotelSpecEditor, type HotelHeadlineForm, type SupplierPick } from '@/components/admin/showroom/hotel-spec-editor'
import { formToSpecInput, specToForm, type HotelSpecForm } from '@/lib/showroom/hotel-spec-codec'
import { emptyHotelSpec } from '@/lib/showroom/hotel-spec'
import { SeoAutoPreview } from '@/components/admin/seo/seo-auto-preview'
import { showroomAutoSeo, showroomSeoInput } from '@/lib/seo/auto-seo'

const INPUT = 'h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary'
const AREA = 'w-full rounded-lg border border-border bg-background px-3.5 py-2.5 font-mono text-[13px] leading-relaxed outline-none focus:border-primary'

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}

/**
 * One form for a cruise ship or a hotel. List fields are plain text, one
 * entry per line (see lib/showroom/showroom-form-codec.ts), so staff can
 * paste straight from a supplier's brochure.
 */
export function ShowroomItemForm({
  websiteId,
  kind,
  areas,
  item,
  canManage = true,
  canPublish,
  suppliers = [],
  canPickSupplier = false,
}: {
  websiteId: string
  kind: ShowroomKind
  areas: ShowroomArea[]
  item?: ShowroomItem
  canManage?: boolean
  canPublish: boolean
  /** Hotels: suppliers the person may pick (supplier.read), for the internal code. */
  suppliers?: SupplierPick[]
  canPickSupplier?: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const isCruise = kind === 'CRUISE'
  const noun = isCruise ? 'tàu' : 'khách sạn'
  const basePath = isCruise ? '/cruises' : '/hotels'
  const lockedLive = item?.status === 'PUBLISHED' && !canPublish
  const readOnly = !canManage || lockedLive

  const [f, setF] = useState({
    name: item?.name ?? '',
    slug: item?.slug ?? '',
    areaId: item?.areaId ?? areas[0]?.id ?? '',
    classLabel: item?.classLabel ?? '',
    tagline: item?.tagline ?? '',
    summary: item?.summary ?? '',
    description: item?.description ?? '',
    facts: formatFacts(item?.facts ?? []),
    amenities: (item?.amenities ?? []).join('\n'),
    roomTypes: formatRoomTypes(item?.roomTypes ?? []),
    itinerary: formatItinerary(item?.itinerary ?? []),
    address: item?.location.address ?? '',
    departure: item?.location.departure ?? '',
    mapUrl: item?.location.mapUrl ?? '',
    gallery: formatGallery(item?.gallery ?? []),
    illustrative: item?.gallery.some((image) => image.illustrative) ?? false,
    sources: formatSources(item?.sources ?? []),
    verificationNote: item?.verificationNote ?? '',
    isFeatured: item?.isFeatured ?? false,
    position: String(item?.position ?? 0),
    status: (item?.status ?? 'DRAFT') as ShowroomStatus,
    seoTitle: item?.seoTitle ?? '',
    seoDescription: item?.seoDescription ?? '',
  })
  const [head, setHeadState] = useState<HotelHeadlineForm>({
    propertyType: item?.propertyType ?? '',
    starRating: item?.starRating ? String(item.starRating) : '',
    starBasis: item?.starBasis ?? '',
    supplierId: item?.supplierId ?? '',
  })
  const [spec, setSpecState] = useState<HotelSpecForm>(() => specToForm(item?.spec ?? emptyHotelSpec()))
  const setHead = (patch: Partial<HotelHeadlineForm>) => {
    setSaved(false)
    setHeadState((prev) => ({ ...prev, ...patch }))
  }
  const setSpec = (patch: Partial<HotelSpecForm>) => {
    setSaved(false)
    setSpecState((prev) => ({ ...prev, ...patch }))
  }
  // Photos as rows for the picker; `f.gallery` keeps the same list as text ("Sửa dạng chữ").
  const [galleryImages, setGalleryImages] = useState(() => item?.gallery ?? [])
  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => {
    setSaved(false)
    setF((prev) => ({ ...prev, [key]: value }))
  }
  // Same formula as the public page (lib/seo/auto-seo.ts), shown under the empty SEO fields.
  const autoSeo = showroomAutoSeo(
    showroomSeoInput(
      {
        kind,
        name: f.name || (isCruise ? 'Tên du thuyền' : 'Tên khách sạn'),
        summary: f.summary,
        tagline: f.tagline,
        classLabel: f.classLabel,
        propertyType: head.propertyType || null,
        starRating: head.starRating ? Number(head.starRating) : null,
        starBasis: head.starBasis || null,
        location: { address: f.address, departure: f.departure },
      },
      areas.find((a) => a.id === f.areaId)?.name,
    ),
  )
  const text = (key: keyof typeof f) => ({
    value: f[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, e.target.value as never),
    disabled: readOnly,
  })

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    const opt = (value: string) => value.trim() || undefined
    const payload = {
      websiteId,
      kind,
      areaId: f.areaId,
      slug: f.slug || slugify(f.name),
      name: f.name,
      tagline: opt(f.tagline),
      summary: f.summary,
      description: opt(f.description),
      classLabel: opt(f.classLabel),
      facts: parseFacts(f.facts),
      amenities: parseList(f.amenities),
      roomTypes: parseRoomTypes(f.roomTypes),
      itinerary: parseItinerary(f.itinerary),
      location: { address: opt(f.address), departure: opt(f.departure), mapUrl: opt(f.mapUrl) },
      gallery: galleryImages.map((image) => ({
        ...image,
        alt: image.alt.trim() || f.name || 'Ảnh',
        illustrative: f.illustrative,
      })),
      sources: parseSources(f.sources),
      verificationNote: opt(f.verificationNote),
      isFeatured: f.isFeatured,
      position: Number.parseInt(f.position, 10) || 0,
      status: f.status,
      seoTitle: opt(f.seoTitle),
      seoDescription: opt(f.seoDescription),
      ...(isCruise
        ? {}
        : {
            propertyType: head.propertyType || undefined,
            starRating: head.starRating ? Number(head.starRating) : undefined,
            starBasis: head.starRating ? head.starBasis || undefined : undefined,
            spec: formToSpecInput(spec),
            supplierId: head.supplierId || undefined,
          }),
    }
    startTransition(async () => {
      const result = await saveShowroomItemAction(item?.id ?? null, payload)
      if (!result.ok) return setError(result.message)
      setSaved(true)
      if (!item && result.id) router.replace(`/admin/showroom/${result.id}`)
      else router.refresh()
    })
  }

  function remove() {
    if (!item) return
    // Two clicks instead of a browser confirm() dialog.
    if (!confirmDelete) return setConfirmDelete(true)
    setError(null)
    startTransition(async () => {
      const result = await deleteShowroomItemAction(item.id)
      if (!result.ok) return setError(result.message)
      router.replace(`/admin/showroom?kind=${kind}`)
    })
  }

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-8">
      <div>
        <Link href={`/admin/showroom?kind=${kind}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Danh sách
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold text-foreground">
          {item ? item.name : `Thêm ${noun} mới`}
        </h1>
        {item?.status === 'PUBLISHED' && (
          <a href={`${basePath}/${item.slug}`} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
            Xem trên website
          </a>
        )}
        {lockedLive && (
          <p className="mt-3 rounded-lg bg-warning/15 px-3.5 py-2.5 text-sm">
            Mục này đang hiển thị trên web. Cần quyền đăng bài (showroom.publish) để sửa.
          </p>
        )}
      </div>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">Thông tin chính</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Tên ${noun} *`}>
            <input required className={INPUT} {...text('name')} onBlur={() => !f.slug && set('slug', slugify(f.name))} />
          </Field>
          <Field label="Đường dẫn (slug)" hint={`Trang sẽ là ${basePath}/${f.slug || slugify(f.name) || '...'}`}>
            <input className={INPUT} {...text('slug')} placeholder={slugify(f.name)} />
          </Field>
          <Field label="Khu vực *" hint={areas.length === 0 ? 'Chưa có khu vực: thêm ở trang danh sách trước.' : undefined}>
            <select required className={INPUT} value={f.areaId} onChange={(e) => set('areaId', e.target.value)} disabled={readOnly}>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.region ? `${area.region} · ` : ''}{area.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Hạng (nhãn)" hint={isCruise ? 'VD: Du thuyền 5 sao, Du thuyền ngày' : 'Đã chọn Loại hình thì web tự ghi "Resort 5 sao" theo loại hình + sao có nguồn; ô này chỉ dùng khi chưa chọn.'}>
            <input className={INPUT} {...text('classLabel')} />
          </Field>
        </div>
        <Field label="Dòng phụ dưới tên" hint={isCruise ? 'VD: Du thuyền ngủ đêm · 46 cabin · 5 tầng' : 'VD: Resort 5 sao sát bãi Cát Cò'}>
          <input className={INPUT} {...text('tagline')} />
        </Field>
        <Field label="Tóm tắt *" hint="2–3 câu, hiện trên thẻ và đầu trang.">
          <textarea required rows={3} className={AREA} {...text('summary')} />
        </Field>
        <Field label="Giới thiệu chi tiết" hint="Cách đoạn bằng một dòng trống. Không cần ghi giá.">
          <textarea rows={6} className={AREA} {...text('description')} />
        </Field>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">Thông số, tiện ích, {isCruise ? 'cabin, lịch trình' : 'hạng phòng'}</h2>
        <Field label="Thông số nhanh" hint={isCruise ? 'Mỗi dòng: Nhãn: Giá trị. VD: Số cabin: 46' : 'Mỗi dòng: Nhãn: Giá trị. Khi thẻ thông số bên dưới đã có số phòng, giờ nhận phòng..., web hiện các ô tự sinh và ẩn ô này (khi có từ 4 ô trở lên).'}>
          <textarea rows={4} className={AREA} {...text('facts')} />
        </Field>
        <Field label="Tiện ích" hint="Mỗi dòng một tiện ích.">
          <textarea rows={5} className={AREA} {...text('amenities')} />
        </Field>
        <Field label={isCruise ? 'Hạng cabin' : 'Hạng phòng'} hint="Mỗi dòng: Tên | Diện tích | Ghi chú. VD: Deluxe | 30 m² | Ban công riêng">
          <textarea rows={4} className={AREA} {...text('roomTypes')} />
        </Field>
        <Field label={isCruise ? 'Lịch trình' : 'Điểm nổi bật (không bắt buộc)'} hint="Mỗi dòng: Tiêu đề | Mô tả">
          <textarea rows={4} className={AREA} {...text('itinerary')} />
        </Field>
      </section>

      {!isCruise && (
        <HotelSpecEditor
          head={head}
          setHead={setHead}
          spec={spec}
          setSpec={setSpec}
          readOnly={readOnly}
          suppliers={suppliers}
          canPickSupplier={canPickSupplier}
          internalCode={item?.internalCode}
        />
      )}

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">Vị trí và ảnh</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Địa chỉ / vùng">
            <input className={INPUT} {...text('address')} />
          </Field>
          <Field label={isCruise ? 'Bến khởi hành' : 'Di chuyển'}>
            <input className={INPUT} {...text('departure')} />
          </Field>
        </div>
        <Field label="Link Google Maps (không bắt buộc)">
          <input type="url" className={INPUT} {...text('mapUrl')} />
        </Field>
        <div className="space-y-1.5">
          <span className="text-sm font-medium text-foreground">Ảnh</span>
          <GalleryEditor
            images={galleryImages}
            onChange={(images) => {
              setGalleryImages(images)
              set('gallery', formatGallery(images.map((image) => ({ ...image, alt: image.alt.replace(/\|/g, '/') }))))
            }}
            toImage={(src, alt) => ({ src, alt, illustrative: f.illustrative })}
            text={f.gallery}
            onTextChange={(value) => {
              setGalleryImages(parseGallery(value, f.illustrative))
              set('gallery', value)
            }}
            adviceFor={showroomGalleryAdvice}
            max={SHOWROOM_GALLERY_MAX}
            captionPlaceholder={isCruise ? 'Mô tả ngắn, ví dụ: Cabin hướng vịnh' : 'Mô tả ngắn, ví dụ: Hồ bơi vô cực nhìn ra thung lũng'}
            disabled={readOnly}
          />
          <span className="block text-xs text-muted-foreground">
            Bấm nút để tải ảnh từ máy lên (nhiều ảnh một lúc, kéo thả được) hoặc chọn ảnh đã có trong Thư viện. Ảnh đầu tiên là ảnh bìa. Chỉ dùng ảnh có quyền sử dụng (ảnh nhà cung cấp gửi hoặc ảnh tự chụp).
          </span>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.illustrative} onChange={(e) => set('illustrative', e.target.checked)} disabled={readOnly} />
          Đây là ảnh minh họa khu vực, chưa phải ảnh chính thức (web sẽ ghi &quot;Ảnh minh họa&quot;)
        </label>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">Nguồn và ghi chú nội bộ</h2>
        <Field label="Nguồn thông tin" hint="Mỗi dòng: Tên nguồn | https://... Hiện nhỏ cuối trang.">
          <textarea rows={3} className={AREA} {...text('sources')} />
        </Field>
        <Field label="Ghi chú cần xác nhận (chỉ nhân viên thấy)" hint="Số liệu nào còn nghi ngờ, cần hỏi lại nhà cung cấp.">
          <textarea rows={3} className={AREA} {...text('verificationNote')} />
        </Field>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">SEO và hiển thị</h2>
        <Field label="Tiêu đề SEO" hint="Để trống: hệ thống tự viết “Tên – loại, địa điểm | Minh Việt Travel” (≤ 60 ký tự). Chỉ điền khi muốn viết khác.">
          <input className={INPUT} placeholder={autoSeo.title} {...text('seoTitle')} />
        </Field>
        <Field label="Mô tả SEO" hint="Để trống: hệ thống tự viết từ Tóm tắt, câu giới thiệu và địa chỉ, không có giá (≤ 160 ký tự).">
          <textarea rows={2} className={AREA} placeholder={autoSeo.description} {...text('seoDescription')} />
        </Field>
        <SeoAutoPreview
          path={`${basePath}/${f.slug || 'duong-dan'}`}
          autoTitle={autoSeo.title}
          autoDescription={autoSeo.description}
          manualTitle={f.seoTitle}
          manualDescription={f.seoDescription}
          onUseTitle={(v) => set('seoTitle', v)}
          onUseDescription={(v) => set('seoDescription', v)}
          disabled={readOnly}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Trạng thái">
            <select className={INPUT} value={f.status} onChange={(e) => set('status', e.target.value as ShowroomStatus)} disabled={readOnly}>
              <option value="DRAFT">Nháp (chưa hiện)</option>
              <option value="PUBLISHED" disabled={!canPublish}>Đang hiển thị{canPublish ? '' : ' (cần quyền duyệt)'}</option>
              <option value="ARCHIVED">Ẩn</option>
            </select>
          </Field>
          <Field label="Thứ tự" hint="Số nhỏ lên trước.">
            <input type="number" className={INPUT} {...text('position')} />
          </Field>
          <label className="flex items-center gap-2 pt-7 text-sm">
            <input type="checkbox" checked={f.isFeatured} onChange={(e) => set('isFeatured', e.target.checked)} disabled={readOnly} />
            Nổi bật (lên đầu khu vực)
          </label>
        </div>
      </section>

      {error && (
        <p className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
        </p>
      )}
      {saved && (
        <p className="flex items-center gap-2 text-sm text-success">
          <CheckCircle2 className="size-4" /> Đã lưu. Website cập nhật trong vài giây.
        </p>
      )}

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3">
          <MVButton type="submit" loading={pending}>
            {item ? 'Lưu thay đổi' : `Tạo ${noun}`}
          </MVButton>
          {item && (
            <MVButton type="button" variant="ghost" onClick={remove} disabled={pending}>
              {confirmDelete ? 'Bấm lần nữa để chuyển vào Thùng rác' : 'Xóa mục này'}
            </MVButton>
          )}
        </div>
      )}
    </form>
  )
}
