'use client'

import type { TourSpec } from '@/modules/group-tours/schemas/group-tour.schema'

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
  }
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
  const group = form.compareGroup.trim().toLowerCase()
  return { compareGroup: group || undefined, spec }
}

export function SpecCardEditor({ value, onChange, readOnly }: { value: SpecCardForm; onChange: (next: SpecCardForm) => void; readOnly: boolean }) {
  const set = (patch: Partial<SpecCardForm>) => onChange({ ...value, ...patch })
  return (
    <div className="space-y-4">
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Nhóm cùng hành trình</span>
        <input
          className={INPUT}
          placeholder="VD da-nang-hoi-an-4n3d (các tour cùng ô này sẽ được so sánh với nhau)"
          value={value.compareGroup}
          disabled={readOnly}
          onChange={(e) => set({ compareGroup: e.target.value })}
        />
        <span className="text-xs text-muted-foreground">Chữ thường không dấu, nối bằng gạch ngang. Để trống nếu tour không có bản tương tự.</span>
      </label>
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
          <span className="font-medium">Tip hướng dẫn viên, lái xe</span>
          <input className={INPUT} placeholder="VD 200.000đ/khách/ngày" value={value.tipNote} disabled={readOnly} onChange={(e) => set({ tipNote: e.target.value })} />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">Điểm tham quan có vé vào cửa hay chỉ đứng ngoài: AI Import tự ghi theo từng ngày trong lịch trình.</p>
    </div>
  )
}
