import { z } from 'zod'

/**
 * Thẻ thông số khách sạn (thiết kế 15/12/2026, migration 0054: cột
 * `showroom_items.spec` jsonb + property_type / star_rating / star_basis).
 *
 * Only facts a guest may see: never a price, never a supplier. Text fields
 * are checked by `findMoneyText` before saving, because three of the TA
 * contracts forbid publishing rates (any amount on the web = leak).
 * Everything is optional: a block with no data is hidden on the web.
 */

const text = z.string().trim().min(1).max(600)
const shortText = z.string().trim().min(1).max(160)
const count = z.number().int().min(0).max(100000)

export const PROPERTY_TYPES = ['HOTEL', 'RESORT', 'BUNGALOW', 'HOMESTAY', 'VILLA', 'APARTMENT'] as const
export type PropertyType = (typeof PROPERTY_TYPES)[number]
export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  HOTEL: 'Khách sạn',
  RESORT: 'Resort',
  BUNGALOW: 'Bungalow',
  HOMESTAY: 'Homestay',
  VILLA: 'Biệt thự',
  APARTMENT: 'Căn hộ',
}

export const STAR_BASES = ['OFFICIAL', 'SUPPLIER', 'UNVERIFIED'] as const
export type StarBasis = (typeof STAR_BASES)[number]
export const STAR_BASIS_LABELS: Record<StarBasis, string> = {
  OFFICIAL: 'Đã công nhận hạng sao',
  SUPPLIER: 'Theo tài liệu khách sạn',
  UNVERIFIED: 'Chưa xác minh (web không hiện sao)',
}

export const BEACH_ACCESS = ['PRIVATE', 'BEACHFRONT', 'ACROSS_ROAD', 'WALK', 'FAR', 'NONE'] as const
export type BeachAccess = (typeof BEACH_ACCESS)[number]
export const BEACH_ACCESS_LABELS: Record<BeachAccess, string> = {
  PRIVATE: 'Có bãi biển riêng',
  BEACHFRONT: 'Sát biển',
  ACROSS_ROAD: 'Qua đường là biển',
  WALK: 'Đi bộ ra biển khoảng 10 phút',
  FAR: 'Xa biển',
  NONE: 'Không áp dụng',
}

export const ROOM_VIEWS = ['SEA', 'BAY', 'GARDEN', 'MOUNTAIN', 'VALLEY', 'POOL', 'CITY', 'LAKE', 'NO_WINDOW'] as const
export type RoomView = (typeof ROOM_VIEWS)[number]
export const ROOM_VIEW_LABELS: Record<RoomView, string> = {
  SEA: 'Hướng biển',
  BAY: 'Hướng vịnh',
  GARDEN: 'Hướng vườn',
  MOUNTAIN: 'Hướng núi',
  VALLEY: 'Hướng thung lũng',
  POOL: 'Hướng hồ bơi',
  CITY: 'Hướng thành phố',
  LAKE: 'Hướng hồ',
  NO_WINDOW: 'Không cửa sổ',
}

export const BREAKFAST_KINDS = ['BUFFET', 'SET', 'NONE'] as const
export type BreakfastKind = (typeof BREAKFAST_KINDS)[number]
export const BREAKFAST_LABELS: Record<BreakfastKind, string> = { BUFFET: 'Buffet', SET: 'Set menu', NONE: 'Không phục vụ' }

export const POOL_KINDS = ['OUTDOOR', 'INDOOR', 'INFINITY', 'HEATED', 'KIDS'] as const
export type PoolKind = (typeof POOL_KINDS)[number]
export const POOL_KIND_LABELS: Record<PoolKind, string> = {
  OUTDOOR: 'Ngoài trời',
  INDOOR: 'Trong nhà',
  INFINITY: 'Vô cực',
  HEATED: 'Nước ấm',
  KIDS: 'Trẻ em',
}

/** Standard amenities: chosen from this list so the /hotels filter works. Odd ones stay free text (`amenities`). */
export const STANDARD_AMENITIES = [
  'WIFI',
  'PARKING',
  'AIRPORT_TRANSFER',
  'ELEVATOR',
  'FAMILY_ROOM',
  'KIDS_CLUB',
  'SPA',
  'GYM',
  'GOLF',
  'WATER_SPORTS',
  'WHEELCHAIR',
  'PETS',
] as const
export type StandardAmenity = (typeof STANDARD_AMENITIES)[number]
export const AMENITY_LABELS: Record<StandardAmenity, string> = {
  WIFI: 'Wi-Fi miễn phí',
  PARKING: 'Chỗ đỗ xe',
  AIRPORT_TRANSFER: 'Đưa đón sân bay',
  ELEVATOR: 'Thang máy',
  FAMILY_ROOM: 'Phòng gia đình',
  KIDS_CLUB: 'Câu lạc bộ trẻ em',
  SPA: 'Spa',
  GYM: 'Phòng gym',
  GOLF: 'Sân golf',
  WATER_SPORTS: 'Thể thao nước',
  WHEELCHAIR: 'Lối đi xe lăn',
  PETS: 'Cho mang thú cưng',
}

export const SUITABLE_FOR = ['FAMILY', 'COUPLE', 'MICE', 'SENIOR', 'FRIENDS', 'BUSINESS'] as const
export type SuitableFor = (typeof SUITABLE_FOR)[number]
export const SUITABLE_FOR_LABELS: Record<SuitableFor, string> = {
  FAMILY: 'Gia đình có trẻ nhỏ',
  COUPLE: 'Cặp đôi, trăng mật',
  MICE: 'Đoàn doanh nghiệp, MICE',
  SENIOR: 'Người cao tuổi',
  FRIENDS: 'Nhóm bạn',
  BUSINESS: 'Công tác',
}

export const CHILD_AGE_BASES = ['BIRTH_DATE', 'BIRTH_YEAR'] as const
export type ChildAgeBasis = (typeof CHILD_AGE_BASES)[number]
export const CHILD_AGE_BASIS_LABELS: Record<ChildAgeBasis, string> = {
  BIRTH_DATE: 'Tuổi tính theo ngày sinh',
  BIRTH_YEAR: 'Tuổi tính theo năm sinh',
}

const yesNo = z.boolean().optional()

export const hotelRoomSchema = z.object({
  name: shortText,
  sizeMin: z.number().min(1).max(5000).optional(),
  sizeMax: z.number().min(1).max(5000).optional(),
  beds: shortText.optional(),
  /** Several occupancy options ("2 người lớn + 2 trẻ em", "3 người lớn"): TA files list them like 2A2C / 3A1C. */
  occupancy: z.array(shortText).max(6).default([]),
  /** Oldest age that still counts as a child in this room (the hotels differ: 6, 12, 13). */
  maxChildAge: z.number().int().min(0).max(17).optional(),
  extraBed: yesNo,
  view: z.enum(ROOM_VIEWS).optional(),
  balcony: yesNo,
  bathtub: yesNo,
  connecting: yesNo,
  sharedBathroom: yesNo,
  count: count.optional(),
  suitableFor: shortText.optional(),
  note: text.optional(),
})
export type HotelRoom = z.infer<typeof hotelRoomSchema>

export const hotelSpecSchema = z.object({
  brand: shortText.optional(),
  totalRooms: count.optional(),
  /** Free text: "5 tầng", "40 căn villa". */
  buildingNote: shortText.optional(),
  openedYear: z.number().int().min(1900).max(2100).optional(),
  renovatedYear: z.number().int().min(1900).max(2100).optional(),
  highlights: z.array(z.object({ title: shortText, text: text.optional() })).max(6).default([]),
  beachAccess: z.enum(BEACH_ACCESS).optional(),
  distances: z.array(z.object({ place: shortText, distance: shortText })).max(12).default([]),
  rooms: z.array(hotelRoomSchema).max(30).default([]),
  /** "Phòng đã gồm": ăn sáng, nước, Wi-Fi, bể bơi... (no money). */
  roomIncludes: z.array(shortText).max(15).default([]),
  breakfast: z.enum(BREAKFAST_KINDS).optional(),
  outlets: z.array(z.object({ name: shortText, cuisine: shortText.optional() })).max(12).default([]),
  /** BBQ, gala dinner, tiệc cưới... */
  eventsCatering: z.array(shortText).max(10).default([]),
  pools: z.array(z.object({ kind: z.enum(POOL_KINDS), sizeM2: z.number().min(1).max(100000).optional(), note: shortText.optional() })).max(8).default([]),
  amenityKeys: z.array(z.enum(STANDARD_AMENITIES)).max(STANDARD_AMENITIES.length).default([]),
  policies: z
    .object({
      checkIn: z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ dạng 14:00').optional(),
      checkOut: z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ dạng 12:00').optional(),
      earlyLate: text.optional(),
      childAgeBasis: z.enum(CHILD_AGE_BASES).optional(),
      childBands: z
        .array(z.object({ fromAge: z.number().int().min(0).max(17), toAge: z.number().int().min(0).max(17).optional(), rule: text }))
        .max(6)
        .default([]),
      extraBed: text.optional(),
      cancellation: text.optional(),
      documents: text.optional(),
      pets: text.optional(),
      smoking: text.optional(),
      holidayNote: text.optional(),
    })
    .default({ childBands: [] }),
  meetingRooms: z
    .array(
      z.object({
        name: shortText,
        areaM2: z.number().min(1).max(100000).optional(),
        theater: count.optional(),
        classroom: count.optional(),
        banquet: count.optional(),
        ushape: count.optional(),
        outdoor: yesNo,
      }),
    )
    .max(20)
    .default([]),
  teamBuilding: text.optional(),
  suitableFor: z.array(z.enum(SUITABLE_FOR)).max(SUITABLE_FOR.length).default([]),
  /** Homestay only. */
  hostOnSite: yesNo,
  experiences: text.optional(),
})
export type HotelSpec = z.infer<typeof hotelSpecSchema>

export const emptyHotelSpec = (): HotelSpec => hotelSpecSchema.parse({})

/** A row's spec, or an empty one: a bad spec never hides the whole hotel. */
export function parseHotelSpec(raw: unknown): HotelSpec {
  const parsed = hotelSpecSchema.safeParse(raw ?? {})
  if (parsed.success) return parsed.data
  console.error('[showroom] ignored an invalid hotel spec', parsed.error.issues.slice(0, 3))
  return emptyHotelSpec()
}

// ---------------------------------------------------------------------------
// Money check: any amount of money in public text = leak (design §8).

export const MONEY = [
  /\d[\d.,\s]*\s?(?:đ|₫|vnđ|vnd|usd|\$|€|eur)(?![a-zà-ỹ])/i,
  // "đồng" lower-case only: "132 Đồng Khởi" is a street, not money.
  /\d[\d.,\s]*\s?(?:đồng|ĐỒNG)(?![a-zà-ỹA-ZÀ-Ỹ])/,
  /(?:\$|₫|€)\s?\d/,
  /\d[\d.,]*\s?(?:k|tr|triệu|nghìn|ngàn)(?:\s?(?:đồng|vnđ|vnd|\/))/i,
  /\d+(?:[.,]\d+)?\s?(?:triệu|nghìn|ngàn)(?![a-zà-ỹ])/i,
]

/** Every text inside the spec, with a readable path for the error message. */
function collectText(value: unknown, path: string, out: { path: string; text: string }[]) {
  if (typeof value === 'string') out.push({ path, text: value })
  else if (Array.isArray(value)) value.forEach((entry, index) => collectText(entry, `${path}[${index + 1}]`, out))
  else if (value && typeof value === 'object') for (const [key, entry] of Object.entries(value)) collectText(entry, path ? `${path}.${key}` : key, out)
}

/** First text that looks like an amount of money, or null. */
export function findMoneyText(spec: unknown): { path: string; text: string } | null {
  const texts: { path: string; text: string }[] = []
  collectText(spec, '', texts)
  return texts.find((entry) => MONEY.some((pattern) => pattern.test(entry.text))) ?? null
}

// ---------------------------------------------------------------------------
// Derived display data.

export interface HotelHeadline {
  propertyType?: PropertyType | null
  starRating?: number | null
  starBasis?: StarBasis | null
}

/** Stars show only with a source (owner 15/12: the TA file states it → show). */
export function visibleStars(item: HotelHeadline): number | null {
  if (!item.starRating || item.starRating < 1 || item.starRating > 5) return null
  return item.starBasis === 'OFFICIAL' || item.starBasis === 'SUPPLIER' ? item.starRating : null
}

/** "Resort · 5 sao", "Homestay", or null when nothing is set. */
export function propertyLabel(item: HotelHeadline): string | null {
  const type = item.propertyType ? PROPERTY_TYPE_LABELS[item.propertyType] : null
  const stars = visibleStars(item)
  if (type && stars) return `${type} ${stars} sao`
  if (type) return type
  return stars ? `${stars} sao` : null
}

const size = (room: HotelRoom) =>
  room.sizeMin && room.sizeMax && room.sizeMax !== room.sizeMin ? `${room.sizeMin}–${room.sizeMax} m²` : room.sizeMin || room.sizeMax ? `${room.sizeMin ?? room.sizeMax} m²` : null

export const roomSizeLabel = size

export interface SpecTile {
  key: string
  label: string
  value: string
}

const NEAREST_AIRPORT = /sân bay|airport/i

/**
 * The 8 quick tiles (design §4), in order, built from the data; a tile with
 * nothing to say is left out. Homestays swap tiles 7–8 for host/experiences.
 */
export function specTiles(item: HotelHeadline, spec: HotelSpec, labels: Record<string, string>): SpecTile[] {
  const tiles: SpecTile[] = []
  const add = (key: string, value: string | null | undefined) => {
    if (value) tiles.push({ key, label: labels[key] ?? key, value })
  }
  add('type', propertyLabel(item))
  add('rooms', spec.totalRooms ? `${spec.totalRooms} phòng` : null)
  const { checkIn, checkOut } = spec.policies
  add('checkInOut', checkIn && checkOut ? `${checkIn} / ${checkOut}` : checkIn ? `Nhận từ ${checkIn}` : checkOut ? `Trả trước ${checkOut}` : null)
  add('beach', spec.beachAccess && spec.beachAccess !== 'NONE' ? BEACH_ACCESS_LABELS[spec.beachAccess] : null)
  add('pool', spec.pools.length ? [...new Set(spec.pools.map((pool) => POOL_KIND_LABELS[pool.kind]))].join(' + ') : null)
  add('breakfast', spec.breakfast ? BREAKFAST_LABELS[spec.breakfast] : null)
  if (item.propertyType === 'HOMESTAY') {
    add('host', spec.hostOnSite ? 'Chủ nhà ở cùng' : null)
    add('experiences', spec.experiences ? spec.experiences.split(/[.;\n]/)[0]?.trim() : null)
  } else {
    const airport = spec.distances.find((entry) => NEAREST_AIRPORT.test(entry.place))
    add('airport', airport ? `${airport.place}: ${airport.distance}` : null)
    const biggest = spec.meetingRooms
      .map((room) => Math.max(room.theater ?? 0, room.banquet ?? 0, room.classroom ?? 0, room.ushape ?? 0))
      .reduce((a, b) => Math.max(a, b), 0)
    add('meeting', biggest > 0 ? `Đến ${biggest.toLocaleString('vi-VN')} khách` : null)
  }
  return tiles
}

/** Largest meeting-room capacity (any layout). */
export function maxMeetingCapacity(spec: HotelSpec) {
  return spec.meetingRooms.map((room) => Math.max(room.theater ?? 0, room.banquet ?? 0, room.classroom ?? 0, room.ushape ?? 0)).reduce((a, b) => Math.max(a, b), 0)
}

/**
 * "Phù hợp cho" suggested from the data (design §3.8). Staff confirm by
 * ticking the boxes in Admin; the web shows only what was confirmed.
 */
export function suggestSuitableFor(item: HotelHeadline, spec: HotelSpec): SuitableFor[] {
  const out = new Set<SuitableFor>()
  if (spec.amenityKeys.includes('KIDS_CLUB') || spec.amenityKeys.includes('FAMILY_ROOM') || spec.pools.some((pool) => pool.kind === 'KIDS')) out.add('FAMILY')
  if (maxMeetingCapacity(spec) >= 100) out.add('MICE')
  if (spec.amenityKeys.includes('ELEVATOR') && (spec.beachAccess === 'PRIVATE' || spec.beachAccess === 'BEACHFRONT')) out.add('SENIOR')
  if (item.propertyType === 'HOMESTAY' || item.propertyType === 'BUNGALOW') out.add('FRIENDS')
  if (item.propertyType === 'RESORT' && spec.rooms.some((room) => room.bathtub || room.view === 'SEA' || room.view === 'BAY')) out.add('COUPLE')
  if (item.propertyType === 'HOTEL' && maxMeetingCapacity(spec) > 0) out.add('BUSINESS')
  return SUITABLE_FOR.filter((key) => out.has(key))
}

// ---------------------------------------------------------------------------
// /hotels filters.

export type HotelFacet = 'beach' | 'pool' | 'meeting200' | 'kidsClub' | 'airportTransfer'
export const HOTEL_FACETS: HotelFacet[] = ['beach', 'pool', 'meeting200', 'kidsClub', 'airportTransfer']

export function hotelFacets(spec: HotelSpec): HotelFacet[] {
  const out: HotelFacet[] = []
  if (spec.beachAccess === 'PRIVATE' || spec.beachAccess === 'BEACHFRONT') out.push('beach')
  if (spec.pools.length > 0) out.push('pool')
  if (maxMeetingCapacity(spec) >= 200) out.push('meeting200')
  if (spec.amenityKeys.includes('KIDS_CLUB')) out.push('kidsClub')
  if (spec.amenityKeys.includes('AIRPORT_TRANSFER')) out.push('airportTransfer')
  return out
}

/** Short line under a card title: "384 phòng · Có bãi biển riêng". */
export function cardFactsLine(spec: HotelSpec): string | null {
  const parts = [
    spec.totalRooms ? `${spec.totalRooms} phòng` : null,
    spec.beachAccess && spec.beachAccess !== 'NONE' && spec.beachAccess !== 'FAR' ? BEACH_ACCESS_LABELS[spec.beachAccess] : null,
    spec.hostOnSite ? 'Chủ nhà ở cùng' : null,
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : null
}

export interface FilterOption {
  value: string
  label: string
  count: number
}

type FilterItem = HotelHeadline & { spec: HotelSpec }

/** Filter value of hotels whose star rating is not shown (none set, or no OFFICIAL/SUPPLIER source). */
export const UNVERIFIED_STARS = 'unverified'

/** Data attributes a card carries for the /hotels filter panel. */
export function hotelFilterData(item: FilterItem) {
  return {
    'data-hotel-card': '',
    'data-type': item.propertyType ?? '',
    // No star shown on the web (no rating or no source) → "Chưa xác minh hạng sao" in the filter.
    'data-stars': String(visibleStars(item) ?? UNVERIFIED_STARS),
    'data-suit': item.spec.suitableFor.join(' '),
    'data-facets': hotelFacets(item.spec).join(' '),
  }
}

/**
 * Options of each filter group, with counts, from the listed hotels. An
 * option no hotel has is left out ("mục nào chưa có khách sạn thì tự ẩn").
 */
export function hotelFilterGroups(items: FilterItem[], facetLabels: Record<HotelFacet, string>, unverifiedStarsLabel = 'Chưa xác minh hạng sao') {
  const count = <T extends string>(values: T[], labels: Record<T, string>, order: readonly T[]): FilterOption[] =>
    order.flatMap((value) => {
      const n = values.filter((v) => v === value).length
      return n > 0 ? [{ value, label: labels[value], count: n }] : []
    })
  const types = count(items.flatMap((i) => (i.propertyType ? [i.propertyType] : [])), PROPERTY_TYPE_LABELS, PROPERTY_TYPES)
  const starValues = items.flatMap((i) => {
    const s = visibleStars(i)
    return s ? [String(s) as '5' | '4' | '3' | '2' | '1'] : []
  })
  const stars = count(starValues, { '5': '5 sao', '4': '4 sao', '3': '3 sao', '2': '2 sao', '1': '1 sao' }, ['5', '4', '3', '2', '1'] as const)
  // Audit 20/12: the star counts must add up to the total, so hotels without a shown rating get their own option.
  const unverified = items.length - starValues.length
  if (stars.length > 0 && unverified > 0) stars.push({ value: UNVERIFIED_STARS, label: unverifiedStarsLabel, count: unverified })
  const suitable = count(items.flatMap((i) => i.spec.suitableFor), SUITABLE_FOR_LABELS, SUITABLE_FOR)
  const facets = count(items.flatMap((i) => hotelFacets(i.spec)), facetLabels, HOTEL_FACETS)
  return { types, stars, suitable, facets }
}
