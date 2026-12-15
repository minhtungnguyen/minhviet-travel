import {
  AMENITY_LABELS,
  BEACH_ACCESS_LABELS,
  BREAKFAST_LABELS,
  CHILD_AGE_BASIS_LABELS,
  POOL_KIND_LABELS,
  PROPERTY_TYPE_LABELS,
  STAR_BASIS_LABELS,
  SUITABLE_FOR_LABELS,
  type HotelSpec,
  type PropertyType,
  type StarBasis,
} from '@/lib/showroom/hotel-spec'

/**
 * The hotel fields AI Import may write, one entry per box the reviewer sees
 * (owner Q2, 15/12/2026: on an existing hotel only EMPTY boxes are filled
 * by default; a box that already holds something different is shown side by
 * side and written only when the reviewer ticks it). Pure, unit-tested.
 * Like a form a colleague pre-fills in pencil: blank boxes are inked in,
 * boxes you already wrote are only changed if you say so.
 */

export type HotelLike = {
  propertyType?: PropertyType
  starRating?: number
  starBasis?: StarBasis
  tagline?: string
  summary: string
  description?: string
  location: { address?: string; departure?: string; mapUrl?: string }
  amenities: string[]
  sources: { label: string; url: string }[]
  spec: HotelSpec
}

/** The writable boxes of a saved hotel (lib/ai-import/hotels: compare, fill, check after import). */
export function hotelLikeOf(item: HotelLike): HotelLike {
  return {
    propertyType: item.propertyType,
    starRating: item.starRating,
    starBasis: item.starBasis,
    tagline: item.tagline,
    summary: item.summary,
    description: item.description,
    location: item.location,
    amenities: item.amenities,
    sources: item.sources,
    spec: item.spec,
  }
}

export type FieldGroup = 'general' | 'rooms' | 'dining' | 'policies' | 'meetings' | 'texts'

export type HotelField = {
  key: string
  label: string
  group: FieldGroup
  /** Written by the AI, not read from the file (owner Q4): "AI viết, cần duyệt". */
  aiWritten?: boolean
  get: (item: HotelLike) => unknown
  set: (item: HotelLike, value: unknown) => void
}

export const FIELD_GROUP_LABELS: Record<FieldGroup, string> = {
  general: 'Thông tin chung',
  rooms: 'Hạng phòng',
  dining: 'Ăn uống, hồ bơi, tiện ích',
  policies: 'Chính sách lưu trú',
  meetings: 'Hội nghị, sự kiện',
  texts: 'Lời giới thiệu (AI viết, cần duyệt)',
}

const spec = <K extends keyof HotelSpec>(key: K, label: string, group: FieldGroup, aiWritten = false): HotelField => ({
  key: `spec.${String(key)}`,
  label,
  group,
  aiWritten,
  get: (item) => item.spec[key],
  set: (item, value) => {
    item.spec = { ...item.spec, [key]: value }
  },
})

const policy = <K extends keyof HotelSpec['policies']>(key: K, label: string): HotelField => ({
  key: `policies.${String(key)}`,
  label,
  group: 'policies',
  get: (item) => item.spec.policies[key],
  set: (item, value) => {
    item.spec = { ...item.spec, policies: { ...item.spec.policies, [key]: value } }
  },
})

const OFFICIAL = 'Website chính thức'

export const HOTEL_FIELDS: HotelField[] = [
  { key: 'propertyType', label: 'Loại hình', group: 'general', get: (i) => i.propertyType, set: (i, v) => void (i.propertyType = v as PropertyType | undefined) },
  {
    key: 'stars',
    label: 'Hạng sao',
    group: 'general',
    get: (i) => (i.starRating ? { starRating: i.starRating, starBasis: i.starBasis ?? 'UNVERIFIED' } : undefined),
    set: (i, v) => {
      const value = v as { starRating?: number; starBasis?: StarBasis } | undefined
      i.starRating = value?.starRating
      i.starBasis = value?.starRating ? (value.starBasis ?? 'UNVERIFIED') : undefined
    },
  },
  spec('brand', 'Thương hiệu', 'general'),
  spec('totalRooms', 'Tổng số phòng', 'general'),
  spec('buildingNote', 'Số tầng / số căn', 'general'),
  spec('openedYear', 'Năm khai trương', 'general'),
  spec('renovatedYear', 'Năm cải tạo', 'general'),
  { key: 'address', label: 'Địa chỉ', group: 'general', get: (i) => i.location.address, set: (i, v) => void (i.location = { ...i.location, address: v as string | undefined }) },
  { key: 'transferNote', label: 'Cách đến (sân bay, cano...)', group: 'general', get: (i) => i.location.departure, set: (i, v) => void (i.location = { ...i.location, departure: v as string | undefined }) },
  {
    key: 'officialWebsite',
    label: 'Website chính thức (nguồn)',
    group: 'general',
    get: (i) => i.sources.find((s) => s.label === OFFICIAL)?.url,
    set: (i, v) => {
      const rest = i.sources.filter((s) => s.label !== OFFICIAL)
      i.sources = typeof v === 'string' && v ? [...rest, { label: OFFICIAL, url: v }] : rest
    },
  },
  spec('beachAccess', 'Bãi biển', 'general'),
  spec('distances', 'Khoảng cách', 'general'),
  spec('suitableFor', 'Phù hợp cho', 'general'),
  spec('rooms', 'Hạng phòng', 'rooms'),
  spec('roomIncludes', 'Phòng đã gồm', 'rooms'),
  spec('breakfast', 'Bữa sáng', 'dining'),
  spec('outlets', 'Nhà hàng, quầy bar', 'dining'),
  spec('eventsCatering', 'Tiệc, sự kiện ăn uống', 'dining'),
  spec('pools', 'Hồ bơi', 'dining'),
  spec('amenityKeys', 'Tiện ích chuẩn', 'dining'),
  { key: 'amenities', label: 'Tiện ích khác', group: 'dining', get: (i) => i.amenities, set: (i, v) => void (i.amenities = (v as string[] | undefined) ?? []) },
  policy('checkIn', 'Giờ nhận phòng'),
  policy('checkOut', 'Giờ trả phòng'),
  policy('earlyLate', 'Nhận sớm / trả muộn'),
  policy('childAgeBasis', 'Cách tính tuổi trẻ'),
  policy('childBands', 'Chính sách trẻ em'),
  policy('extraBed', 'Giường phụ'),
  policy('cancellation', 'Hủy, đổi phòng'),
  policy('documents', 'Giấy tờ nhận phòng'),
  policy('pets', 'Thú cưng'),
  policy('smoking', 'Hút thuốc'),
  spec('meetingRooms', 'Phòng hội nghị', 'meetings'),
  spec('teamBuilding', 'Team building', 'meetings'),
  { key: 'tagline', label: 'Dòng giới thiệu ngắn', group: 'texts', aiWritten: true, get: (i) => i.tagline, set: (i, v) => void (i.tagline = v as string | undefined) },
  { key: 'summary', label: 'Tóm tắt', group: 'texts', aiWritten: true, get: (i) => i.summary, set: (i, v) => void (i.summary = (v as string | undefined) ?? i.summary) },
  { key: 'description', label: 'Mô tả', group: 'texts', aiWritten: true, get: (i) => i.description, set: (i, v) => void (i.description = v as string | undefined) },
  spec('highlights', 'Vì sao nên chọn', 'texts', true),
]

export const HOTEL_FIELD_KEYS = HOTEL_FIELDS.map((f) => f.key)
export const fieldByKey = (key: string) => HOTEL_FIELDS.find((f) => f.key === key)

export function isEmptyValue(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return true
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'object') return Object.values(value as Record<string, unknown>).every(isEmptyValue)
  return false
}

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

const clip = (text: string, max = 160) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

/** Short readable text of one box, for the side-by-side view and the post-import check. */
export function describeValue(key: string, value: unknown): string {
  if (isEmptyValue(value)) return '—'
  switch (key) {
    case 'propertyType':
      return PROPERTY_TYPE_LABELS[value as PropertyType] ?? String(value)
    case 'stars': {
      const v = value as { starRating: number; starBasis: StarBasis }
      return `${v.starRating} sao (${STAR_BASIS_LABELS[v.starBasis] ?? v.starBasis})`
    }
    case 'spec.beachAccess':
      return BEACH_ACCESS_LABELS[value as keyof typeof BEACH_ACCESS_LABELS] ?? String(value)
    case 'spec.breakfast':
      return BREAKFAST_LABELS[value as keyof typeof BREAKFAST_LABELS] ?? String(value)
    case 'policies.childAgeBasis':
      return CHILD_AGE_BASIS_LABELS[value as keyof typeof CHILD_AGE_BASIS_LABELS] ?? String(value)
    case 'spec.amenityKeys':
      return (value as string[]).map((k) => AMENITY_LABELS[k as keyof typeof AMENITY_LABELS] ?? k).join(', ')
    case 'spec.suitableFor':
      return (value as string[]).map((k) => SUITABLE_FOR_LABELS[k as keyof typeof SUITABLE_FOR_LABELS] ?? k).join(', ')
    case 'spec.pools':
      return (value as HotelSpec['pools']).map((p) => `${POOL_KIND_LABELS[p.kind]}${p.sizeM2 ? ` ${p.sizeM2} m²` : ''}`).join(', ')
    case 'spec.rooms':
      return clip(`${(value as HotelSpec['rooms']).length} hạng: ${(value as HotelSpec['rooms']).map((r) => r.name).join(', ')}`)
    case 'spec.distances':
      return clip((value as HotelSpec['distances']).map((d) => `${d.place} ${d.distance}`).join('; '))
    case 'spec.outlets':
      return clip((value as HotelSpec['outlets']).map((o) => o.name).join(', '))
    case 'spec.meetingRooms':
      return clip(`${(value as HotelSpec['meetingRooms']).length} phòng: ${(value as HotelSpec['meetingRooms']).map((m) => m.name).join(', ')}`)
    case 'spec.highlights':
      return clip((value as HotelSpec['highlights']).map((h) => h.title).join(' · '))
    case 'policies.childBands':
      return clip((value as HotelSpec['policies']['childBands']).map((c) => `${c.fromAge}${c.toAge !== undefined ? `–${c.toAge}` : '+'} tuổi: ${c.rule}`).join('; '))
  }
  if (Array.isArray(value)) return clip(value.map(String).join(', '))
  if (typeof value === 'object') return clip(JSON.stringify(value))
  return clip(String(value))
}

export type FieldState = 'empty' | 'same' | 'differs' | 'nothing'

export type FieldCompare = {
  key: string
  label: string
  group: FieldGroup
  aiWritten: boolean
  /** empty = the hotel has nothing there yet; differs = both have a value; nothing = the AI found nothing. */
  state: FieldState
  current: string
  proposed: string
  /** Ticked by default: only empty boxes, never AI-written text (needs a person's tick). */
  defaultOn: boolean
}

/** Side-by-side list for one draft against an existing hotel (or null = new hotel). */
export function compareFields(draft: HotelLike, existing: HotelLike | null): FieldCompare[] {
  return HOTEL_FIELDS.map((field) => {
    const proposedValue = field.get(draft)
    const currentValue = existing ? field.get(existing) : undefined
    const state: FieldState = isEmptyValue(proposedValue)
      ? 'nothing'
      : !existing || isEmptyValue(currentValue)
        ? 'empty'
        : sameValue(currentValue, proposedValue)
          ? 'same'
          : 'differs'
    const aiWritten = Boolean(field.aiWritten)
    // A new hotel is a draft nobody sees yet: everything the AI found goes in (texts labelled for review).
    const defaultOn = state === 'empty' && (!existing || !aiWritten)
    return { key: field.key, label: field.label, group: field.group, aiWritten, state, current: describeValue(field.key, currentValue), proposed: describeValue(field.key, proposedValue), defaultOn }
  })
}

/** Copies the chosen boxes from the draft into a copy of the hotel. Boxes the AI left empty are never written. */
export function applyFields<T extends HotelLike>(target: T, draft: HotelLike, keys: Iterable<string>): T {
  const out: T = { ...target, location: { ...target.location }, spec: { ...target.spec, policies: { ...target.spec.policies } }, sources: [...target.sources], amenities: [...target.amenities] }
  for (const key of new Set(keys)) {
    const field = fieldByKey(key)
    if (!field) continue
    const value = field.get(draft)
    if (isEmptyValue(value)) continue
    field.set(out, structuredClone(value))
  }
  return out
}

export type HotelVerifyMismatch = { field: string; expected: string; got: string }
export type HotelVerifyResult = { ok: boolean; checked: number; mismatches: HotelVerifyMismatch[] }

/** "Kiểm tra sau nhập": the saved hotel read back, each written box compared with what was approved. */
export function verifyHotelFields(expected: HotelLike, saved: HotelLike, keys: Iterable<string>, name?: { expected: string; got: string }): HotelVerifyResult {
  const mismatches: HotelVerifyMismatch[] = []
  let checked = 0
  if (name) {
    checked += 1
    if (name.expected !== name.got) mismatches.push({ field: 'Tên', expected: name.expected, got: name.got })
  }
  for (const key of new Set(keys)) {
    const field = fieldByKey(key)
    if (!field) continue
    const e = field.get(expected)
    if (isEmptyValue(e)) continue
    checked += 1
    const g = field.get(saved)
    if (!sameValue(e, g)) mismatches.push({ field: field.label, expected: describeValue(key, e), got: describeValue(key, g) })
  }
  return { ok: mismatches.length === 0, checked, mismatches }
}
