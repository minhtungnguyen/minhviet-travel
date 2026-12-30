import { GROUP_TOUR_IMPORT_FORMAT, importTourSchema, type ImportTour } from '@/lib/group-tours/import-format'
import { AGE_AT_DEPARTURE_RULE, percentOf } from '@/lib/group-tours/pricing'
import { slugify } from '@/lib/group-tours/slugify'
import { digitsOnly, foldAccents, normalizeForSearch } from '@/lib/ai-import/text'
import type { AiExtraction, AiTour } from '@/lib/ai-import/group-tours/ai-schema'
import { tripSpanDays, addDays } from '@/lib/group-tours/derive'
import { holidayOf } from '@/lib/group-tours/holidays'
import { countMeals } from '@/lib/group-tours/meals'
import { matchArea, matchPlace, resolvePickups, type PickupCatalogueRef } from '@/lib/ai-import/group-tours/pickups'
import { pickupPriceSources, pickupPriceWarnings } from '@/lib/group-tour-pickups/price-check'
import { pickupGaps, pickupPriceText } from '@/lib/group-tour-pickups/schema'
import { checkAgainstSheet, supplierNamesIn } from '@/lib/ai-import/group-tours/sheet-check'
import type { ImportSource } from '@/lib/ai-import/job-model'
import { TIP_CURRENCIES } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * Code checks that run on every AI draft (pure: no I/O, unit-tested).
 *
 * The model reads the file; code decides whether the result can be trusted:
 *  - every price and date must come with a quote that really is in the file
 *    and really contains that number / day;
 *  - Minh Việt's markup is added here, by code, never by the model;
 *  - supplier names, phones, emails, links and internal words are blocked;
 *  - dates in the past, guessed years, odd prices, child > adult, missing
 *    prices, day counts that do not match are flagged for the reviewer.
 *
 * Red = must be fixed before import. Yellow = the reviewer must look at it
 * (ticks "Tôi đã đối chiếu"). Info = good to know.
 */

export type FlagLevel = 'red' | 'yellow' | 'info'
/**
 * What the reviewer may do with a flag (owner 14/12/2026, AI Import R2):
 *  - leak:    supplier phone / email / link / name, internal words, partner price
 *             without markup. Never ticked away: the text must be fixed.
 *  - wrong:   the number or date may be wrong (quote not in the file...). Ticked
 *             after comparing with the original for a DRAFT; must be fixed before
 *             "nhập và đăng".
 *  - missing: the supplier file simply lacks it (no price, no dates, no
 *             day-by-day programme). A draft may be imported; publishing right
 *             away needs "Chấp nhận thiếu" (ai_import.accept_incomplete).
 *  - check:   someone must look (AI unsure, missing quote, style words): tick.
 *  - info:    good to know.
 * Like a goods receipt: a broken seal (leak) goes back, a wrong count (wrong)
 * is recounted, a missing item (missing) can be signed off by the manager.
 */
export type FlagKind = 'leak' | 'wrong' | 'missing' | 'check' | 'info'
export type ImportFlag = { level: FlagLevel; tour: number | null; field: string; message: string; kind?: FlagKind }

/** Kind of a flag; flags saved before R2 have none and are read by level. */
export function flagKind(flag: ImportFlag): FlagKind {
  if (flag.kind) return flag.kind
  return flag.level === 'red' ? 'wrong' : flag.level === 'yellow' ? 'check' : 'info'
}

/** Flags that a tick "Tôi đã đối chiếu" clears (leak and missing are never ticked). */
export const isTickable = (flag: ImportFlag) => {
  const kind = flagKind(flag)
  return kind === 'wrong' || kind === 'check'
}

export type MarkupRule =
  | { mode: 'none' }
  | { mode: 'fixed'; amount: number }
  /** Amount by number of days (1 = tour trong ngày). Days above the table use the largest entry. */
  | { mode: 'by_days'; table: Record<string, number> }

/** Đà Nẵng partner tables (owner 30/11/2026): +150k day tour … +550k 5 ngày. */
export const DA_NANG_MARKUP: MarkupRule = { mode: 'by_days', table: { '1': 150_000, '2': 250_000, '3': 350_000, '4': 450_000, '5': 550_000 } }

export type CheckOptions = {
  markup: MarkupRule
  /** Names staff typed in ("tên nhà cung cấp cần ẩn"): any hit is red. */
  hiddenNames: string[]
  /** YYYY-MM-DD, Việt Nam time. */
  today: string
  jobRef: string
  fileNames: string[]
  /** Danh mục điểm đón; null / missing = not on this database, new names are then not reported. */
  pickupCatalogue?: PickupCatalogueRef | null
  /** The supplier's table row this file came from. */
  source?: ImportSource
}

export type SourceText = { name: string; kind: 'docx' | 'xlsx' | 'pdf' | 'image' | 'text'; text: string }

export type ExistingTourRef = { id: string; code?: string; slug: string; market: 'INTERNATIONAL' | 'DOMESTIC'; name: string; status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' }

export type TourMatch = { index: number; existing: ExistingTourRef | null }

export type CheckResult = {
  file: { format: typeof GROUP_TOUR_IMPORT_FORMAT; tours: ImportTour[] }
  /** Tours that failed the import schema are still shown (raw) so the reviewer can fix them. */
  rawTours: Record<string, unknown>[]
  flags: ImportFlag[]
  matches: TourMatch[]
  quoteCheck: 'text' | 'partial' | 'none'
}

// ---------------------------------------------------------------------------
// Markup

export function markupFor(rule: MarkupRule, durationDays: number): number {
  if (rule.mode === 'none') return 0
  if (rule.mode === 'fixed') return Math.max(0, Math.round(rule.amount))
  const entries = Object.entries(rule.table)
    .map(([days, amount]) => [Number(days), amount] as const)
    .filter(([days, amount]) => Number.isFinite(days) && Number.isFinite(amount))
    .sort((a, b) => a[0] - b[0])
  if (entries.length === 0) return 0
  const exact = entries.find(([days]) => days === durationDays)
  if (exact) return exact[1]
  const below = entries.filter(([days]) => days <= durationDays)
  return (below.length ? below[below.length - 1] : entries[0])[1]
}

function omit<T extends object, K extends keyof T>(value: T, keys: K[]): Omit<T, K> {
  const copy = { ...value }
  for (const key of keys) delete copy[key]
  return copy
}

const add = (value: number | null | undefined, amount: number) => (typeof value === 'number' ? value + amount : value)

// ---------------------------------------------------------------------------
// Quotes

type Corpus = { exact: string; folded: string; hasText: boolean }

export function buildCorpus(sources: SourceText[]): Corpus {
  const text = sources.map((s) => s.text).join('\n')
  return { exact: normalizeForSearch(text), folded: foldAccents(text), hasText: text.trim().length > 0 }
}

export type QuoteState = 'found' | 'not_found' | 'unverifiable' | 'missing'

export function verifyQuote(quote: string | null | undefined, corpus: Corpus): QuoteState {
  if (!quote || !quote.trim()) return 'missing'
  if (!corpus.hasText) return 'unverifiable'
  const exact = normalizeForSearch(quote)
  if (corpus.exact.includes(exact)) return 'found'
  if (corpus.folded.includes(foldAccents(quote))) return 'found'
  // The model sometimes joins two cells of one row; accept when every piece is there.
  const pieces = exact.split(/\s+\/\s+|\s+\|\s+|\s*\.\.\.\s*|…/).map((p) => p.trim()).filter((p) => p.length >= 4)
  if (pieces.length > 1 && pieces.every((p) => corpus.exact.includes(p) || corpus.folded.includes(foldAccents(p)))) return 'found'
  return 'not_found'
}

/** Every number written in a quote, as digits: "14.990.000đ / 16,490,000" → ["14990000", "16490000"]. */
export function numbersInText(text: string): string[] {
  return (text.match(/\d[\d.,\s]*\d|\d/g) ?? []).flatMap((chunk) => {
    const whole = digitsOnly(chunk)
    // "03/11 14.990.000" style chunks never join across spaces when the parts are separate numbers.
    const parts = chunk.split(/\s+/).map(digitsOnly).filter(Boolean)
    return [...new Set([whole, ...parts])]
  })
}

/** "14,99 triệu" / "14.99tr" → 14990000. */
function millionsInText(text: string): number[] {
  return [...text.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:triệu|tr\b)/gi)].map((m) => Math.round(Number(m[1].replace(',', '.')) * 1_000_000))
}

export function priceInQuote(price: number, quote: string): boolean {
  if (numbersInText(quote).includes(String(price))) return true
  return millionsInText(quote).includes(price)
}

/** Does the quote show this day and month ("03/11", "3/11", "03-11", "ngày 3 tháng 11", "03.11")? */
export function dateInQuote(isoDate: string, quote: string): boolean {
  const [, m, d] = isoDate.split('-').map(Number)
  const q = foldAccents(quote)
  const day = `0?${d}`
  const month = `0?${m}`
  return (
    new RegExp(`(^|\\D)${day}\\s*[/.-]\\s*${month}(\\D|$)`).test(q) ||
    new RegExp(`ngay\\s*${day}\\s*(thang\\s*|/)\\s*${month}(\\D|$)`).test(q) ||
    // "Tháng 3: 18, 25" / "T3: 18, 25"
    (new RegExp(`(thang|t)\\s*${month}\\b`).test(q) && new RegExp(`(^|\\D)${day}(\\D|$)`).test(q))
  )
}

// ---------------------------------------------------------------------------
// Public text: what must never reach customers

export const PHONE = /(?:\+?84|\b0)(?:[\s.-]?\d){8,10}\b/g
export const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g
export const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|vn|net|org|com\.vn)\b/gi
/** Minh Việt's own contacts may appear. */
export const OWN_CONTACTS = ['0934368132', '0906001359', 'minhviettravel.com', 'minhvietbooking.com', 'vevuichoi.vn']

export const BLOCKED_WORDS: { word: string; level: FlagLevel; why: string }[] = [
  { word: 'land tour', level: 'red', why: 'thuật ngữ nội bộ, không hiển thị cho khách' },
  { word: 'giá đối tác', level: 'red', why: 'không công bố giá đối tác' },
  { word: 'giá net', level: 'red', why: 'không công bố giá net' },
  { word: 'hoa hồng', level: 'red', why: 'thông tin nội bộ' },
  { word: 'giá đại lý', level: 'red', why: 'không công bố giá đại lý' },
  { word: 'hàng đầu', level: 'yellow', why: 'quy tắc lời văn: không dùng "hàng đầu"' },
  { word: 'số 1', level: 'yellow', why: 'quy tắc lời văn: không khẳng định "số 1"' },
  { word: 'cao cấp', level: 'yellow', why: 'quy tắc lời văn: hạn chế "cao cấp"' },
  { word: 'vip', level: 'yellow', why: 'quy tắc lời văn: hạn chế "VIP"' },
]

type PublicText = { field: string; text: string }

export function publicTexts(tour: AiTour): PublicText[] {
  const out: PublicText[] = []
  const push = (field: string, value: string | null | undefined) => {
    if (value && value.trim()) out.push({ field, text: value })
  }
  push('name', tour.name)
  push('route', tour.route)
  push('summary', tour.summary)
  push('carrier', tour.carrier)
  push('transportNote', tour.transportNote)
  push('hotelNote', tour.hotelNote)
  push('groupSizeNote', tour.groupSizeNote)
  push('singleSupplementNote', tour.singleSupplementNote)
  for (const key of ['highlights', 'includes', 'excludes', 'childPolicy', 'notes', 'cancellationPolicy'] as const) {
    tour[key].forEach((line, i) => push(`${key}[${i + 1}]`, line))
  }
  tour.gallery?.forEach((img, i) => push(`Ảnh ${i + 1}: mô tả`, img.alt))
  push('spec: mua sắm', tour.spec?.shoppingNote ?? null)
  push('spec: tip', tour.spec?.tipNote ?? null)
  tour.spec?.shoppingPlaces?.forEach((p, i) => push(`spec: điểm mua sắm ${i + 1}`, p.name))
  tour.spec?.hotels.forEach((h, i) => push(`spec: khách sạn ${i + 1}`, h.name))
  tour.spec?.gifts?.forEach((g, i) => {
    push(`Quà tặng ${i + 1}`, g.title)
    push(`Quà tặng ${i + 1}: mô tả`, g.text)
  })
  tour.itinerary.forEach((day) => {
    day.sights?.forEach((sight, i) => push(`Ngày ${day.day}: điểm ${i + 1}`, sight.name))
    push(`Ngày ${day.day}: tiêu đề`, day.title)
    push(`Ngày ${day.day}: nội dung`, day.description)
    push(`Ngày ${day.day}: nghỉ đêm`, day.overnight)
  })
  tour.departures.forEach((d) => {
    push(`Ngày đi ${d.departureDate}: ghi chú`, d.note)
    push(`Ngày đi ${d.departureDate}: trẻ em`, d.priceChildNote)
    push(`Ngày đi ${d.departureDate}: em bé`, d.priceInfantNote)
  })
  tour.pickups?.forEach((p, i) => {
    push(`Điểm đón ${i + 1}: khu vực`, p.area)
    push(`Điểm đón ${i + 1}: chỗ đón`, p.place)
    push(`Điểm đón ${i + 1}: đầu khởi hành`, p.routeLabel)
    push(`Điểm đón ${i + 1}: ghi chú`, p.note)
    push(`Điểm đón ${i + 1}: trả khách`, p.dropoffNote)
  })
  if (tour.recurrence) push('Lịch lặp: ghi chú', tour.recurrence.note)
  tour.priceOptions.forEach((o, i) => {
    push(`Giá theo hạng ${i + 1}`, o.label)
    push(`Giá theo hạng ${i + 1}: ghi chú`, o.note)
  })
  return out
}

/**
 * Tour photos must come from our own Thư viện ảnh (/kho-anh/ or the media-public bucket) or a
 * site path, never a supplier's or a stranger's link.
 */
export function isLibraryImage(src: string): boolean {
  const value = src.trim()
  if (value.startsWith('/') && !value.startsWith('//')) return true
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.pathname.startsWith('/storage/v1/object/public/media-public/')
  } catch {
    return false
  }
}

/** Staff-chosen photos that may go on the tour: library images only, alt filled, no duplicates. */
export function importGallery(tour: AiTour): { src: string; alt: string }[] {
  const seen = new Set<string>()
  const out: { src: string; alt: string }[] = []
  for (const img of tour.gallery ?? []) {
    const src = img.src.trim()
    if (!isLibraryImage(src) || seen.has(src)) continue
    seen.add(src)
    out.push({ src, alt: img.alt.trim() || tour.name })
  }
  return out
}

function scanPublicText(tour: AiTour, index: number, hiddenNames: string[], supplierNames: string[], flags: ImportFlag[]) {
  const supplierWords = tour.supplierMentions
    .map((s) => s.trim())
    .filter((s) => s.length >= 3 && !/^[\d\s+().-]+$/.test(s) && !s.includes('@') && !/^(https?:|www\.)/i.test(s))
  for (const { field, text } of publicTexts(tour)) {
    const folded = foldAccents(text)
    for (const phone of text.match(PHONE) ?? []) {
      if (!OWN_CONTACTS.includes(digitsOnly(phone))) flags.push({ level: 'red', kind: 'leak', tour: index, field, message: `Có số điện thoại "${phone.trim()}" (có thể của nhà cung cấp)` })
    }
    for (const email of text.match(EMAIL) ?? []) flags.push({ level: 'red', kind: 'leak', tour: index, field, message: `Có email "${email}"` })
    for (const link of text.match(LINK) ?? []) {
      if (!OWN_CONTACTS.some((own) => link.toLowerCase().includes(own))) flags.push({ level: 'red', kind: 'leak', tour: index, field, message: `Có đường dẫn "${link}"` })
    }
    for (const name of hiddenNames) {
      if (name.trim().length >= 2 && folded.includes(foldAccents(name))) flags.push({ level: 'red', kind: 'leak', tour: index, field, message: `Có tên cần ẩn "${name.trim()}"` })
    }
    for (const name of supplierNamesIn(text, supplierNames)) {
      flags.push({ level: 'yellow', tour: index, field, message: `Có tên nhà cung cấp "${name}": xóa đi, trừ khi đó là tên địa danh` })
    }
    for (const name of supplierWords) {
      if (folded.includes(foldAccents(name))) flags.push({ level: 'yellow', tour: index, field, message: `Có tên "${name}" mà AI nhận là nhà cung cấp: kiểm tra có được hiển thị không` })
    }
    for (const rule of BLOCKED_WORDS) {
      if (new RegExp(`(^|[^\\p{L}\\d])${foldAccents(rule.word)}([^\\p{L}\\d]|$)`, 'u').test(folded)) {
        flags.push({ level: rule.level, kind: rule.level === 'red' ? 'leak' : 'check', tour: index, field, message: `Có chữ "${rule.word}": ${rule.why}` })
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Dates & prices

const ISO = /^\d{4}-\d{2}-\d{2}$/

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

function formatMoney(n: number) {
  return `${n.toLocaleString('vi-VN')}đ`
}

function checkPrices(tour: AiTour, index: number, corpus: Corpus, flags: ImportFlag[]) {
  const where = (date: string) => `Ngày đi ${date}`
  for (const d of tour.departures) {
    const field = where(d.departureDate)
    if (!ISO.test(d.departureDate) || Number.isNaN(Date.parse(`${d.departureDate}T00:00:00Z`))) {
      flags.push({ level: 'red', tour: index, field, message: `Ngày "${d.departureDate}" không đúng dạng YYYY-MM-DD` })
      continue
    }
    const dateQuote = verifyQuote(d.dateQuote, corpus)
    if (dateQuote === 'missing') flags.push({ level: 'yellow', tour: index, field, message: 'AI không trích câu chứa ngày này' })
    else if (dateQuote === 'not_found') flags.push({ level: 'red', tour: index, field, message: `Câu trích "${d.dateQuote}" không có trong file: có thể AI đọc sai` })
    else if (!dateInQuote(d.departureDate, d.dateQuote)) flags.push({ level: 'yellow', tour: index, field, message: `Câu trích "${d.dateQuote}" không thấy ngày ${d.departureDate.slice(8)}/${d.departureDate.slice(5, 7)}` })

    // Owner rule 14/12/2026: a missing year means the nearest one from today; nothing to tick.
    if (d.yearAssumed) flags.push({ level: 'info', tour: index, field, message: `File không ghi năm: lấy lần gần nhất từ hôm nay (${d.departureDate.slice(0, 4)})` })
    const holiday = holidayOf(d.departureDate)
    if (holiday) flags.push({ level: 'info', tour: index, field, message: `Thuộc dịp ${holiday.label}: giá và phụ thu theo mức Lễ/Tết nếu file có hai mức` })

    if (typeof d.priceAdult === 'number') {
      const priceQuote = verifyQuote(d.priceQuote, corpus)
      if (priceQuote === 'missing') flags.push({ level: 'yellow', tour: index, field, message: 'AI không trích câu chứa giá' })
      else if (priceQuote === 'not_found') flags.push({ level: 'red', tour: index, field, message: `Câu trích giá "${d.priceQuote}" không có trong file` })
      else if (!priceInQuote(d.priceAdult, d.priceQuote ?? '')) flags.push({ level: 'red', tour: index, field, message: `Giá ${formatMoney(d.priceAdult)} không thấy trong câu trích "${d.priceQuote}"` })
      if (d.priceAdult < 100_000 || d.priceAdult > 1_000_000_000) flags.push({ level: 'red', tour: index, field, message: `Giá người lớn ${formatMoney(d.priceAdult)} bất thường` })
      if (typeof d.priceChild === 'number' && d.priceChild > d.priceAdult) flags.push({ level: 'yellow', tour: index, field, message: 'Giá trẻ em cao hơn giá người lớn' })
      if (typeof d.priceInfant === 'number' && d.priceInfant > d.priceAdult) flags.push({ level: 'yellow', tour: index, field, message: 'Giá em bé cao hơn giá người lớn' })
    } else if (!tour.priceOptions.some((o) => typeof o.priceAdult === 'number')) {
      flags.push({ level: 'yellow', kind: 'missing', tour: index, field, message: 'Không có giá: web sẽ hiện "Liên hệ báo giá"' })
    }
    if (d.returnDate) {
      if (!ISO.test(d.returnDate)) flags.push({ level: 'red', tour: index, field, message: `Ngày về "${d.returnDate}" không đúng dạng` })
      else if (daysBetween(d.departureDate, d.returnDate) + 1 !== tour.durationDays) {
        flags.push({ level: 'yellow', tour: index, field, message: `Ngày về ${d.returnDate} không khớp ${tour.durationDays} ngày` })
      }
    }
  }
  for (const [i, o] of tour.priceOptions.entries()) {
    if (typeof o.priceAdult !== 'number') continue
    const field = `Giá theo hạng ${i + 1} (${o.label})`
    const state = verifyQuote(o.priceQuote, corpus)
    if (state === 'missing') flags.push({ level: 'yellow', tour: index, field, message: 'AI không trích câu chứa giá' })
    else if (state === 'not_found') flags.push({ level: 'red', tour: index, field, message: `Câu trích giá "${o.priceQuote}" không có trong file` })
    else if (!priceInQuote(o.priceAdult, o.priceQuote ?? '')) flags.push({ level: 'red', tour: index, field, message: `Giá ${formatMoney(o.priceAdult)} không thấy trong câu trích` })
  }
  const rec = tour.recurrence
  if (rec) {
    const state = verifyQuote(rec.quote, corpus)
    if (state === 'not_found') flags.push({ level: 'red', tour: index, field: 'Lịch lặp', message: `Câu trích "${rec.quote}" không có trong file` })
    if (state === 'missing') flags.push({ level: 'yellow', tour: index, field: 'Lịch lặp', message: 'AI không trích câu nói lịch khởi hành' })
    if (rec.pattern === 'WEEKLY' && rec.weekdays.some((d) => d < 0 || d > 6)) flags.push({ level: 'red', tour: index, field: 'Lịch lặp', message: 'Thứ trong tuần phải từ 0 (CN) đến 6 (T7)' })
    if (typeof rec.priceAdult === 'number') {
      const p = verifyQuote(rec.priceQuote, corpus)
      if (p === 'not_found') flags.push({ level: 'red', tour: index, field: 'Lịch lặp: giá', message: `Câu trích giá "${rec.priceQuote}" không có trong file` })
      else if (p === 'found' && !priceInQuote(rec.priceAdult, rec.priceQuote ?? '')) flags.push({ level: 'red', tour: index, field: 'Lịch lặp: giá', message: `Giá ${formatMoney(rec.priceAdult)} không thấy trong câu trích` })
    }
  }
}

function checkDates(tour: AiTour, index: number, today: string, flags: ImportFlag[]) {
  const valid = tour.departures.filter((d) => ISO.test(d.departureDate))
  const past = valid.filter((d) => d.departureDate < today)
  if (past.length) flags.push({ level: 'info', tour: index, field: 'Lịch khởi hành', message: `${past.length} ngày đã qua (${past.map((d) => d.departureDate).join(', ')}): web tự ẩn` })
  const far = valid.filter((d) => daysBetween(today, d.departureDate) > 550)
  if (far.length) flags.push({ level: 'yellow', tour: index, field: 'Lịch khởi hành', message: `${far.length} ngày cách hôm nay hơn 18 tháng: kiểm tra năm` })
  const seen = new Set<string>()
  for (const d of valid) {
    if (seen.has(d.departureDate)) flags.push({ level: 'red', tour: index, field: `Ngày đi ${d.departureDate}`, message: 'Ngày bị trùng' })
    seen.add(d.departureDate)
  }
  if (valid.length === 0 && !tour.recurrence) flags.push({ level: 'yellow', kind: 'missing', tour: index, field: 'Lịch khởi hành', message: 'Không có ngày khởi hành nào và không có lịch lặp' })
}

function checkShape(tour: AiTour, index: number, flags: ImportFlag[]) {
  if (tour.itinerary.length && tour.itinerary.length !== tour.durationDays) {
    flags.push({ level: 'yellow', tour: index, field: 'Lịch trình', message: `Lịch trình có ${tour.itinerary.length} ngày, tiêu đề ghi ${tour.durationDays} ngày` })
  }
  if (!tour.itinerary.length) flags.push({ level: 'yellow', kind: 'missing', tour: index, field: 'Lịch trình', message: 'Chưa có lịch trình từng ngày' })
  for (const note of tour.uncertainties) flags.push({ level: 'yellow', tour: index, field: 'AI chưa chắc', message: note })
}

/**
 * Quà tặng và số bữa chính (owner 14/12/2026). Quà phải có câu trích thật trong
 * file (không bịa); số bữa chính AI ghi được đếm lại từ bữa ăn từng ngày.
 */
export function checkGiftsAndMeals(tour: AiTour, index: number, corpus: Corpus, flags: ImportFlag[]) {
  tour.spec?.gifts?.forEach((g, i) => {
    const field = `Quà tặng ${i + 1}: ${g.title}`
    const state = verifyQuote(g.quote, corpus)
    if (state === 'missing') flags.push({ level: 'yellow', kind: 'check', tour: index, field, message: 'AI không trích câu trong file nói về món quà này: đối chiếu file gốc' })
    else if (state === 'not_found') flags.push({ level: 'red', kind: 'wrong', tour: index, field, message: `Câu trích "${g.quote}" không có trong file: có thể AI tự nghĩ ra quà` })
    else if (state === 'unverifiable') flags.push({ level: 'yellow', kind: 'check', tour: index, field, message: 'File là ảnh, máy không tự đối chiếu được: xem lại món quà trên file gốc' })
    if (typeof g.day === 'number' && (g.day < 1 || g.day > Math.max(tour.durationDays, tour.itinerary.length))) {
      flags.push({ level: 'yellow', kind: 'check', tour: index, field, message: `Ngày nhận quà ${g.day} nằm ngoài lịch trình` })
    }
  })
  const counted = countMeals(tour.itinerary)
  const ai = tour.spec?.mainMeals
  if (counted && typeof ai === 'number' && ai !== counted.main) {
    flags.push({
      level: 'yellow',
      kind: 'check',
      tour: index,
      field: 'Số bữa chính',
      message: `AI ghi ${ai} bữa chính, đếm lại bữa trưa và tối từng ngày được ${counted.main}: kiểm tra (bữa tặng thêm có thể làm lệch)`,
    })
  } else if (counted && (ai === null || ai === undefined) && counted.main > 0) {
    flags.push({ level: 'info', tour: index, field: 'Số bữa chính', message: `Tự đếm từ lịch trình: ${counted.main} bữa chính, ${counted.breakfast} bữa sáng` })
  }
}

/** Does the quote show this time ("04:30", "4h30", "4 giờ 30", "22h")? */
export function timeInQuote(time: string, quote: string): boolean {
  const [h, m] = time.split(':')
  const tail = m === '00' ? '(?:\\s*00)?(?!\\s*\\d)' : `\\s*${m}(?!\\d)`
  return new RegExp(`(?<!\\d)0?${Number(h)}\\s*(?:gio|[h:.g])${tail}`).test(foldAccents(quote))
}

/** "200k", "200 nghìn" → 200000. */
const thousandsInText = (text: string) => [...foldAccents(text).matchAll(/(\d+)\s*(?:k\b|nghin|ngan)/g)].map((m) => Number(m[1]) * 1000)

/**
 * Điểm đón (owner 27/12/2026, bước 3): place, time and money must really be in
 * the file, and the differences must fit the tour price (Bái Đính 27/12: a
 * discount taken twice). Blanks are fine, the website says "Liên hệ".
 */
export function checkPickups(tour: AiTour, index: number, corpus: Corpus, options: CheckOptions, flags: ImportFlag[]) {
  // Jobs read before the AI knew about pickup points: nothing to compare.
  if (!tour.pickups) return
  if (!tour.pickups.length) {
    flags.push({ level: 'info', tour: index, field: 'Điểm đón', message: 'File không ghi nơi đón: thêm ở "Sửa bản nháp" bên dưới, hoặc bổ sung sau trong trang tour' })
    return
  }
  const points = resolvePickups(tour)
  const seen = new Set<string>()
  points.forEach((p, i) => {
    const ai = tour.pickups![i]
    const field = `Điểm đón ${i + 1}${p.area ? ` (${p.area})` : ''}`
    const push = (level: FlagLevel, kind: FlagKind, message: string) => flags.push({ level, kind, tour: index, field, message })
    if (p.area.length < 2) push('red', 'wrong', 'Chưa có khu vực đón: điền tên tỉnh, thành phố hoặc xóa điểm này (để vậy thì điểm này không được lưu)')

    const quote = verifyQuote(ai.quote, corpus)
    if (quote === 'missing') push('yellow', 'check', 'AI không trích câu nói về điểm đón này: đối chiếu file gốc')
    else if (quote === 'not_found') push('red', 'wrong', `Câu trích "${ai.quote}" không có trong file: có thể AI đọc sai`)
    else if (p.time && !timeInQuote(p.time, ai.quote ?? '')) push('yellow', 'check', `Không thấy giờ ${p.time} trong câu trích "${ai.quote}"`)

    const amount = p.fullPrice ?? p.amountAdult
    if (amount !== undefined) {
      const price = verifyQuote(ai.priceQuote, corpus)
      if (price === 'missing') push('yellow', 'check', 'AI không trích câu có số tiền theo điểm đón')
      else if (price === 'not_found') push('red', 'wrong', `Câu trích giá "${ai.priceQuote}" không có trong file`)
      else if (!priceInQuote(amount, ai.priceQuote ?? '') && !thousandsInText(ai.priceQuote ?? '').includes(amount)) push('red', 'wrong', `Số tiền ${formatMoney(amount)} không thấy trong câu trích "${ai.priceQuote}"`)
    }
    for (const problem of p.problems) push(problem.kind === 'wrong' ? 'red' : 'yellow', problem.kind, problem.message)
    if (p.fullPrice !== undefined && p.basePrice !== undefined && p.adjustType !== 'NONE') {
      push('info', 'info', `Giá trọn gói ở điểm này ${formatMoney(p.fullPrice)}, giá tour trong file ${formatMoney(p.basePrice)}: máy tính ra ${pickupPriceText(p).toLowerCase()}`)
    }

    const gaps = pickupGaps({ ...p, placeId: p.place })
    if (gaps.length) push('info', 'info', `File chưa ghi ${gaps.join(', ')}: web sẽ hiện "Liên hệ Minh Việt Travel"`)

    const key = foldAccents(`${p.routeLabel ?? ''}|${p.area}|${p.place ?? ''}|${p.kind}`)
    if (seen.has(key)) push('yellow', 'check', 'Trùng với một điểm đón phía trên')
    seen.add(key)

    if (options.pickupCatalogue && p.area.length >= 2) {
      const area = matchArea(p.area, options.pickupCatalogue)
      if (!area) push('yellow', 'check', `Khu vực "${p.area}" chưa có trong danh mục điểm đón: khi nhập tour sẽ thêm mới, kiểm tra chính tả trước`)
      else if (p.place && !matchPlace(p.place, area.id, options.pickupCatalogue)) push('info', 'info', `Địa điểm "${p.place}" chưa có trong danh mục: khi nhập tour sẽ thêm mới`)
    }
  })

  const quotes = [...new Set(tour.pickups.map((p) => p.priceQuote).filter(Boolean))].join(' ; ')
  const sources = pickupPriceSources(tour)
  // The quotes are compared with the price only when the tour has a single one.
  const levels = new Set(sources.flatMap((s) => (typeof s.adult === 'number' ? [s.adult] : [])))
  if (quotes && levels.size === 1) sources.push({ label: 'Câu trích trong file', adult: [...levels][0], text: quotes })
  for (const w of pickupPriceWarnings(points, sources)) {
    flags.push({ level: w.kind === 'mismatch' ? 'red' : 'yellow', kind: w.kind === 'mismatch' ? 'wrong' : 'check', tour: index, field: 'Giá theo điểm đón', message: w.message })
  }
  const amounts = points.some((p) => p.adjustType === 'SURCHARGE' || p.adjustType === 'DISCOUNT')
  if (amounts && tour.priceKind === 'PARTNER') {
    flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'Giá theo điểm đón', message: 'File là giá đối tác: phụ thu và mức giảm theo điểm đón giữ nguyên như file, không cộng lời. Kiểm tra có phù hợp để hiện cho khách' })
  }
}

function checkPercents(tour: AiTour, index: number, corpus: Corpus, flags: ImportFlag[]) {
  const entries = [
    ['trẻ em', tour.childPercent],
    ['em bé', tour.infantPercent],
  ] as const
  for (const [who, pct] of entries) {
    if (pct == null) continue
    const field = `Giá ${who} theo %`
    if (pct <= 0 || pct > 100) {
      flags.push({ level: 'red', tour: index, field, message: `Phần trăm ${who} ${pct}% bất thường` })
      continue
    }
    const state = verifyQuote(tour.percentQuote, corpus)
    if (state === 'missing') flags.push({ level: 'yellow', tour: index, field, message: `AI không trích câu chứa ${pct}%` })
    else if (state === 'not_found') flags.push({ level: 'red', tour: index, field, message: `Câu trích "${tour.percentQuote}" không có trong file` })
    else if (state === 'found' && !numbersInText(tour.percentQuote ?? '').includes(String(pct))) {
      flags.push({ level: 'red', tour: index, field, message: `Không thấy ${pct}% trong câu trích "${tour.percentQuote}"` })
    } else {
      flags.push({ level: 'info', tour: index, field, message: `Giá ${who} = ${pct}% giá người lớn, làm tròn lên hàng nghìn, tính cho từng ngày đi` })
    }
  }
}

// ---------------------------------------------------------------------------
// Owner rules for tour ghép (14/12/2026), applied by code

/** Added to every tour's child policy; the sentence lives in lib/group-tours/pricing. */
export { AGE_AT_DEPARTURE_RULE }

/** Child / infant price from a percentage of the adult price, rounded UP to 1.000đ (owner 14/12/2026). */
export { percentOf }

/** Only dates from today on are imported; the rest is reported once. */
export function dropPastDepartures(tour: AiTour, today: string): { tour: AiTour; dropped: string[] } {
  const dropped = tour.departures.filter((d) => ISO.test(d.departureDate) && d.departureDate < today).map((d) => d.departureDate)
  if (!dropped.length) return { tour, dropped }
  return { tour: { ...tour, departures: tour.departures.filter((d) => !dropped.includes(d.departureDate)) }, dropped }
}

const withPercent = (price: number | null | undefined, adult: number | null | undefined, percent: number | null | undefined) =>
  price == null && typeof adult === 'number' && percent != null && percent > 0 && percent <= 100 ? percentOf(adult, percent) : price

const withPercentNote = (note: string | null | undefined, percent: number | null | undefined) =>
  note && note.trim() ? note : percent != null && percent > 0 && percent <= 100 ? `${percent}% giá người lớn` : note

// ---------------------------------------------------------------------------
// AI tour → import tour

const validPercent = (value: number | null | undefined, min: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= 100 ? value : null

const tipAmount = (n: number | null | undefined) => (typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= 10_000_000 ? n : null)

/** Only a known code, and only when an amount is given; VND is the default so it is left out. */
function tipCurrencyOf(spec: NonNullable<AiTour['spec']>): string | null {
  const code = spec.tipCurrency?.trim().toUpperCase()
  const hasAmount = [spec.tipGuidePerDay, spec.tipDriverPerDay, spec.tipTotalPerDay].some((n) => tipAmount(n) !== null)
  return code && code !== 'VND' && hasAmount && (TIP_CURRENCIES as readonly string[]).includes(code) ? code : null
}

/** AI spec → tour spec: nulls and empty lists dropped; nothing left = no spec. */
function toSpec(spec: AiTour['spec']) {
  if (!spec) return null
  const out = stripNulls({
    hotels: spec.hotels.filter((h) => h.name.trim()).map((h) => ({ name: h.name.trim(), stars: h.stars && h.stars >= 1 && h.stars <= 5 ? h.stars : null, area: h.area })),
    mainMeals: spec.mainMeals,
    specialtyMeals: spec.specialtyMeals.map((m) => m.trim()).filter(Boolean),
    shoppingStops: spec.shoppingStops,
    shoppingNote: spec.shoppingNote?.trim() || null,
    freeSessions: spec.freeSessions,
    directFlight: spec.directFlight,
    tipNote: spec.tipNote?.trim() || null,
    tipMode: spec.tipMode ?? (spec.tipIncluded === true ? 'INCLUDED' : spec.tipIncluded === false ? 'REQUIRED' : null),
    tipGuidePerDay: tipAmount(spec.tipGuidePerDay),
    tipDriverPerDay: tipAmount(spec.tipDriverPerDay),
    tipTotalPerDay: tipAmount(spec.tipTotalPerDay),
    tipCurrency: tipCurrencyOf(spec),
    shoppingPlaces: (spec.shoppingPlaces ?? [])
      .filter((p) => p.name.trim())
      .slice(0, 20)
      .map((p) => ({ name: p.name.trim(), day: p.day && p.day >= 1 && p.day <= 60 ? p.day : null })),
    gifts: (spec.gifts ?? [])
      .filter((g) => g.title.trim())
      .slice(0, 10)
      .map((g) => ({ kind: g.kind, title: g.title.trim().slice(0, 120), text: g.text?.trim().slice(0, 400) || null, day: g.day && g.day >= 1 && g.day <= 60 ? g.day : null })),
  }) as Record<string, unknown>
  for (const key of ['hotels', 'specialtyMeals', 'shoppingPlaces', 'gifts']) if (Array.isArray(out[key]) && !(out[key] as unknown[]).length) delete out[key]
  return Object.keys(out).length ? out : null
}

function stripNulls<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripNulls) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null).map(([k, v]) => [k, stripNulls(v)])) as T
  }
  return value
}

function describeMarkup(rule: MarkupRule, amount: number) {
  if (rule.mode === 'none') return 'không cộng (giá file là giá bán)'
  return `+${amount.toLocaleString('vi-VN')}đ mỗi giá (${rule.mode === 'fixed' ? 'cố định' : 'theo số ngày'})`
}

export function toImportTour(tour: AiTour, options: CheckOptions): Record<string, unknown> {
  const amount = markupFor(options.markup, tour.durationDays)
  const span = tripSpanDays(tour.durationDays, tour.durationNights)
  const departures = tour.departures.map((d) => ({
    ...omit(d, ['dateQuote', 'priceQuote', 'yearAssumed']),
    // Owner rule: return = departure + (days − 1) when the file does not say.
    returnDate: d.returnDate || (ISO.test(d.departureDate) ? addDays(d.departureDate, span) : null),
    priceAdult: add(d.priceAdult, amount),
    priceChild: add(withPercent(d.priceChild, d.priceAdult, tour.childPercent), amount),
    priceChildNote: withPercentNote(d.priceChildNote, tour.childPercent),
    priceInfant: add(withPercent(d.priceInfant, d.priceAdult, tour.infantPercent), amount),
    priceInfantNote: withPercentNote(d.priceInfantNote, tour.infantPercent),
  }))
  const rec = tour.recurrence
  const recurrence = rec
    ? {
        ...omit(rec, ['quote', 'priceQuote']),
        priceAdult: add(rec.priceAdult, amount),
        priceChild: add(withPercent(rec.priceChild, rec.priceAdult, tour.childPercent), amount),
        priceChildNote: withPercentNote(rec.priceChildNote, tour.childPercent),
        priceInfant: add(withPercent(rec.priceInfant, rec.priceAdult, tour.infantPercent), amount),
        priceInfantNote: withPercentNote(rec.priceInfantNote, tour.infantPercent),
      }
    : null
  const childPolicy = tour.childPolicy.some((line) => foldAccents(line).includes('ngay khoi hanh')) ? tour.childPolicy : [...tour.childPolicy, AGE_AT_DEPARTURE_RULE]
  const priceOptions = tour.priceOptions.map((o) => ({ ...omit(o, ['priceQuote']), priceAdult: add(o.priceAdult, amount) }))
  const notes = [
    `Nhập bằng AI (${options.jobRef}) từ: ${options.fileNames.join(', ')}.`,
    `Loại giá trong file: ${tour.priceKind === 'PARTNER' ? 'giá đối tác' : 'giá khách lẻ'}. Cộng lời: ${describeMarkup(options.markup, amount)}.`,
    tour.supplierMentions.length ? `Nhà cung cấp trong file: ${tour.supplierMentions.join(', ')}.` : '',
    tour.uncertainties.length ? `AI chưa chắc: ${tour.uncertainties.join(' | ')}` : '',
  ].filter(Boolean)
  const rest = omit(tour, ['priceKind', 'supplierMentions', 'uncertainties', 'departures', 'recurrence', 'priceOptions', 'childPercent', 'infantPercent', 'percentQuote', 'spec', 'gallery', 'pickups'])
  return stripNulls({
    ...rest,
    // Kept on the tour too (migration 0052): the website prints the % rule; dates above already carry the prices.
    childPercent: validPercent(tour.childPercent, 1),
    infantPercent: validPercent(tour.infantPercent, 0),
    spec: toSpec(tour.spec),
    childPolicy,
    code: tour.code?.trim() || null,
    departures,
    recurrence,
    priceOptions,
    gallery: importGallery(tour),
    internalNote: notes.join('\n').slice(0, 4000),
    sourceRef: `AI Import · ${options.fileNames.join(', ')}`.slice(0, 300),
  })
}

export function findExisting(tour: { market: string; code?: string | null; name: string; slug?: string }, existing: ExistingTourRef[]): ExistingTourRef | null {
  const code = tour.code?.trim().toLowerCase()
  if (code) {
    const byCode = existing.find((e) => e.code?.toLowerCase() === code)
    if (byCode) return byCode
  }
  const slug = tour.slug ?? slugify(tour.name)
  return existing.find((e) => e.market === tour.market && e.slug === slug) ?? null
}

// ---------------------------------------------------------------------------

export function checkExtraction(extraction: AiExtraction, sources: SourceText[], existing: ExistingTourRef[], options: CheckOptions): CheckResult {
  const flags: ImportFlag[] = []
  const corpus = buildCorpus(sources)
  const textKinds = sources.filter((s) => s.text.trim().length > 0).length
  const quoteCheck: CheckResult['quoteCheck'] = textKinds === 0 ? 'none' : textKinds === sources.length ? 'text' : 'partial'
  if (quoteCheck === 'none') flags.push({ level: 'yellow', tour: null, field: 'File gốc', message: 'File là ảnh (hoặc PDF scan): máy không tự dò được câu trích, hãy đối chiếu giá và ngày bằng mắt với ảnh gốc' })
  if (quoteCheck === 'partial') flags.push({ level: 'info', tour: null, field: 'File gốc', message: 'Một số file là ảnh: câu trích từ ảnh cần đối chiếu bằng mắt' })
  if (extraction.tours.length === 0) flags.push({ level: 'red', tour: null, field: 'Kết quả', message: extraction.fileNote || 'AI không tìm thấy chương trình tour nào trong file' })
  else if (extraction.fileNote) flags.push({ level: 'info', tour: null, field: 'Ghi chú của AI', message: extraction.fileNote })

  const tours: ImportTour[] = []
  const rawTours: Record<string, unknown>[] = []
  const matches: TourMatch[] = []
  extraction.tours.forEach((original, index) => {
    // Owner rule 14/12/2026: only departures from today on are imported.
    const { tour, dropped } = dropPastDepartures(original, options.today)
    if (dropped.length) flags.push({ level: 'info', tour: index, field: 'Lịch khởi hành', message: `Đã bỏ ${dropped.length} ngày đã qua: ${dropped.join(', ')}` })
    checkPrices(tour, index, corpus, flags)
    checkPercents(tour, index, corpus, flags)
    checkDates(tour, index, options.today, flags)
    checkShape(tour, index, flags)
    checkGiftsAndMeals(tour, index, corpus, flags)
    checkPickups(tour, index, corpus, options, flags)
    if (options.source) checkAgainstSheet(tour, index, extraction.tours.length, options.source, options.today, flags)
    scanPublicText(tour, index, options.hiddenNames, options.source?.supplierNames ?? [], flags)
    tour.gallery?.forEach((img, i) => {
      if (!isLibraryImage(img.src)) flags.push({ level: 'red', kind: 'leak', tour: index, field: `Ảnh ${i + 1}`, message: 'Ảnh không lấy từ Thư viện ảnh: chọn lại trong Thư viện (hoặc tải ảnh lên Thư viện) rồi lưu' })
    })
    if (tour.priceKind === 'PARTNER' && options.markup.mode === 'none') {
      flags.push({ level: 'red', kind: 'leak', tour: index, field: 'Giá', message: 'File là giá đối tác nhưng chưa chọn mức cộng lời: chọn mức cộng rồi bấm "Tính lại"' })
    }
    const amount = markupFor(options.markup, tour.durationDays)
    if (amount > 0) flags.push({ level: 'info', tour: index, field: 'Giá', message: `Đã cộng ${amount.toLocaleString('vi-VN')}đ vào mọi giá người lớn, trẻ em, em bé và giá theo hạng (phụ thu phòng đơn giữ nguyên)` })

    const raw = toImportTour(tour, options)
    rawTours.push(raw)
    const parsed = importTourSchema.safeParse(raw)
    if (!parsed.success) {
      for (const issue of parsed.error.issues.slice(0, 10)) {
        flags.push({ level: 'red', tour: index, field: issue.path.join(' › ') || 'tour', message: issue.message })
      }
    } else {
      tours.push(parsed.data)
    }
    const match = findExisting(tour, existing)
    matches.push({ index, existing: match })
    if (match?.status === 'PUBLISHED') {
      flags.push({ level: 'info', tour: index, field: 'Tour đã có', message: `Trùng tour đang hiển thị "${match.name}": tour đó KHÔNG bị sửa, sẽ tạo một bản nháp mới để so sánh` })
    } else if (match) {
      flags.push({ level: 'info', tour: index, field: 'Tour đã có', message: `Trùng bản nháp "${match.name}": nhập sẽ cập nhật bản nháp đó (ngày khởi hành được gộp)` })
    }
  })
  return { file: { format: GROUP_TOUR_IMPORT_FORMAT, tours }, rawTours, flags, matches, quoteCheck }
}

export function countFlags(flags: ImportFlag[]) {
  return {
    red: flags.filter((f) => f.level === 'red').length,
    yellow: flags.filter((f) => f.level === 'yellow').length,
    info: flags.filter((f) => f.level === 'info').length,
  }
}
