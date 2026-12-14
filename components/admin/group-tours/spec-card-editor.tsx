'use client'

import { TIP_CURRENCIES, type TipCurrency, type TipMode, type TourSpec } from '@/modules/group-tours/schemas/group-tour.schema'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary disabled:opacity-70'
const AREA = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary disabled:opacity-70'

/** Form state for "nhóm cùng hành trình" + the spec card (migration 0052). */
export type SpecCardForm = {
  compareGroup: string
  hotels: string
  mainMeals: string
  specialtyMeals: string
  shoppingStops: string
  shoppingNote: string
  freeSessions: string
  directFlight: '' | 'yes' | 'no'
  tipNote: string
  tipMode: '' | TipMode
  /** Mức tip mỗi khách mỗi ngày (theo tipCurrency). */
  tipGuide: string
  tipDriver: string
  tipTotal: string
  tipCurrency: TipCurrency
  /** One stop per line: "Cửa hàng lụa | 2" (ngày ghé, có thể bỏ trống). */
  shoppingPlaces: string
}

const str = (v: number | undefined) => (v === undefined ? '' : String(v))
const int = (v: string) => {
  const n = Number.parseInt(v.replace(/\D/g, ''), 10)
  return Number.isFinite(n) ? n : undefined
}
const lines = (v: string) =>
  v
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

const AREA_LABEL = { CENTER: 'trung tâm', SUBURB: 'ngoại ô' } as const

/** One hotel per line: "Holiday Inn Thâm Quyến | 4 | trung tâm". */
export function formatHotels(hotels: TourSpec['hotels']): string {
  return (hotels ?? []).map((h) => [h.name, h.stars ? String(h.stars) : '', h.area ? AREA_LABEL[h.area] : ''].join(' | ').replace(/( \| )+$/, '')).join('\n')
}

export function parseHotels(text: string): NonNullable<TourSpec['hotels']> {
  return lines(text)
    .slice(0, 15)
    .map((line) => {
      const [name, stars, area] = line.split('|').map((p) => p.trim())
      const s = int(stars ?? '')
      const a = (area ?? '').toLowerCase()
      return {
        name,
        ...(s && s >= 1 && s <= 5 ? { stars: s } : {}),
        ...(a.startsWith('trung') ? { area: 'CENTER' as const } : a.startsWith('ngo') ? { area: 'SUBURB' as const } : {}),
      }
    })
    .filter((h) => h.name)
}

export function toSpecCardForm(tour?: { compareGroup?: string; spec?: TourSpec }): SpecCardForm {
  const s = tour?.spec ?? {}
  return {
    compareGroup: tour?.compareGroup ?? '',
    hotels: formatHotels(s.hotels),
    mainMeals: str(s.mainMeals),
    specialtyMeals: (s.specialtyMeals ?? []).join('\n'),
    shoppingStops: str(s.shoppingStops),
    shoppingNote: s.shoppingNote ?? '',
    freeSessions: str(s.freeSessions),
    directFlight: s.directFlight === undefined ? '' : s.directFlight ? 'yes' : 'no',
    tipNote: s.tipNote ?? '',
    tipMode: s.tipMode ?? (s.tipIncluded === true ? 'INCLUDED' : s.tipIncluded === false ? 'REQUIRED' : ''),
    tipGuide: str(s.tipGuidePerDay),
    tipDriver: str(s.tipDriverPerDay),
    tipTotal: str(s.tipTotalPerDay),
    tipCurrency: s.tipCurrency ?? 'VND',
    shoppingPlaces: formatShoppingPlaces(s.shoppingPlaces),
  }
}

export function formatShoppingPlaces(places: TourSpec['shoppingPlaces']): string {
  return (places ?? []).map((p) => (p.day ? `${p.name} | ${p.day}` : p.name)).join('\n')
}

export function parseShoppingPlaces(text: string): NonNullable<TourSpec['shoppingPlaces']> {
  return lines(text)
    .slice(0, 20)
    .map((line) => {
      const [name, day] = line.split('|').map((p) => p.trim())
      const d = int(day ?? '')
      return { name, ...(d && d >= 1 && d <= 60 ? { day: d } : {}) }
    })
    .filter((p) => p.name)
}

/** Payload fields; nothing before migration 0052 (pricingReady false). Empty values are left out. */
export function specCardPayload(form: SpecCardForm, pricingReady: boolean): { compareGroup?: string; spec?: TourSpec } {
  if (!pricingReady) return {}
  const spec: TourSpec = {}
  const hotels = parseHotels(form.hotels)
  if (hotels.length) spec.hotels = hotels
  const mainMeals = int(form.mainMeals)
  if (mainMeals !== undefined) spec.mainMeals = mainMeals
  const specialty = lines(form.specialtyMeals).slice(0, 15)
  if (specialty.length) spec.specialtyMeals = specialty
  const shopping = int(form.shoppingStops)
  if (shopping !== undefined) spec.shoppingStops = shopping
  if (form.shoppingNote.trim()) spec.shoppingNote = form.shoppingNote.trim()
  const free = int(form.freeSessions)
  if (free !== undefined) spec.freeSessions = free
  if (form.directFlight) spec.directFlight = form.directFlight === 'yes'
  if (form.tipNote.trim()) spec.tipNote = form.tipNote.trim()
  if (form.tipMode) spec.tipMode = form.tipMode
  const tipAmount = (v: string) => {
    const n = form.tipCurrency === 'VND' ? int(v) : Number.parseFloat(v.replace(',', '.').replace(/[^\d.]/g, ''))
    return n !== undefined && Number.isFinite(n) && n > 0 && n <= 10_000_000 ? n : undefined
  }
  const guide = tipAmount(form.tipGuide)
  const driver = tipAmount(form.tipDriver)
  const total = tipAmount(form.tipTotal)
  if (guide !== undefined) spec.tipGuidePerDay = guide
  if (driver !== undefined) spec.tipDriverPerDay = driver
  if (total !== undefined) spec.tipTotalPerDay = total
  if ((guide ?? driver ?? total) !== undefined && form.tipCurrency !== 'VND') spec.tipCurrency = form.tipCurrency
  const places = parseShoppingPlaces(form.shoppingPlaces)
  if (places.length) spec.shoppingPlaces = places
  const group = form.compareGroup.trim().toLowerCase()
  return { compareGroup: group || undefined, spec }
}

export function SpecCardEditor({ value, onChange, readOnly }: { value: SpecCardForm; onChange: (next: SpecCardForm) => void; readOnly: boolean }) {
  const set = (patch: Partial<SpecCardForm>) => onChange({ ...value, ...patch })
  return (
    <div className="space-y-4">
      <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
        Nhóm cùng hành trình: {value.compareGroup ? <code>{value.compareGroup}</code> : 'chưa có'}. Gom nhóm, bỏ qua gợi ý và nhãn &quot;Minh Việt khuyên chọn&quot; ở ô
        &quot;Nhóm cùng hành trình&quot; bên dưới form (sau khi lưu tour).
      </p>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Khách sạn (mỗi dòng: tên | số sao | trung tâm hoặc ngoại ô)</span>
        <textarea className={AREA} rows={3} placeholder="Holiday Inn Thâm Quyến | 4 | trung tâm" value={value.hotels} disabled={readOnly} onChange={(e) => set({ hotels: e.target.value })} />
      </label>
      <div className="grid gap-4 sm:grid-cols-4">
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Số bữa chính</span>
          <input className={INPUT} inputMode="numeric" value={value.mainMeals} disabled={readOnly} onChange={(e) => set({ mainMeals: e.target.value })} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Điểm mua sắm bắt buộc</span>
          <input className={INPUT} inputMode="numeric" placeholder="0 = không ghé" value={value.shoppingStops} disabled={readOnly} onChange={(e) => set({ shoppingStops: e.target.value })} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Số buổi tự do</span>
          <input className={INPUT} inputMode="numeric" value={value.freeSessions} disabled={readOnly} onChange={(e) => set({ freeSessions: e.target.value })} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Bay thẳng</span>
          <select className={INPUT} value={value.directFlight} disabled={readOnly} onChange={(e) => set({ directFlight: e.target.value as SpecCardForm['directFlight'] })}>
            <option value="">Không rõ / không bay</option>
            <option value="yes">Bay thẳng</option>
            <option value="no">Có nối chuyến</option>
          </select>
        </label>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Bữa đặc sản (mỗi dòng một món)</span>
        <textarea className={AREA} rows={2} value={value.specialtyMeals} disabled={readOnly} onChange={(e) => set({ specialtyMeals: e.target.value })} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Ghi chú mua sắm</span>
          <input className={INPUT} value={value.shoppingNote} disabled={readOnly} onChange={(e) => set({ shoppingNote: e.target.value })} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Ghi chú tip (chép từ chương trình)</span>
          <input className={INPUT} placeholder="VD Tip HDV và lái xe 5 USD/khách/ngày, trả tại điểm đến" value={value.tipNote} disabled={readOnly} onChange={(e) => set({ tipNote: e.target.value })} />
        </label>
      </div>
      <div>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Điểm mua sắm bắt buộc (mỗi dòng: tên | ngày ghé), hiện công khai trên web</span>
          <textarea className={AREA} rows={3} placeholder={'Cửa hàng lụa tơ tằm | 2\nCửa hàng đặc sản | 4'} value={value.shoppingPlaces} disabled={readOnly} onChange={(e) => set({ shoppingPlaces: e.target.value })} />
        </label>
      </div>
      <div className="space-y-2 rounded-xl border border-border p-3">
        <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr_1fr_0.8fr]">
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Tiền tip</span>
            <select className={INPUT} value={value.tipMode} disabled={readOnly} onChange={(e) => set({ tipMode: e.target.value as SpecCardForm['tipMode'] })}>
              <option value="">Không rõ</option>
              <option value="INCLUDED">Đã gồm trong giá tour</option>
              <option value="REQUIRED">Theo chương trình (khách trả)</option>
              <option value="SUGGESTED">Mức gợi ý (khách tùy ý)</option>
              <option value="VOLUNTARY">Tự nguyện, không bắt buộc</option>
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">HDV / khách / ngày</span>
            <input className={INPUT} inputMode="decimal" value={value.tipGuide} disabled={readOnly} onChange={(e) => set({ tipGuide: e.target.value })} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Lái xe / khách / ngày</span>
            <input className={INPUT} inputMode="decimal" value={value.tipDriver} disabled={readOnly} onChange={(e) => set({ tipDriver: e.target.value })} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Gộp HDV + lái xe</span>
            <input className={INPUT} inputMode="decimal" value={value.tipTotal} disabled={readOnly} onChange={(e) => set({ tipTotal: e.target.value })} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Đơn vị</span>
            <select className={INPUT} value={value.tipCurrency} disabled={readOnly} onChange={(e) => set({ tipCurrency: e.target.value as TipCurrency })}>
              {TIP_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'VND' ? 'đồng' : c}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-xs text-muted-foreground">
          Tour trong nước để trống thì web tự ghi &ldquo;Tip tự nguyện, không bắt buộc&rdquo;. Chương trình ghi chung một mức cho HDV và lái xe thì điền ô &ldquo;Gộp&rdquo;.
        </p>
      </div>
      <p className="text-xs text-muted-foreground">Điểm tham quan có vé vào cửa hay chỉ đứng ngoài: AI Import tự ghi theo từng ngày trong lịch trình.</p>
    </div>
  )
}
