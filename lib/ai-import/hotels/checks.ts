import {
  BEACH_ACCESS,
  BREAKFAST_KINDS,
  CHILD_AGE_BASES,
  POOL_KINDS,
  PROPERTY_TYPES,
  ROOM_VIEWS,
  STANDARD_AMENITIES,
  SUITABLE_FOR,
  emptyHotelSpec,
  findMoneyText,
  hotelSpecSchema,
  type HotelSpec,
  type PropertyType,
} from '@/lib/showroom/hotel-spec'
import { slugify } from '@/lib/group-tours/slugify'
import { digitsOnly, foldAccents } from '@/lib/ai-import/text'
import { BLOCKED_WORDS, EMAIL, LINK, OWN_CONTACTS, PHONE, buildCorpus, numbersInText, verifyQuote, type ImportFlag, type SourceText } from '@/lib/ai-import/group-tours/checks'
import { findPossibleDuplicates, normalizeSupplierName, type DuplicateCandidate, type DuplicateHit } from '@/lib/suppliers/duplicates'
import type { AiHotel, AiHotelExtraction } from '@/lib/ai-import/hotels/ai-schema'
import type { HotelLike } from '@/lib/ai-import/hotels/fields'

/**
 * Code checks on every hotel draft (pure, unit-tested). Same four kinds as
 * tours (owner 14/12/2026): Lộ (leak, must be fixed or the box left out),
 * Sai (wrong: number not in its quote, impossible date), Thiếu (missing:
 * the file lacks it, fine for a draft), Cần xem (check: someone must look).
 * Every flag of a box carries the box key, so leaving the box out of the
 * import also clears its flags.
 */

export type HotelFlag = ImportFlag & { key?: string }

export type HotelDraft = HotelLike & { name: string; slug: string }

export type ExistingHotelRef = { id: string; name: string; slug: string; status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'; areaId: string; supplierId?: string; internalCode?: string }
export type AreaRef = { id: string; name: string; region?: string }

export type SupplierProposal = { fullName: string; shortName: string; code: string; taxCode?: string; relation: 'DIRECT' | 'AGENT' }

export type HotelRawItem = {
  draft: HotelDraft
  meta: {
    areaHint: string | null
    contractParty: { name: string; taxCode: string | null; quote: string | null } | null
    validFrom: string | null
    validTo: string | null
    priceTablesFound: boolean
    otherServices: string[]
    supplierMentions: string[]
  }
  /** Same hotel already in Admin (name match). */
  match: ExistingHotelRef | null
  /** Web area suggested from areaHint. */
  areaId: string | null
  /** Suppliers that look like the contract party (tax code first, then name). */
  supplierHits: DuplicateHit[]
  /** No supplier matched: what a new one would look like (staff confirm). */
  supplierProposal: SupplierProposal | null
}

export type HotelChecks = {
  flags: HotelFlag[]
  rawItems: HotelRawItem[]
  quoteCheck: 'text' | 'partial' | 'none'
  checkedAt: string
  /** Website the AI was given (or why it could not be read). */
  website?: { url: string; ok: boolean; reason?: string } | null
}

// ---------------------------------------------------------------------------
// AI answer → hotel draft (lists mapped, sizes clipped; never fails)

const clip = (value: string | null | undefined, max: number) => {
  const text = (value ?? '').replace(/\s+\n/g, '\n').trim()
  return text ? text.slice(0, max) : undefined
}
const num = (value: number | null | undefined, min: number, max: number) => (typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : undefined)
const int = (value: number | null | undefined, min: number, max: number) => {
  const n = num(value, min, max)
  return n === undefined ? undefined : Math.round(n)
}
const bool = (value: boolean | null | undefined) => (typeof value === 'boolean' ? value : undefined)
const pick = <T extends string>(list: readonly T[], value: string | null | undefined): T | undefined => {
  const v = (value ?? '').trim().toUpperCase()
  return (list as readonly string[]).includes(v) ? (v as T) : undefined
}
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/
function time(value: string | null | undefined) {
  const v = (value ?? '').trim()
  if (HHMM.test(v)) return v
  const short = /^(\d):([0-5]\d)$/.exec(v)
  return short ? `0${short[1]}:${short[2]}` : undefined
}

type Unknown = { key: string; label: string; value: string }

export function toHotelDraft(ai: AiHotel): { draft: HotelDraft; unknown: Unknown[] } {
  const unknown: Unknown[] = []
  const mapped = <T extends string>(list: readonly T[], value: string | null | undefined, key: string, label: string) => {
    const out = pick(list, value)
    if (value && !out) unknown.push({ key, label, value })
    return out
  }
  const spec: HotelSpec = {
    ...emptyHotelSpec(),
    brand: clip(ai.brand, 160),
    totalRooms: int(ai.totalRooms, 1, 100000),
    buildingNote: clip(ai.buildingNote, 160),
    openedYear: int(ai.openedYear, 1900, 2100),
    renovatedYear: int(ai.renovatedYear, 1900, 2100),
    beachAccess: mapped(BEACH_ACCESS, ai.beachAccess, 'spec.beachAccess', 'Bãi biển'),
    distances: ai.distances.flatMap((d) => (clip(d.place, 160) && clip(d.distance, 160) ? [{ place: clip(d.place, 160)!, distance: clip(d.distance, 160)! }] : [])).slice(0, 12),
    rooms: ai.rooms
      .filter((r) => clip(r.name, 160))
      .slice(0, 30)
      .map((r) => {
        const sizeMin = num(r.sizeMin ?? r.sizeMax, 1, 5000)
        const sizeMax = num(r.sizeMax ?? r.sizeMin, 1, 5000)
        return {
          name: clip(r.name, 160)!,
          sizeMin,
          sizeMax: sizeMax && sizeMin && sizeMax < sizeMin ? sizeMin : sizeMax,
          beds: clip(r.beds, 160),
          occupancy: r.occupancy.flatMap((o) => (clip(o, 160) ? [clip(o, 160)!] : [])).slice(0, 6),
          maxChildAge: int(r.maxChildAge, 0, 17),
          extraBed: bool(r.extraBed),
          view: mapped(ROOM_VIEWS, r.view, 'spec.rooms', `Hướng nhìn của ${r.name}`),
          balcony: bool(r.balcony),
          bathtub: bool(r.bathtub),
          connecting: bool(r.connecting),
          count: int(r.count, 0, 100000),
          note: clip(r.note, 600),
        }
      }),
    roomIncludes: ai.roomIncludes.flatMap((x) => (clip(x, 160) ? [clip(x, 160)!] : [])).slice(0, 15),
    breakfast: mapped(BREAKFAST_KINDS, ai.breakfast, 'spec.breakfast', 'Bữa sáng'),
    outlets: ai.outlets.flatMap((o) => (clip(o.name, 160) ? [{ name: clip(o.name, 160)!, cuisine: clip(o.cuisine, 160) }] : [])).slice(0, 12),
    eventsCatering: ai.eventsCatering.flatMap((x) => (clip(x, 160) ? [clip(x, 160)!] : [])).slice(0, 10),
    pools: ai.pools.flatMap((p) => {
      const kind = mapped(POOL_KINDS, p.kind, 'spec.pools', 'Loại hồ bơi')
      return kind ? [{ kind, sizeM2: num(p.sizeM2, 1, 100000), note: clip(p.note, 160) }] : []
    }).slice(0, 8),
    amenityKeys: [...new Set(ai.amenityKeys.flatMap((k) => pick(STANDARD_AMENITIES, k) ?? []))],
    policies: {
      checkIn: time(ai.policies.checkIn),
      checkOut: time(ai.policies.checkOut),
      earlyLate: clip(ai.policies.earlyLate, 600),
      childAgeBasis: mapped(CHILD_AGE_BASES, ai.policies.childAgeBasis, 'policies.childAgeBasis', 'Cách tính tuổi trẻ'),
      childBands: ai.policies.childBands
        .flatMap((c) => {
          const fromAge = int(c.fromAge, 0, 17)
          const rule = clip(c.rule, 600)
          return fromAge !== undefined && rule ? [{ fromAge, toAge: int(c.toAge, 0, 17), rule }] : []
        })
        .slice(0, 6),
      extraBed: clip(ai.policies.extraBed, 600),
      cancellation: clip(ai.policies.cancellation, 600),
      documents: clip(ai.policies.documents, 600),
      pets: clip(ai.policies.pets, 600),
      smoking: clip(ai.policies.smoking, 600),
    },
    meetingRooms: ai.meetingRooms
      .filter((m) => clip(m.name, 160))
      .slice(0, 20)
      .map((m) => ({
        name: clip(m.name, 160)!,
        areaM2: num(m.areaM2, 1, 100000),
        theater: int(m.theater, 0, 100000),
        classroom: int(m.classroom, 0, 100000),
        banquet: int(m.banquet, 0, 100000),
        ushape: int(m.ushape, 0, 100000),
        outdoor: bool(m.outdoor),
      })),
    teamBuilding: clip(ai.teamBuilding, 600),
    suitableFor: [...new Set(ai.suitableFor.flatMap((k) => pick(SUITABLE_FOR, k) ?? []))],
    highlights: ai.highlights.flatMap((h) => (clip(h.title, 160) ? [{ title: clip(h.title, 160)!, text: clip(h.text, 600) }] : [])).slice(0, 6),
  }
  if (ai.policies.checkIn && !spec.policies.checkIn) unknown.push({ key: 'policies.checkIn', label: 'Giờ nhận phòng', value: ai.policies.checkIn })
  if (ai.policies.checkOut && !spec.policies.checkOut) unknown.push({ key: 'policies.checkOut', label: 'Giờ trả phòng', value: ai.policies.checkOut })
  const propertyType = mapped(PROPERTY_TYPES, ai.propertyType, 'propertyType', 'Loại hình') as PropertyType | undefined
  const starRating = int(ai.starRating, 1, 5)
  if (ai.starRating !== null && starRating === undefined) unknown.push({ key: 'stars', label: 'Hạng sao', value: String(ai.starRating) })
  const name = clip(ai.name, 160) ?? 'Khách sạn chưa rõ tên'
  const website = clip(ai.officialWebsite, 300)
  let officialUrl: string | undefined
  if (website) {
    try {
      const url = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`)
      if (url.protocol === 'https:' || url.protocol === 'http:') officialUrl = url.toString()
    } catch {
      unknown.push({ key: 'officialWebsite', label: 'Website chính thức', value: website })
    }
  }
  const draft: HotelDraft = {
    name,
    slug: slugify(name, 80) || 'khach-san',
    propertyType,
    // Owner 15/12: the TA file states the stars → shown ("Theo tài liệu khách sạn"); otherwise kept hidden.
    starRating,
    starBasis: starRating ? (ai.starQuote ? 'SUPPLIER' : 'UNVERIFIED') : undefined,
    tagline: clip(ai.tagline, 160),
    summary: clip(ai.summary, 600) ?? '',
    description: clip(ai.description, 4000),
    location: { address: clip(ai.address, 300), departure: clip(ai.transferNote, 300) },
    amenities: [...new Set(ai.otherAmenities.flatMap((x) => (clip(x, 120) ? [clip(x, 120)!] : [])))].slice(0, 30),
    sources: officialUrl ? [{ label: 'Website chính thức', url: officialUrl }] : [],
    spec,
  }
  return { draft, unknown }
}

// ---------------------------------------------------------------------------
// Matching

const HOTEL_NOISE = ['hotel', 'hotels', 'resort', 'resorts', 'spa', 'and', 'va', 'khach san', 'khu nghi duong', 'the', 'by', 'boutique', 'villas', 'villa']

export function normalizeHotelName(name: string): string {
  let s = ` ${foldAccents(name).replace(/[^a-z0-9]+/g, ' ')} `
  for (const word of HOTEL_NOISE) s = s.split(` ${word} `).join(' ')
  return s.replace(/\s+/g, ' ').trim()
}

export function findExistingHotel(name: string, hotels: ExistingHotelRef[]): ExistingHotelRef | null {
  const mine = normalizeHotelName(name)
  if (mine.length < 3) return null
  const exact = hotels.find((h) => normalizeHotelName(h.name) === mine)
  if (exact) return exact
  return hotels.find((h) => {
    const theirs = normalizeHotelName(h.name)
    return Math.min(theirs.length, mine.length) >= 6 && (theirs.includes(mine) || mine.includes(theirs))
  }) ?? null
}

export function matchArea(hint: string | null, address: string | undefined, areas: AreaRef[]): string | null {
  const texts = [hint, address].filter(Boolean).map((t) => foldAccents(String(t)).replace(/\s+/g, ''))
  if (!texts.length) return null
  const hit = areas.find((a) => {
    const name = foldAccents(a.name).replace(/\s+/g, '')
    return name.length >= 3 && texts.some((t) => t.includes(name) || (t.length >= 4 && name.includes(t)))
  })
  return hit?.id ?? null
}

/** A free supplier code from the company name: "Công ty CP An Phú Hưng" → "APH". */
export function suggestSupplierCode(fullName: string, used: string[]): string {
  const words = normalizeSupplierName(fullName).toUpperCase().split(' ').filter(Boolean)
  let base = words.map((w) => w[0]).join('').slice(0, 6)
  if (base.length < 2) base = (words[0] ?? 'NCC').slice(0, 4)
  if (base.length < 2) base = 'NCC'
  const taken = new Set(used.map((c) => c.toUpperCase()))
  if (!taken.has(base)) return base
  for (let i = 2; i < 100; i++) {
    const next = `${base.slice(0, 8)}${i}`
    if (!taken.has(next)) return next
  }
  return `${base.slice(0, 6)}${Date.now() % 1000}`
}

export function proposeSupplier(party: { name: string; taxCode: string | null }, hotelName: string, suppliers: DuplicateCandidate[]): SupplierProposal {
  const tax = party.taxCode?.replace(/\s+/g, '')
  const company = normalizeSupplierName(party.name)
  const hotel = normalizeHotelName(hotelName)
  const direct = company.length >= 3 && hotel.length >= 3 && (company.includes(hotel) || hotel.includes(company))
  const shortName = (normalizeSupplierName(party.name) ? party.name.replace(/^(công ty|cty)\s+(tnhh|cổ phần|cp)?\s*(mtv|một thành viên)?\s*/i, '') : party.name).trim().slice(0, 80)
  return {
    fullName: party.name.trim().slice(0, 200),
    shortName: shortName.length >= 2 ? shortName : party.name.trim().slice(0, 80),
    code: suggestSupplierCode(party.name, suppliers.map((s) => s.code)),
    taxCode: tax && /^[0-9]{10}(-[0-9]{3})?$/.test(tax) ? tax : undefined,
    relation: direct ? 'DIRECT' : 'AGENT',
  }
}

// ---------------------------------------------------------------------------
// Quotes

const STAR_WORDS: Record<number, string[]> = { 1: ['one', 'mot'], 2: ['two', 'hai'], 3: ['three', 'ba'], 4: ['four', 'bon'], 5: ['five', 'nam'] }

export function starInQuote(stars: number, quote: string) {
  if (numbersInText(quote).includes(String(stars))) return true
  const folded = foldAccents(quote)
  return (STAR_WORDS[stars] ?? []).some((w) => new RegExp(`(^|[^a-z])${w}[\\s-]*(star|sao)`).test(folded)) || '★'.repeat(stars) === quote.replace(/[^★]/g, '')
}

/** "14:00" shows as "14:00", "14h", "14 giờ", "2:00 PM", "2pm", "12am" (for 12:00). */
export function timeInQuote(hhmm: string, quote: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const q = foldAccents(quote).replace(/\s+/g, ' ')
  const mm = m ? `[:h.]?\\s*0?${m}` : `(?:[:h.]?\\s*00)?`
  const h12 = h % 12 === 0 ? 12 : h % 12
  return (
    new RegExp(`(^|\\D)0?${h}\\s*(?:[:h.]\\s*${String(m).padStart(2, '0')}|h|gio)`).test(q) ||
    new RegExp(`(^|\\D)${h12}${mm}\\s*(?:am|pm|a\\.m|p\\.m)`).test(q) ||
    (h === 12 && m === 0 && /(^|\D)12\s*(?:am|pm|noon|trua)/.test(q)) ||
    // "02h00 chiều", "2 giờ chiều", "7h tối", "6h sáng"
    (h > 12 && new RegExp(`(^|\\D)0?${h12}${mm}\\s*(?:h|gio)?\\s*(?:chieu|toi)`).test(q)) ||
    (h < 12 && new RegExp(`(^|\\D)0?${h}${mm}\\s*(?:h|gio)?\\s*sang`).test(q))
  )
}

/** Numbers of a hotel quote: "06" → 6, "11.99" → 11.99 and 11, "1.000" → 1 and 1000. */
export function hotelNumbers(text: string): string[] {
  const out = new Set<string>()
  for (const raw of text.match(/\d+(?:[.,]\d+)*/g) ?? []) {
    const n = Number(raw.replace(',', '.'))
    if (Number.isFinite(n)) {
      out.add(String(n))
      out.add(String(Math.floor(n)))
      out.add(String(Math.round(n)))
    }
    out.add(String(Number(raw.replace(/[.,]/g, ''))))
  }
  return [...out]
}

const ISO = /^\d{4}-\d{2}-\d{2}$/

// ---------------------------------------------------------------------------
// Public text

type PublicText = { key: string; label: string; text: string }

export function hotelPublicTexts(d: HotelDraft): PublicText[] {
  const out: PublicText[] = []
  const push = (key: string, label: string, value: string | undefined | null) => {
    if (value && value.trim()) out.push({ key, label, text: value })
  }
  const s = d.spec
  push('name', 'Tên', d.name)
  push('tagline', 'Dòng giới thiệu ngắn', d.tagline)
  push('summary', 'Tóm tắt', d.summary)
  push('description', 'Mô tả', d.description)
  push('address', 'Địa chỉ', d.location.address)
  push('transferNote', 'Cách đến', d.location.departure)
  push('spec.brand', 'Thương hiệu', s.brand)
  push('spec.buildingNote', 'Số tầng / số căn', s.buildingNote)
  d.amenities.forEach((a, i) => push('amenities', `Tiện ích khác ${i + 1}`, a))
  s.highlights.forEach((h, i) => {
    push('spec.highlights', `Vì sao nên chọn ${i + 1}`, h.title)
    push('spec.highlights', `Vì sao nên chọn ${i + 1}`, h.text)
  })
  s.distances.forEach((x, i) => push('spec.distances', `Khoảng cách ${i + 1}`, `${x.place} ${x.distance}`))
  s.rooms.forEach((r) => {
    push('spec.rooms', `Phòng ${r.name}`, r.name)
    push('spec.rooms', `Phòng ${r.name}: giường`, r.beds)
    push('spec.rooms', `Phòng ${r.name}: ghi chú`, r.note)
    r.occupancy.forEach((o) => push('spec.rooms', `Phòng ${r.name}: sức chứa`, o))
  })
  s.roomIncludes.forEach((x, i) => push('spec.roomIncludes', `Phòng đã gồm ${i + 1}`, x))
  s.outlets.forEach((o, i) => push('spec.outlets', `Nhà hàng ${i + 1}`, [o.name, o.cuisine].filter(Boolean).join(' ')))
  s.eventsCatering.forEach((x, i) => push('spec.eventsCatering', `Tiệc, sự kiện ${i + 1}`, x))
  s.pools.forEach((p, i) => push('spec.pools', `Hồ bơi ${i + 1}`, p.note))
  s.meetingRooms.forEach((m) => push('spec.meetingRooms', `Phòng họp ${m.name}`, m.name))
  push('spec.teamBuilding', 'Team building', s.teamBuilding)
  const p = s.policies
  push('policies.earlyLate', 'Nhận sớm / trả muộn', p.earlyLate)
  p.childBands.forEach((c, i) => push('policies.childBands', `Trẻ em mốc ${i + 1}`, c.rule))
  push('policies.extraBed', 'Giường phụ', p.extraBed)
  push('policies.cancellation', 'Hủy, đổi phòng', p.cancellation)
  push('policies.documents', 'Giấy tờ nhận phòng', p.documents)
  push('policies.pets', 'Thú cưng', p.pets)
  push('policies.smoking', 'Hút thuốc', p.smoking)
  return out
}

function hostOf(url: string | undefined) {
  if (!url) return null
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase()
  } catch {
    return null
  }
}

function scanHotelText(d: HotelDraft, index: number, hiddenNames: string[], supplierMentions: string[], flags: HotelFlag[]) {
  const ownHost = hostOf(d.sources.find((s) => s.label === 'Website chính thức')?.url)
  const supplierWords = supplierMentions
    .map((s) => s.trim())
    .filter((s) => s.length >= 3 && !/^[\d\s+().-]+$/.test(s) && !s.includes('@') && !/^(https?:|www\.)/i.test(s))
    .filter((s) => normalizeHotelName(s) !== normalizeHotelName(d.name))
  for (const { key, label, text } of hotelPublicTexts(d)) {
    const folded = foldAccents(text)
    const money = findMoneyText(text)
    if (money) flags.push({ level: 'red', kind: 'leak', tour: index, key, field: label, message: `Có số tiền "${money.text.slice(0, 80)}": web không ghi giá (hợp đồng TA cấm). Sửa thành chữ hoặc bỏ ô này.` })
    for (const phone of text.match(PHONE) ?? []) {
      if (!OWN_CONTACTS.includes(digitsOnly(phone))) flags.push({ level: 'red', kind: 'leak', tour: index, key, field: label, message: `Có số điện thoại "${phone.trim()}"` })
    }
    for (const email of text.match(EMAIL) ?? []) flags.push({ level: 'red', kind: 'leak', tour: index, key, field: label, message: `Có email "${email}"` })
    for (const link of text.match(LINK) ?? []) {
      const own = OWN_CONTACTS.some((c) => link.toLowerCase().includes(c)) || (ownHost && link.toLowerCase().includes(ownHost))
      if (!own) flags.push({ level: 'red', kind: 'leak', tour: index, key, field: label, message: `Có đường dẫn "${link}"` })
    }
    for (const name of hiddenNames) {
      if (name.trim().length >= 2 && folded.includes(foldAccents(name))) flags.push({ level: 'red', kind: 'leak', tour: index, key, field: label, message: `Có tên cần ẩn "${name.trim()}"` })
    }
    for (const name of supplierWords) {
      if (folded.includes(foldAccents(name))) flags.push({ level: 'yellow', kind: 'check', tour: index, key, field: label, message: `Có tên "${name}" mà AI nhận là bên bán / đại lý: kiểm tra có được hiển thị không` })
    }
    for (const rule of [...BLOCKED_WORDS, { word: 'đẳng cấp', level: 'yellow' as const, why: 'quy tắc lời văn: không dùng "đẳng cấp"' }]) {
      if (rule.word === 'land tour') continue
      if (new RegExp(`(^|[^\\p{L}\\d])${foldAccents(rule.word)}([^\\p{L}\\d]|$)`, 'u').test(folded)) {
        flags.push({ level: rule.level, kind: rule.level === 'red' ? 'leak' : 'check', tour: index, key, field: label, message: `Có chữ "${rule.word}": ${rule.why}` })
      }
    }
  }
}

// ---------------------------------------------------------------------------

type Corpus = ReturnType<typeof buildCorpus> & {
  /** Folded lines of the files, to look next to a quote (tables split one row over lines). */
  lines: string[]
  /** Folded text without any space: "dưới5" still matches "dưới 5". */
  squashed: string
}

function hotelCorpus(sources: SourceText[]): Corpus {
  const text = sources.map((s) => s.text).join('\n')
  const lines = foldAccents(text)
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
  return { ...buildCorpus(sources), lines, squashed: lines.join('').replace(/\s+/g, '') }
}

function hotelVerify(quote: string | null | undefined, corpus: Corpus) {
  const state = verifyQuote(quote, corpus)
  if (state !== 'not_found') return state
  const pieces = foldAccents(quote ?? '')
    .split(/\s+\|\s+|\s+\/\s+|\s*\.\.\.\s*|…/)
    .map((p) => p.replace(/\s+/g, ''))
    .filter((p) => p.length >= 4)
  return pieces.length && pieces.every((p) => corpus.squashed.includes(p)) ? 'found' : 'not_found'
}

/** The quote's lines in the file and up to 6 lines after it (the rest of a table row, a meeting-room block). */
function nearText(quote: string | null | undefined, corpus: Corpus, extra: string[] = []): string {
  const keys = [
    ...foldAccents(quote ?? '')
      .split(/\s+\|\s+|\s+\/\s+|\s*\.\.\.\s*|…/)
      .map((p) => p.replace(/\s+/g, ' ').trim().slice(0, 30))
      .filter((p) => p.length >= 5),
    ...extra.map((e) => foldAccents(e).replace(/\s+/g, ' ').trim()).filter((e) => e.length >= 3),
  ]
  if (!keys.length) return ''
  const picked = new Set<number>()
  corpus.lines.forEach((line, i) => {
    if (keys.some((k) => line.includes(k))) for (let j = Math.max(0, i - 1); j <= Math.min(corpus.lines.length - 1, i + 6); j++) picked.add(j)
  })
  return [...picked].sort((a, b) => a - b).map((i) => corpus.lines[i]).join('\n')
}

function quoteFlag(index: number, key: string, field: string, quote: string | null | undefined, corpus: Corpus, flags: HotelFlag[], numbers: (number | number[] | undefined)[] = [], near: string[] = []): void {
  const state = hotelVerify(quote, corpus)
  if (state === 'missing') {
    flags.push({ level: 'yellow', kind: 'check', tour: index, key, field, message: 'AI không trích câu chứa con số này: đối chiếu với file' })
    return
  }
  if (state === 'not_found') {
    flags.push({ level: 'red', kind: 'wrong', tour: index, key, field, message: `Câu trích "${quote}" không có trong file: có thể AI đọc sai` })
    return
  }
  if (state === 'unverifiable') return
  const inQuote = hotelNumbers(quote ?? '')
  let around: string[] | null = null
  for (const entry of numbers) {
    if (entry === undefined) continue
    // A list means "any of these": "dưới 6 tuổi" is stored as toAge 5.
    const options = Array.isArray(entry) ? entry : [entry]
    const forms = options.flatMap((n) => [String(n), String(Math.round(n))])
    if (forms.some((f) => inQuote.includes(f))) continue
    // The AI often quotes only part of a table row: accept a number written right next to the quote in the file.
    around ??= hotelNumbers(nearText(quote, corpus, near))
    if (!forms.some((f) => around!.includes(f))) flags.push({ level: 'red', kind: 'wrong', tour: index, key, field, message: `Không thấy số ${options[0]} trong câu trích "${quote}"` })
  }
}

function checkNumbers(ai: AiHotel, d: HotelDraft, index: number, corpus: Corpus, flags: HotelFlag[]) {
  if (d.starRating) {
    const state = hotelVerify(ai.starQuote, corpus)
    if (state === 'missing') flags.push({ level: 'yellow', kind: 'check', tour: index, key: 'stars', field: 'Hạng sao', message: 'AI ghi hạng sao nhưng không trích câu: web sẽ để "Chưa xác minh" (không hiện sao)' })
    else if (state === 'not_found') flags.push({ level: 'red', kind: 'wrong', tour: index, key: 'stars', field: 'Hạng sao', message: `Câu trích "${ai.starQuote}" không có trong file` })
    else if (state === 'found' && !starInQuote(d.starRating, ai.starQuote ?? '')) flags.push({ level: 'red', kind: 'wrong', tour: index, key: 'stars', field: 'Hạng sao', message: `Không thấy "${d.starRating} sao" trong câu trích "${ai.starQuote}"` })
    else flags.push({ level: 'info', tour: index, key: 'stars', field: 'Hạng sao', message: `${d.starRating} sao theo tài liệu khách sạn: web hiện sao, nguồn "Theo tài liệu khách sạn"` })
  } else {
    flags.push({ level: 'info', tour: index, key: 'stars', field: 'Hạng sao', message: 'Tài liệu không ghi hạng sao: web không hiện sao (Minh Việt xác minh bổ sung sau)' })
  }
  if (d.spec.totalRooms) quoteFlag(index, 'spec.totalRooms', 'Tổng số phòng', ai.totalRoomsQuote, corpus, flags, [d.spec.totalRooms])
  if (d.spec.openedYear || d.spec.renovatedYear) quoteFlag(index, 'spec.openedYear', 'Năm khai trương / cải tạo', ai.yearQuote, corpus, flags, [d.spec.openedYear, d.spec.renovatedYear])
  ai.rooms.forEach((r, i) => {
    const room = d.spec.rooms[i]
    if (!room) return
    const nums = [room.sizeMin, room.sizeMax !== room.sizeMin ? room.sizeMax : undefined, room.count]
    if (nums.some((x) => x !== undefined)) quoteFlag(index, 'spec.rooms', `Phòng ${room.name}`, r.quote, corpus, flags, nums, [r.name])
    const size = room.sizeMax ?? room.sizeMin
    if (size !== undefined && (size < 8 || size > 1000)) flags.push({ level: 'red', kind: 'wrong', tour: index, key: 'spec.rooms', field: `Phòng ${room.name}`, message: `Diện tích ${size} m² bất thường (thường 8–1.000 m²)` })
  })
  ai.meetingRooms.forEach((m, i) => {
    const room = d.spec.meetingRooms[i]
    if (!room) return
    const nums = [room.areaM2, room.theater, room.classroom, room.banquet, room.ushape]
    if (nums.some((x) => x !== undefined)) quoteFlag(index, 'spec.meetingRooms', `Phòng họp ${room.name}`, m.quote, corpus, flags, nums, [m.name])
    if (room.banquet && room.theater && room.banquet > room.theater) flags.push({ level: 'yellow', kind: 'check', tour: index, key: 'spec.meetingRooms', field: `Phòng họp ${room.name}`, message: 'Sức chứa tiệc lớn hơn kiểu rạp hát: thường ngược lại, kiểm tra lại' })
  })
  ai.pools.forEach((p, i) => {
    const pool = d.spec.pools[i]
    if (pool?.sizeM2) quoteFlag(index, 'spec.pools', `Hồ bơi ${i + 1}`, p.quote, corpus, flags, [pool.sizeM2])
  })
  ai.distances.forEach((x, i) => {
    if (d.spec.distances[i]) quoteFlag(index, 'spec.distances', `Khoảng cách: ${x.place}`, x.quote, corpus, flags)
  })
  ai.policies.childBands.forEach((c, i) => {
    const band = d.spec.policies.childBands[i]
    if (band) quoteFlag(index, 'policies.childBands', `Trẻ em mốc ${i + 1}`, c.quote, corpus, flags, [band.fromAge === 0 ? undefined : band.fromAge, band.toAge === undefined || band.toAge === null ? undefined : [band.toAge, band.toAge + 1]])
  })
  const { checkIn, checkOut } = d.spec.policies
  if (checkIn || checkOut) {
    const quote = ai.policies.checkQuote
    const state = hotelVerify(quote, corpus)
    if (state === 'missing') flags.push({ level: 'yellow', kind: 'check', tour: index, key: 'policies.checkIn', field: 'Giờ nhận / trả phòng', message: 'AI không trích câu chứa giờ nhận / trả phòng' })
    else if (state === 'not_found') flags.push({ level: 'red', kind: 'wrong', tour: index, key: 'policies.checkIn', field: 'Giờ nhận / trả phòng', message: `Câu trích "${quote}" không có trong file` })
    else if (state === 'found') {
      // One quote often holds only check-in: also read the lines around it.
      const around = `${quote ?? ''}\n${nearText(quote, corpus, ['check-out', 'check out', 'checkout', 'tra phong'])}`
      if (checkIn && !timeInQuote(checkIn, around)) flags.push({ level: 'red', kind: 'wrong', tour: index, key: 'policies.checkIn', field: 'Giờ nhận phòng', message: `Không thấy giờ ${checkIn} trong câu trích "${quote}"` })
      if (checkOut && !timeInQuote(checkOut, around)) flags.push({ level: 'red', kind: 'wrong', tour: index, key: 'policies.checkOut', field: 'Giờ trả phòng', message: `Không thấy giờ ${checkOut} trong câu trích "${quote}"` })
      if (/12\s*am/i.test(quote ?? '')) flags.push({ level: 'yellow', kind: 'check', tour: index, key: 'policies.checkOut', field: 'Giờ trả phòng', message: 'File ghi "12am" (nửa đêm): thường là 12 giờ trưa, hỏi lại khách sạn nếu cần' })
    }
  }
}

function checkValidity(ai: AiHotel, index: number, today: string, corpus: Corpus, flags: HotelFlag[]) {
  const from = ai.validFrom && ISO.test(ai.validFrom) ? ai.validFrom : null
  const to = ai.validTo && ISO.test(ai.validTo) ? ai.validTo : null
  if ((ai.validFrom && !from) || (ai.validTo && !to)) flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'Thời hạn file', message: `Ngày "${ai.validFrom ?? ''} – ${ai.validTo ?? ''}" không đúng dạng YYYY-MM-DD` })
  if (from && to && from > to) flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'Thời hạn file', message: `File ghi thời hạn vô lý (${from} → ${to}): có thể gõ nhầm năm, báo nhà cung cấp sửa file` })
  if ((from || to) && hotelVerify(ai.validQuote, corpus) === 'not_found') flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'Thời hạn file', message: `Câu trích "${ai.validQuote}" không có trong file` })
  if (to && to < today) flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'Thời hạn file', message: `File giá / hợp đồng đã hết hạn ngày ${to.split('-').reverse().join('/')}: hỏi nhà cung cấp bản mới` })
  const year = Number(today.slice(0, 4))
  for (const date of [from, to]) {
    if (date && Number(date.slice(0, 4)) > year + 2) flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'Thời hạn file', message: `Năm ${date.slice(0, 4)} xa bất thường: kiểm tra lỗi gõ trong file` })
  }
}

function checkMissing(d: HotelDraft, index: number, flags: HotelFlag[]) {
  const miss = (key: string, field: string, message: string) => flags.push({ level: 'yellow', kind: 'missing', tour: index, key, field, message })
  if (!d.propertyType) miss('propertyType', 'Loại hình', 'Chưa rõ loại hình (khách sạn, resort, homestay...): chọn trong Admin trước khi đăng')
  if (!d.spec.rooms.length) miss('spec.rooms', 'Hạng phòng', 'File không có hạng phòng')
  if (!d.spec.policies.checkIn || !d.spec.policies.checkOut) miss('policies.checkIn', 'Giờ nhận / trả phòng', 'File không ghi đủ giờ nhận / trả phòng')
  if (!d.spec.policies.childBands.length) miss('policies.childBands', 'Chính sách trẻ em', 'File không có chính sách trẻ em')
  if (!d.spec.distances.length) miss('spec.distances', 'Khoảng cách', 'File không có khoảng cách tới sân bay / trung tâm')
  if (!d.summary) miss('summary', 'Tóm tắt', 'AI chưa viết được tóm tắt: viết trong Admin')
}

export function checkHotelExtraction(
  extraction: AiHotelExtraction,
  sources: SourceText[],
  refs: { hotels: ExistingHotelRef[]; areas: AreaRef[]; suppliers: DuplicateCandidate[] },
  options: { today: string; hiddenNames: string[] },
): Omit<HotelChecks, 'checkedAt' | 'website'> {
  const flags: HotelFlag[] = []
  const corpus = hotelCorpus(sources)
  const textKinds = sources.filter((s) => s.text.trim().length > 0).length
  const quoteCheck: HotelChecks['quoteCheck'] = textKinds === 0 ? 'none' : textKinds === sources.length ? 'text' : 'partial'
  if (quoteCheck === 'none') flags.push({ level: 'yellow', kind: 'check', tour: null, field: 'File gốc', message: 'File là ảnh (hoặc PDF scan): máy không tự dò được câu trích, hãy đối chiếu số liệu bằng mắt' })
  if (quoteCheck === 'partial') flags.push({ level: 'info', tour: null, field: 'File gốc', message: 'Một số file là ảnh / PDF scan: câu trích từ đó cần đối chiếu bằng mắt' })
  if (!extraction.hotels.length) flags.push({ level: 'red', kind: 'wrong', tour: null, field: 'Kết quả', message: extraction.fileNote || 'AI không tìm thấy khách sạn nào trong tài liệu' })
  else if (extraction.fileNote) flags.push({ level: 'info', tour: null, field: 'Ghi chú của AI', message: extraction.fileNote })

  const rawItems: HotelRawItem[] = extraction.hotels.map((ai, index) => {
    const { draft, unknown } = toHotelDraft(ai)
    for (const u of unknown) flags.push({ level: 'yellow', kind: 'check', tour: index, key: u.key, field: u.label, message: `AI ghi "${u.value}" không thuộc danh sách chọn: đã bỏ, chọn lại trong Admin nếu cần` })
    const parsed = hotelSpecSchema.safeParse(draft.spec)
    if (!parsed.success) for (const issue of parsed.error.issues.slice(0, 8)) flags.push({ level: 'red', kind: 'wrong', tour: index, key: `spec.${String(issue.path[0] ?? '')}`, field: issue.path.join(' › '), message: issue.message })
    if (hotelVerify(ai.nameQuote, corpus) === 'not_found') flags.push({ level: 'yellow', kind: 'check', tour: index, key: 'name', field: 'Tên', message: `Tên trích "${ai.nameQuote}" không có trong file` })
    checkNumbers(ai, draft, index, corpus, flags)
    checkValidity(ai, index, options.today, corpus, flags)
    checkMissing(draft, index, flags)
    scanHotelText(draft, index, options.hiddenNames, ai.supplierMentions, flags)
    for (const note of ai.uncertainties) flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'AI chưa chắc', message: note })
    if (ai.priceTablesFound) flags.push({ level: 'info', tour: index, field: 'Bảng giá', message: 'File có bảng giá: giá KHÔNG đưa lên web. File gốc vẫn lưu trong kho khóa, xem ở hồ sơ nhà cung cấp.' })
    for (const other of ai.otherServices) flags.push({ level: 'info', tour: index, field: 'Phần không phải lưu trú', message: `${other} (không đưa vào khách sạn)` })
    flags.push({ level: 'info', tour: index, key: 'spec.highlights', field: 'Lời giới thiệu', message: 'Tóm tắt, mô tả và "Vì sao nên chọn" do AI viết từ tài liệu: đọc kỹ trước khi đăng' })

    const match = findExistingHotel(draft.name, refs.hotels)
    if (match) flags.push({ level: 'info', tour: index, field: 'Khách sạn đã có', message: `Trùng "${match.name}" (${match.status === 'PUBLISHED' ? 'đang hiển thị' : match.status === 'DRAFT' ? 'nháp' : 'đã ẩn'}): chỉ điền ô còn trống, ô khác nhau để anh chị tích chọn` })
    const areaId = match?.areaId ?? matchArea(ai.areaHint, draft.location.address, refs.areas)
    if (!areaId) flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'Vùng trên web', message: `Chưa có vùng khớp "${ai.areaHint ?? draft.location.address ?? ''}": chọn vùng trong danh sách hoặc tạo vùng mới ở Admin → Khách sạn` })

    const party = ai.contractParty && ai.contractParty.name.trim().length >= 2 ? ai.contractParty : null
    const supplierHits = party ? findPossibleDuplicates({ fullName: party.name, taxCode: party.taxCode ?? undefined }, refs.suppliers) : []
    const supplierProposal = party && supplierHits.length === 0 ? proposeSupplier(party, draft.name, refs.suppliers) : null
    if (party && supplierHits.length) flags.push({ level: 'info', tour: index, field: 'Nhà cung cấp', message: `Bên ký "${party.name}" khớp ${supplierHits.map((h) => h.label).join(', ')}: xác nhận ở khung Nhà cung cấp` })
    else if (supplierProposal) flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'Nhà cung cấp', message: `Bên ký "${party!.name}" chưa có trong danh sách: đề xuất tạo nhà cung cấp ${supplierProposal.code}` })

    return {
      draft,
      meta: {
        areaHint: ai.areaHint,
        contractParty: party ? { name: party.name, taxCode: party.taxCode, quote: party.quote } : null,
        validFrom: ai.validFrom,
        validTo: ai.validTo,
        priceTablesFound: ai.priceTablesFound,
        otherServices: ai.otherServices,
        supplierMentions: ai.supplierMentions,
      },
      match,
      areaId,
      supplierHits,
      supplierProposal,
    }
  })
  return { flags, rawItems, quoteCheck }
}
