'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowLeft, CheckCircle2, FileText, Plus, Trash2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { deleteGroupTourAction, saveGroupTourAction } from '@/app/admin/tour-ghep/actions'
import {
  formatGallery,
  formatLegs,
  formatList,
  formatPriceOptions,
  formatTags,
  parseGallery,
  parseLegs,
  parseList,
  parsePriceOptions,
  parseTags,
} from '@/lib/group-tours/form-codec'
import { GROUP_TOUR_PATHS, todayInVietnam, TRANSPORT_LABELS } from '@/lib/group-tours/derive'
import { SeoAutoPreview } from '@/components/admin/seo/seo-auto-preview'
import { groupTourAutoSeo, groupTourSeoInput } from '@/lib/seo/auto-seo'
import { slugify } from '@/lib/group-tours/slugify'
import type { PickupSummary } from '@/lib/group-tour-pickups/schema'
import { tourCompleteness } from '@/lib/group-tours/completeness'
import { CompletenessList } from '@/components/admin/group-tours/completeness-list'
import { VisaFormsEditor, toVisaFormsValue, visaFormsPayload, type VisaFormsValue } from '@/components/admin/group-tours/visa-forms-editor'
import { countMeals } from '@/lib/group-tours/meals'
import { programPreviewPath } from '@/lib/group-tours/program/paths'
import { SpecCardEditor, specCardPayload, toSpecCardForm, type SpecCardForm } from '@/components/admin/group-tours/spec-card-editor'
import { PricingPolicyEditor, pricingPolicyPayload, toPricingPolicyForm, type PricingPolicyForm, type SupplierOption } from '@/components/admin/group-tours/pricing-policy-editor'
import { CountryPicker } from '@/components/admin/countries/country-picker'
import type { SharedCountry } from '@/lib/countries/model'
import { GalleryEditor } from '@/components/admin/group-tours/gallery-editor'
import type {
  DepartureStatus,
  GroupTourRecurrence,
  GroupTour,
  GroupTourMarket,
  GroupTourStatus,
  ItineraryDay,
  TransportMode,
} from '@/modules/group-tours/schemas/group-tour.schema'
import { TRANSPORT_MODES } from '@/modules/group-tours/schemas/group-tour.schema'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary disabled:opacity-70'
const AREA = 'w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-[13px] leading-relaxed outline-none focus:border-primary'
const CELL = 'h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 text-sm outline-none focus:border-primary'

function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block space-y-1.5 ${className ?? ''}`}>
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 className="font-display text-base font-semibold">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

type DepartureRow = {
  key: string
  id?: string
  departureDate: string
  returnDate: string
  priceAdult: string
  priceChild: string
  priceChildNote: string
  priceInfant: string
  priceInfantNote: string
  singleSupplement: string
  seatsTotal: string
  seatsAvailable: string
  status: DepartureStatus
  note: string
}

const str = (v: number | string | undefined) => (v === undefined ? '' : String(v))
const num = (v: string) => {
  const digits = v.replace(/[^\d]/g, '')
  return digits ? Number(digits) : undefined
}
const opt = (v: string) => v.trim() || undefined

let rowCounter = 0
const newKey = () => `row-${++rowCounter}`

const WEEKDAY_OPTIONS = [
  { value: 1, label: 'T2' },
  { value: 2, label: 'T3' },
  { value: 3, label: 'T4' },
  { value: 4, label: 'T5' },
  { value: 5, label: 'T6' },
  { value: 6, label: 'T7' },
  { value: 0, label: 'CN' },
]

type RecurrenceForm = {
  pattern: 'NONE' | GroupTourRecurrence['pattern']
  weekdays: number[]
  startDate: string
  endDate: string
  priceAdult: string
  priceChild: string
  priceChildNote: string
  priceInfant: string
  priceInfantNote: string
  singleSupplement: string
  note: string
}

const toRecurrenceForm = (r?: GroupTourRecurrence): RecurrenceForm => ({
  pattern: r?.pattern ?? 'NONE',
  weekdays: r?.weekdays ?? [],
  startDate: r?.startDate ?? '',
  endDate: r?.endDate ?? '',
  priceAdult: r?.priceAdult === undefined ? '' : String(r.priceAdult),
  priceChild: r?.priceChild === undefined ? '' : String(r.priceChild),
  priceChildNote: r?.priceChildNote ?? '',
  priceInfant: r?.priceInfant === undefined ? '' : String(r.priceInfant),
  priceInfantNote: r?.priceInfantNote ?? '',
  singleSupplement: r?.singleSupplement === undefined ? '' : String(r.singleSupplement),
  note: r?.note ?? '',
})

const TRANSPORT_OPTIONS = TRANSPORT_MODES.map((value) => ({ value, label: TRANSPORT_LABELS[value] }))

/**
 * One form for an international or domestic tour ghép: content, transport,
 * hotel, itinerary days and the departure table (every date, any month).
 */
export function GroupTourForm({
  websiteId,
  market,
  tour,
  canManage = true,
  canPublish,
  pricingReady = false,
  suppliers = [],
  canPickSupplier = false,
  visaReady = false,
  sharedCountries = null,
  pickupSummary,
  backHref,
}: {
  websiteId: string
  market: GroupTourMarket
  tour?: GroupTour
  canManage?: boolean
  canPublish: boolean
  /** Migration 0052 is on the database: show % / ưu đãi nhóm / mã nội bộ. */
  pricingReady?: boolean
  suppliers?: SupplierOption[]
  canPickSupplier?: boolean
  /** Migration 0053 is on the database: show visa / ảnh mẫu hộ chiếu / form tải về. */
  visaReady?: boolean
  /** The shared list (Admin → Danh mục nước). null before migration 0067: countries are typed as before. */
  sharedCountries?: SharedCountry[] | null
  /** Điểm đón are edited in their own panel below this form (migration 0062); only counted here. */
  pickupSummary?: PickupSummary
  /** The filtered list the person came from; default: the tour's market. */
  backHref?: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [showPast, setShowPast] = useState(false)
  const lockedLive = tour?.status === 'PUBLISHED' && !canPublish
  const readOnly = !canManage || lockedLive
  const basePath = GROUP_TOUR_PATHS[tour?.market ?? market]
  const today = todayInVietnam()

  const [f, setF] = useState({
    market: tour?.market ?? market,
    code: tour?.code ?? '',
    name: tour?.name ?? '',
    slug: tour?.slug ?? '',
    route: tour?.route ?? '',
    summary: tour?.summary ?? '',
    durationDays: str(tour?.durationDays ?? 4),
    durationNights: str(tour?.durationNights ?? 3),
    departureCities: formatTags(tour?.departureCities ?? ['Hà Nội']),
    region: tour?.region ?? '',
    countries: formatTags(tour?.countries ?? []),
    destinations: formatTags(tour?.destinations ?? []),
    themes: formatTags(tour?.themes ?? []),
    transportModes: tour?.transportModes ?? (['FLIGHT'] as TransportMode[]),
    carrier: tour?.carrier ?? '',
    transportLegs: formatLegs(tour?.transportLegs ?? []),
    transportNote: tour?.transportNote ?? '',
    hotelStarsMin: str(tour?.hotelStarsMin),
    hotelStarsMax: str(tour?.hotelStarsMax),
    hotelNote: tour?.hotelNote ?? '',
    groupSizeNote: tour?.groupSizeNote ?? '',
    singleSupplementNote: tour?.singleSupplementNote ?? '',
    priceOptions: formatPriceOptions(tour?.priceOptions ?? []),
    highlights: formatList(tour?.highlights ?? []),
    includes: formatList(tour?.includes ?? []),
    excludes: formatList(tour?.excludes ?? []),
    childPolicy: formatList(tour?.childPolicy ?? []),
    notes: formatList(tour?.notes ?? []),
    cancellationPolicy: formatList(tour?.cancellationPolicy ?? []),
    gallery: formatGallery(tour?.gallery ?? []),
    internalNote: tour?.internalNote ?? '',
    sourceRef: tour?.sourceRef ?? '',
    isFeatured: tour?.isFeatured ?? false,
    position: str(tour?.position ?? 100),
    status: (tour?.status ?? 'DRAFT') as GroupTourStatus,
    seoTitle: tour?.seoTitle ?? '',
    seoDescription: tour?.seoDescription ?? '',
  })
  const [pricing, setPricingState] = useState<PricingPolicyForm>(() => toPricingPolicyForm(tour))
  const setPricing = (next: PricingPolicyForm) => {
    setSaved(false)
    setPricingState(next)
  }
  const [spec, setSpecState] = useState<SpecCardForm>(() => toSpecCardForm(tour))
  const setSpec = (next: SpecCardForm) => {
    setSaved(false)
    setSpecState(next)
  }
  const [visa, setVisaState] = useState<VisaFormsValue>(() => toVisaFormsValue(tour))
  const setVisa = (next: VisaFormsValue) => {
    setSaved(false)
    setVisaState(next)
  }
  const [rec, setRec] = useState<RecurrenceForm>(toRecurrenceForm(tour?.recurrence))
  const setR = (patch: Partial<RecurrenceForm>) => {
    setSaved(false)
    setRec((prev) => ({ ...prev, ...patch }))
  }
  const [days, setDays] = useState<(ItineraryDay & { key: string })[]>(
    (tour?.itinerary ?? []).map((d) => ({ ...d, key: newKey() })),
  )
  const [departures, setDepartures] = useState<DepartureRow[]>(
    (tour?.departures ?? []).map((d) => ({
      key: newKey(),
      id: d.id,
      departureDate: d.departureDate,
      returnDate: d.returnDate ?? '',
      priceAdult: str(d.priceAdult),
      priceChild: str(d.priceChild),
      priceChildNote: d.priceChildNote ?? '',
      priceInfant: str(d.priceInfant),
      priceInfantNote: d.priceInfantNote ?? '',
      singleSupplement: str(d.singleSupplement),
      seatsTotal: str(d.seatsTotal),
      seatsAvailable: str(d.seatsAvailable),
      status: d.status,
      note: d.note ?? '',
    })),
  )

  // Same formula as the public page (lib/seo/auto-seo.ts), shown under the empty SEO fields.
  const autoSeo = groupTourAutoSeo(
    groupTourSeoInput({
      name: f.name || 'Tên tour',
      summary: f.summary,
      durationDays: Number(f.durationDays) || null,
      durationNights: f.durationNights === '' ? null : Number(f.durationNights),
      departureCities: parseTags(f.departureCities),
      countries: parseTags(f.countries),
      destinations: parseTags(f.destinations),
      highlights: parseList(f.highlights),
      recurrence: rec.pattern === 'NONE' ? null : { pattern: rec.pattern },
    }),
  )
  const touch = () => setSaved(false)
  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => {
    touch()
    setF((prev) => ({ ...prev, [key]: value }))
  }
  const text = (key: keyof typeof f) => ({
    value: f[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, e.target.value as never),
    disabled: readOnly,
  })
  const setDay = (key: string, patch: Partial<ItineraryDay>) => {
    touch()
    setDays((list) => list.map((d) => (d.key === key ? { ...d, ...patch } : d)))
  }
  const setDep = (key: string, patch: Partial<DepartureRow>) => {
    touch()
    setDepartures((list) => list.map((d) => (d.key === key ? { ...d, ...patch } : d)))
  }
  const addDeparture = () => {
    touch()
    const last = departures[departures.length - 1]
    setDepartures((list) => [
      ...list,
      {
        ...(last ?? {
          returnDate: '',
          priceAdult: '',
          priceChild: '',
          priceChildNote: '',
          priceInfant: '',
          priceInfantNote: '',
          singleSupplement: '',
          seatsTotal: '',
          seatsAvailable: '',
          note: '',
        }),
        status: 'OPEN',
        key: newKey(),
        id: undefined,
        departureDate: '',
        returnDate: '',
      } as DepartureRow,
    ])
  }

  const sorted = [...departures].sort((a, b) => (a.departureDate || '9999').localeCompare(b.departureDate || '9999'))
  const pastCount = sorted.filter((d) => d.departureDate && d.departureDate < today).length
  const visibleDepartures = showPast ? sorted : sorted.filter((d) => !d.departureDate || d.departureDate >= today)

  const galleryImages = useMemo(() => parseGallery(f.gallery).filter((img) => img.src), [f.gallery])
  const completeness = tourCompleteness({ ...buildPayload(), pickups: pickupSummary }, today)

  function buildPayload() {
    return {
      websiteId,
      market: f.market,
      code: opt(f.code),
      slug: f.slug || slugify(f.name),
      name: f.name,
      route: opt(f.route),
      summary: f.summary,
      durationDays: Number(f.durationDays),
      durationNights: Number(f.durationNights),
      departureCities: parseTags(f.departureCities),
      region: f.region,
      countries: parseTags(f.countries),
      destinations: parseTags(f.destinations),
      themes: parseTags(f.themes),
      transportModes: f.transportModes,
      carrier: opt(f.carrier),
      transportLegs: parseLegs(f.transportLegs),
      transportNote: opt(f.transportNote),
      hotelStarsMin: num(f.hotelStarsMin),
      hotelStarsMax: num(f.hotelStarsMax),
      hotelNote: opt(f.hotelNote),
      groupSizeNote: opt(f.groupSizeNote),
      singleSupplementNote: opt(f.singleSupplementNote),
      priceOptions: parsePriceOptions(f.priceOptions),
      highlights: parseList(f.highlights),
      itinerary: days.map((d, i) => ({
        day: Number(d.day) || i + 1,
        title: d.title,
        meals: opt(d.meals ?? ''),
        description: d.description ?? '',
        overnight: opt(d.overnight ?? ''),
        ...(d.sights?.length ? { sights: d.sights } : {}),
      })),
      includes: parseList(f.includes),
      excludes: parseList(f.excludes),
      childPolicy: parseList(f.childPolicy),
      notes: parseList(f.notes),
      cancellationPolicy: parseList(f.cancellationPolicy),
      gallery: parseGallery(f.gallery),
      departures: departures
        .filter((d) => d.departureDate)
        .map((d) => ({
          ...(d.id ? { id: d.id } : {}),
          departureDate: d.departureDate,
          returnDate: opt(d.returnDate),
          priceAdult: num(d.priceAdult),
          priceChild: num(d.priceChild),
          priceChildNote: opt(d.priceChildNote),
          priceInfant: num(d.priceInfant),
          priceInfantNote: opt(d.priceInfantNote),
          singleSupplement: num(d.singleSupplement),
          seatsTotal: num(d.seatsTotal),
          seatsAvailable: num(d.seatsAvailable),
          status: d.status,
          note: opt(d.note),
        })),
      recurrence:
        rec.pattern === 'NONE'
          ? undefined
          : {
              pattern: rec.pattern,
              weekdays: rec.pattern === 'WEEKLY' ? rec.weekdays : [],
              startDate: opt(rec.startDate),
              endDate: opt(rec.endDate),
              priceAdult: num(rec.priceAdult),
              priceChild: num(rec.priceChild),
              priceChildNote: opt(rec.priceChildNote),
              priceInfant: num(rec.priceInfant),
              priceInfantNote: opt(rec.priceInfantNote),
              singleSupplement: num(rec.singleSupplement),
              note: opt(rec.note),
            },
      internalNote: opt(f.internalNote),
      sourceRef: opt(f.sourceRef),
      isFeatured: f.isFeatured,
      position: Number.parseInt(f.position, 10) || 0,
      status: f.status,
      seoTitle: opt(f.seoTitle),
      seoDescription: opt(f.seoDescription),
      ...pricingPolicyPayload(pricing, pricingReady),
      ...specCardPayload(spec, pricingReady),
      ...visaFormsPayload(visa, pricingReady && visaReady),
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    const payload = buildPayload()
    startTransition(async () => {
      const result = await saveGroupTourAction(tour?.id ?? null, payload)
      if (!result.ok) return setError(result.message)
      setSaved(true)
      if (!tour && result.id) router.replace(`/admin/tour-ghep/${result.id}`)
      else router.refresh()
    })
  }

  function remove() {
    if (!tour) return
    if (!confirmDelete) return setConfirmDelete(true)
    setError(null)
    startTransition(async () => {
      const result = await deleteGroupTourAction(tour.id)
      if (!result.ok) return setError(result.message)
      router.replace(backHref ?? `/admin/tour-ghep?market=${tour.market}`)
    })
  }

  return (
    <form onSubmit={submit} className="max-w-5xl space-y-6">
      <div>
        <Link href={backHref ?? `/admin/tour-ghep?market=${f.market}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Danh sách tour ghép
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold text-foreground">{tour ? tour.name : 'Thêm tour ghép mới'}</h1>
        {tour?.status === 'PUBLISHED' && (
          <a href={`${basePath}/${tour.slug}`} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
            Xem trên website
          </a>
        )}
        {tour && (
          <a
            href={programPreviewPath(tour.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-3 inline-flex items-center gap-1 text-sm font-semibold text-amber-800 hover:underline"
            title="File PDF theo mẫu Minh Việt, dựng từ dữ liệu đã lưu (lưu trước rồi bấm để thấy bản mới)"
          >
            <FileText className="size-4" /> Xem trước file chương trình (PDF)
          </a>
        )}
        {lockedLive && (
          <p className="mt-3 rounded-lg bg-warning/15 px-3.5 py-2.5 text-sm">
            Tour đang hiển thị trên web. Cần quyền đăng (group_tour.publish) để sửa.
          </p>
        )}
      </div>

      <CompletenessList items={completeness} note="Chỉ để nhắc: tour vẫn lưu và xuất bản được khi còn thiếu." />

      <Section title="Thông tin chính">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Loại tour *">
            <select className={INPUT} value={f.market} onChange={(e) => set('market', e.target.value as GroupTourMarket)} disabled={readOnly}>
              <option value="INTERNATIONAL">Quốc tế</option>
              <option value="DOMESTIC">Trong nước</option>
            </select>
          </Field>
          <Field label="Mã phụ" hint="Không bắt buộc. Dùng để nhập lịch bằng CSV. Khách thấy mã MV_ ở phần Nhà cung cấp bên dưới.">
            <input className={INPUT} {...text('code')} />
          </Field>
          <Field label="Khu vực *" hint="VD: Đông Bắc Á, Trung Quốc, Miền Bắc">
            <input required className={INPUT} {...text('region')} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tên tour *">
            <input required className={INPUT} {...text('name')} onBlur={() => !f.slug && set('slug', slugify(f.name))} />
          </Field>
          <Field label="Đường dẫn (slug)" hint={`Trang: ${GROUP_TOUR_PATHS[f.market]}/${f.slug || slugify(f.name) || '...'}`}>
            <input className={INPUT} {...text('slug')} placeholder={slugify(f.name)} />
          </Field>
        </div>
        <Field label="Hành trình (một dòng)" hint="VD: Hà Nội – Nagoya – Kyoto – Tokyo">
          <input className={INPUT} {...text('route')} />
        </Field>
        <Field label="Tóm tắt *" hint="2–3 câu, hiện trên thẻ tour và đầu trang chi tiết.">
          <textarea required rows={3} className={AREA} {...text('summary')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Số ngày *">
            <input required type="number" min={1} className={INPUT} {...text('durationDays')} />
          </Field>
          <Field label="Số đêm *">
            <input required type="number" min={0} className={INPUT} {...text('durationNights')} />
          </Field>
          <Field label="Khởi hành từ" hint="Cách nhau dấu phẩy. Chỗ đón, giờ đón nhập ở khung Điểm đón khách, cuối trang sửa tour." className="sm:col-span-2">
            <input className={INPUT} {...text('departureCities')} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {f.market === 'INTERNATIONAL' && sharedCountries ? (
            <CountryPicker
              label="Quốc gia"
              countries={sharedCountries}
              value={parseTags(f.countries)}
              onChange={(names) => set('countries', formatTags(names))}
              disabled={readOnly}
            />
          ) : (
            <Field
              label={f.market === 'DOMESTIC' ? 'Tỉnh / thành phố' : 'Quốc gia'}
              hint="Cách nhau dấu phẩy. Dùng cho bộ lọc."
            >
              <input className={INPUT} {...text('countries')} />
            </Field>
          )}
          <Field label="Điểm đến" hint="Thành phố, điểm tham quan chính">
            <input className={INPUT} {...text('destinations')} />
          </Field>
          <Field label="Chủ đề" hint="VD: Hoa anh đào, Trượt tuyết, Tết">
            <input className={INPUT} {...text('themes')} />
          </Field>
        </div>
        <Field label="Điểm nổi bật" hint="Mỗi dòng một ý.">
          <textarea rows={4} className={AREA} {...text('highlights')} />
        </Field>
      </Section>

      <Section
        title="Lịch lặp: khởi hành hàng ngày, hàng tuần"
        hint="Dùng cho tour đi mọi ngày hoặc cố định thứ trong tuần. Web tự hiện các ngày sắp tới, không cần nhập từng ngày. Ngày lễ, Tết có giá riêng thì nhập thêm ở bảng Lịch khởi hành bên dưới."
      >
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['NONE', 'Không lặp'],
              ['DAILY', 'Hàng ngày'],
              ['WEEKLY', 'Hàng tuần'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              disabled={readOnly}
              onClick={() => setR({ pattern: value })}
              className={`rounded-lg border px-3 py-1.5 text-sm ${rec.pattern === value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {rec.pattern === 'WEEKLY' && (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Thứ khởi hành</p>
            <div className="flex flex-wrap gap-2">
              {WEEKDAY_OPTIONS.map((w) => (
                <label key={w.value} className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm">
                  <input
                    type="checkbox"
                    disabled={readOnly}
                    checked={rec.weekdays.includes(w.value)}
                    onChange={(e) =>
                      setR({ weekdays: e.target.checked ? [...rec.weekdays, w.value] : rec.weekdays.filter((d) => d !== w.value) })
                    }
                  />
                  {w.label}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Không chọn thứ nào thì web ghi &quot;Khởi hành hàng tuần&quot; và nhận mọi ngày.</p>
          </div>
        )}
        {rec.pattern !== 'NONE' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Giá người lớn (đ)" hint="Trống = Liên hệ báo giá">
              <input className={INPUT} inputMode="numeric" value={rec.priceAdult} disabled={readOnly} onChange={(e) => setR({ priceAdult: e.target.value })} />
            </Field>
            <Field label="Giá trẻ em (đ)">
              <input className={INPUT} inputMode="numeric" value={rec.priceChild} disabled={readOnly} onChange={(e) => setR({ priceChild: e.target.value })} />
            </Field>
            <Field label="Ghi chú giá trẻ em" hint="VD 75% giá người lớn (5–9 tuổi)">
              <input className={INPUT} value={rec.priceChildNote} disabled={readOnly} onChange={(e) => setR({ priceChildNote: e.target.value })} />
            </Field>
            <Field label="Ghi chú em bé">
              <input className={INPUT} value={rec.priceInfantNote} disabled={readOnly} onChange={(e) => setR({ priceInfantNote: e.target.value })} />
            </Field>
            <Field label="Áp dụng từ ngày" hint="Trống = ngay bây giờ">
              <input type="date" className={INPUT} value={rec.startDate} disabled={readOnly} onChange={(e) => setR({ startDate: e.target.value })} />
            </Field>
            <Field label="Đến ngày" hint="Trống = quanh năm">
              <input type="date" className={INPUT} value={rec.endDate} disabled={readOnly} onChange={(e) => setR({ endDate: e.target.value })} />
            </Field>
            <Field label="Ghi chú hiển thị" className="sm:col-span-2" hint="VD: Không áp dụng dịp lễ, Tết">
              <input className={INPUT} value={rec.note} disabled={readOnly} onChange={(e) => setR({ note: e.target.value })} />
            </Field>
          </div>
        )}
      </Section>

      <Section
        title="Bảng giá theo lựa chọn"
        hint="Dùng khi giá phụ thuộc lựa chọn của khách: hạng khách sạn, có/không ăn trưa, điểm đón... Mỗi dòng: Tên lựa chọn | Giá người lớn | Ghi chú. Để trống nếu tour chỉ có một mức giá."
      >
        <textarea className={AREA} rows={5} {...text('priceOptions')} placeholder="Khách sạn 3 sao phố | 1950000 | Happy, Maison, Đức Lam Hà hoặc tương đương" />
      </Section>

      <Section title="Lịch khởi hành và giá" hint="Thêm bao nhiêu ngày cũng được, kể cả nhiều tháng tới. Ngày đã qua tự ẩn trên web. Giá ghi bằng số (VD 14990000). Để trống giá thì web hiện Liên hệ báo giá.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-1 py-1.5 font-medium">Ngày đi *</th>
                <th className="px-1 py-1.5 font-medium">Ngày về</th>
                <th className="px-1 py-1.5 font-medium">Giá người lớn</th>
                <th className="px-1 py-1.5 font-medium">Trẻ em (số hoặc ghi chú)</th>
                <th className="px-1 py-1.5 font-medium">Em bé (số hoặc ghi chú)</th>
                <th className="px-1 py-1.5 font-medium">Phòng đơn</th>
                <th className="px-1 py-1.5 font-medium">Còn chỗ</th>
                <th className="px-1 py-1.5 font-medium">Trạng thái</th>
                <th className="px-1 py-1.5 font-medium">Ghi chú</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visibleDepartures.map((d) => {
                const past = d.departureDate && d.departureDate < today
                return (
                  <tr key={d.key} className={past ? 'opacity-50' : ''}>
                    <td className="px-1 py-1">
                      <input type="date" required className={CELL} value={d.departureDate} disabled={readOnly} onChange={(e) => setDep(d.key, { departureDate: e.target.value })} />
                    </td>
                    <td className="px-1 py-1">
                      <input type="date" className={CELL} value={d.returnDate} disabled={readOnly} onChange={(e) => setDep(d.key, { returnDate: e.target.value })} />
                    </td>
                    <td className="px-1 py-1">
                      <input inputMode="numeric" className={CELL} value={d.priceAdult} disabled={readOnly} onChange={(e) => setDep(d.key, { priceAdult: e.target.value })} />
                    </td>
                    <td className="px-1 py-1">
                      <input
                        className={CELL}
                        value={d.priceChild || d.priceChildNote}
                        disabled={readOnly}
                        placeholder="VD 90% giá NL"
                        onChange={(e) => {
                          const v = e.target.value
                          setDep(d.key, /^[\d.,\s]+$/.test(v) ? { priceChild: v, priceChildNote: '' } : { priceChild: '', priceChildNote: v })
                        }}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <input
                        className={CELL}
                        value={d.priceInfant || d.priceInfantNote}
                        disabled={readOnly}
                        placeholder="VD 30% giá NL"
                        onChange={(e) => {
                          const v = e.target.value
                          setDep(d.key, /^[\d.,\s]+$/.test(v) ? { priceInfant: v, priceInfantNote: '' } : { priceInfant: '', priceInfantNote: v })
                        }}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <input inputMode="numeric" className={CELL} value={d.singleSupplement} disabled={readOnly} onChange={(e) => setDep(d.key, { singleSupplement: e.target.value })} />
                    </td>
                    <td className="px-1 py-1">
                      <input inputMode="numeric" className={CELL} value={d.seatsAvailable} disabled={readOnly} onChange={(e) => setDep(d.key, { seatsAvailable: e.target.value })} />
                    </td>
                    <td className="px-1 py-1">
                      <select className={CELL} value={d.status} disabled={readOnly} onChange={(e) => setDep(d.key, { status: e.target.value as DepartureStatus })}>
                        <option value="OPEN">Nhận khách</option>
                        <option value="LIMITED">Sắp đầy</option>
                        <option value="FULL">Hết chỗ</option>
                        <option value="CANCELLED">Hủy (ẩn)</option>
                      </select>
                    </td>
                    <td className="px-1 py-1">
                      <input className={CELL} value={d.note} disabled={readOnly} placeholder="VD Tết" onChange={(e) => setDep(d.key, { note: e.target.value })} />
                    </td>
                    <td className="px-1 py-1">
                      {!readOnly && (
                        <button
                          type="button"
                          aria-label="Xóa ngày"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => {
                            touch()
                            setDepartures((list) => list.filter((x) => x.key !== d.key))
                          }}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
              {visibleDepartures.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-1 py-4 text-center text-muted-foreground">
                    Chưa có ngày khởi hành sắp tới.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {!readOnly && (
            <MVButton type="button" variant="outline" size="sm" onClick={addDeparture}>
              <Plus className="size-4" /> Thêm ngày
            </MVButton>
          )}
          {pastCount > 0 && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
              Hiện {pastCount} ngày đã qua (vẫn lưu, không hiện trên web)
            </label>
          )}
        </div>
        <Field label="Ghi chú phòng đơn">
          <input className={INPUT} {...text('singleSupplementNote')} />
        </Field>
      </Section>

      {pricingReady && (
        <Section title="Giá trẻ em, ưu đãi nhóm và mã nội bộ" hint="Phần trăm và ưu đãi nhóm hiện trên web. Nhà cung cấp và mã nội bộ chỉ nhân viên thấy.">
          <PricingPolicyEditor
            value={pricing}
            onChange={setPricing}
            websiteId={websiteId}
            suppliers={suppliers}
            canPickSupplier={canPickSupplier}
            lockedCode={Boolean(tour?.internalCode)}
            readOnly={readOnly}
            countries={parseTags(f.countries)}
            domestic={f.market === 'DOMESTIC'}
            sharedCountries={sharedCountries}
          />
        </Section>
      )}

      <Section title="Di chuyển và khách sạn">
        <div className="flex flex-wrap gap-x-5 gap-y-3">
          {TRANSPORT_OPTIONS.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                disabled={readOnly}
                checked={f.transportModes.includes(o.value)}
                onChange={(e) =>
                  set('transportModes', e.target.checked ? [...f.transportModes, o.value] : f.transportModes.filter((m) => m !== o.value))
                }
              />
              {o.label}
            </label>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Hãng bay / nhà xe" hint="VD: Vietnam Airlines. Tour đường bộ không có tên nhà xe thì để trống, ghi loại xe và cửa khẩu ở ô ghi chú phương tiện">
            <input className={INPUT} {...text('carrier')} />
          </Field>
          <Field label="Khách sạn từ (sao)">
            <input type="number" min={1} max={5} className={INPUT} {...text('hotelStarsMin')} />
          </Field>
          <Field label="đến (sao)">
            <input type="number" min={1} max={5} className={INPUT} {...text('hotelStarsMax')} />
          </Field>
        </div>
        <Field label="Chặng bay / tàu / xe qua cửa khẩu" hint="Mỗi dòng: Số hiệu | Từ | Đến | Giờ đi | Giờ đến | Ghi chú. Đường bộ: Từ/Đến là cửa khẩu, vd | Hà Nội | Cửa khẩu Hữu Nghị | 06:00 | | Xe 45 chỗ">
          <textarea rows={3} className={AREA} {...text('transportLegs')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ghi chú hành lý, phương tiện" hint="VD: Xe 45 chỗ đời mới; xuất cảnh cửa khẩu Hữu Nghị (Lạng Sơn)">
            <textarea rows={2} className={AREA} {...text('transportNote')} />
          </Field>
          <Field label="Ghi chú khách sạn">
            <textarea rows={2} className={AREA} {...text('hotelNote')} />
          </Field>
        </div>
        <Field label="Quy mô đoàn" hint="VD: Đoàn khởi hành từ 16 khách">
          <input className={INPUT} {...text('groupSizeNote')} />
        </Field>
      </Section>

      {pricingReady && (
        <Section title="Thẻ thông số để so sánh tour" hint="Dùng để so sánh các tour cùng hành trình và để trợ lý AI giải thích vì sao chọn tour này. Ô nào không rõ thì để trống.">
          <SpecCardEditor value={spec} onChange={setSpec} readOnly={readOnly} mealsHint={countMeals(days)?.main} />
        </Section>
      )}

      <Section title="Lịch trình từng ngày">
        <div className="space-y-3">
          {days.map((d, i) => (
            <div key={d.key} className="rounded-lg border border-border p-3">
              <div className="grid gap-3 sm:grid-cols-[80px_1fr_180px_auto]">
                <input type="number" min={1} className={INPUT} value={d.day} disabled={readOnly} onChange={(e) => setDay(d.key, { day: Number(e.target.value) })} aria-label="Ngày" />
                <input className={INPUT} value={d.title} disabled={readOnly} placeholder="Tiêu đề ngày" onChange={(e) => setDay(d.key, { title: e.target.value })} />
                <input className={INPUT} value={d.meals ?? ''} disabled={readOnly} placeholder="Bữa ăn (Sáng, Trưa, Tối)" onChange={(e) => setDay(d.key, { meals: e.target.value })} />
                {!readOnly && (
                  <button
                    type="button"
                    aria-label={`Xóa ngày ${i + 1}`}
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      touch()
                      setDays((list) => list.filter((x) => x.key !== d.key))
                    }}
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
              <textarea rows={3} className={`${AREA} mt-2`} value={d.description} disabled={readOnly} placeholder="Nội dung ngày" onChange={(e) => setDay(d.key, { description: e.target.value })} />
              <input className={`${INPUT} mt-2`} value={d.overnight ?? ''} disabled={readOnly} placeholder="Nghỉ đêm tại" onChange={(e) => setDay(d.key, { overnight: e.target.value })} />
            </div>
          ))}
        </div>
        {!readOnly && (
          <MVButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              touch()
              setDays((list) => [...list, { key: newKey(), day: list.length + 1, title: '', description: '' }])
            }}
          >
            <Plus className="size-4" /> Thêm ngày lịch trình
          </MVButton>
        )}
      </Section>

      <Section title="Giá bao gồm, chính sách" hint="Mỗi dòng một ý.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Giá bao gồm">
            <textarea rows={6} className={AREA} {...text('includes')} />
          </Field>
          <Field label="Không bao gồm">
            <textarea rows={6} className={AREA} {...text('excludes')} />
          </Field>
          <Field label="Trẻ em">
            <textarea rows={4} className={AREA} {...text('childPolicy')} />
          </Field>
          <Field label="Lưu ý">
            <textarea rows={4} className={AREA} {...text('notes')} />
          </Field>
        </div>
        <Field label="Điều kiện hủy, đổi">
          <textarea rows={4} className={AREA} {...text('cancellationPolicy')} />
        </Field>
      </Section>

      {pricingReady && visaReady && (
        <Section title="Visa, hộ chiếu và form tải về" hint="Hiện trên trang tour cho khách xem và tải về. Tour đi bằng giấy thông hành cũng ghi ở đây.">
          <VisaFormsEditor value={visa} onChange={setVisa} readOnly={readOnly} notes={f.notes} onNotesChange={(next) => set('notes', next)} />
        </Section>
      )}

      <Section title="Ảnh" hint="Chọn 6–10 ảnh đẹp từ Thư viện ảnh: điểm tham quan, món ăn, khách sạn, hoạt động. Ảnh đầu là ảnh bìa (nên chụp ngang, rộng từ 1600px). Không dùng ảnh có logo, QR, hình mờ hay khách của đơn vị khác.">
        {readOnly ? (
          <textarea rows={5} className={AREA} {...text('gallery')} />
        ) : (
          <GalleryEditor images={galleryImages} onChange={(images) => set('gallery', formatGallery(images))} text={f.gallery} onTextChange={(value) => set('gallery', value)} />
        )}
      </Section>

      <Section title="Nội bộ, SEO và hiển thị">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ghi chú nội bộ (khách không thấy)" hint="Giá net, nhà điều hành, điểm cần xác nhận.">
            <textarea rows={3} className={AREA} {...text('internalNote')} />
          </Field>
          <Field label="Nguồn dữ liệu (khách không thấy)">
            <textarea rows={3} className={AREA} {...text('sourceRef')} />
          </Field>
          <Field label="Tiêu đề SEO" hint="Để trống: hệ thống tự viết “Tour + tên + số ngày | Minh Việt Travel” (≤ 60 ký tự).">
            <input className={INPUT} placeholder={autoSeo.title} {...text('seoTitle')} />
          </Field>
          <Field label="Mô tả SEO" hint="Để trống: tự viết từ số ngày, nơi khởi hành, Tóm tắt và Điểm nổi bật, không có giá.">
            <textarea rows={2} className={AREA} placeholder={autoSeo.description} {...text('seoDescription')} />
          </Field>
        </div>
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
            <select className={INPUT} value={f.status} onChange={(e) => set('status', e.target.value as GroupTourStatus)} disabled={readOnly}>
              <option value="DRAFT">Nháp (chưa hiện)</option>
              <option value="PUBLISHED" disabled={!canPublish}>
                Đang hiển thị{canPublish ? '' : ' (cần quyền duyệt)'}
              </option>
              <option value="ARCHIVED">Ẩn</option>
            </select>
          </Field>
          <Field label="Thứ tự" hint="Số nhỏ lên trước.">
            <input type="number" className={INPUT} {...text('position')} />
          </Field>
          <label className="flex items-center gap-2 pt-7 text-sm">
            <input type="checkbox" checked={f.isFeatured} onChange={(e) => set('isFeatured', e.target.checked)} disabled={readOnly} />
            Nổi bật (lên đầu, hiện trên trang chủ)
          </label>
        </div>
      </Section>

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
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-border bg-background/95 py-3 backdrop-blur">
          <MVButton type="submit" loading={pending}>
            {tour ? 'Lưu thay đổi' : 'Tạo tour'}
          </MVButton>
          {tour && (
            <MVButton type="button" variant="ghost" onClick={remove} disabled={pending}>
              {confirmDelete ? 'Bấm lần nữa để chuyển vào Thùng rác' : 'Xóa tour'}
            </MVButton>
          )}
        </div>
      )}
    </form>
  )
}
