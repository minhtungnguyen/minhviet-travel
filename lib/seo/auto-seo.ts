/**
 * Tự sinh "Tiêu đề SEO" và "Mô tả SEO" cho từng loại nội dung (owner
 * 20/12/2026, Hướng A: công thức, không dùng AI).
 *
 * - Ô nào biên tập viên nhập tay thì giữ nguyên; ô trống mới tự sinh.
 * - Tiêu đề: "Tên (+ loại + địa điểm) | Minh Việt Travel", ≤ 60 ký tự.
 * - Mô tả: ~150, ≤ 160 ký tự, chỉ ghép câu có sẵn trong nội dung (thông số,
 *   tóm tắt, đoạn đầu), kết bằng "Minh Việt Travel – minhviettravel.com".
 *   Khách sạn, du thuyền, combo, vé vui chơi không hiện giá trên web nên câu
 *   có giá bị bỏ.
 *
 * Pure functions with no server imports: the public pages and the Admin
 * forms call the same builders, so the preview under an empty field is
 * exactly what Google will get.
 */
import { composeMetaDescription, composeSeoTitle, containsAllWords, foldText } from './meta-text'

export type AutoSeo = { title: string; description: string }

/** Manual text wins; an empty field (or only spaces) uses the auto text. */
export function pickSeo(manual: { title?: string | null; description?: string | null }, auto: AutoSeo): AutoSeo & { titleIsAuto: boolean; descriptionIsAuto: boolean } {
  const title = manual.title?.trim()
  const description = manual.description?.trim()
  return {
    title: title || auto.title,
    description: description || auto.description,
    titleIsAuto: !title,
    descriptionIsAuto: !description,
  }
}

/** A type or place only when the name doesn't already say it (whole phrase, marks ignored). */
function newPart(name: string, part: string | null | undefined): string {
  const p = part?.trim() ?? ''
  return p && !containsAllWords(name, p) ? p : ''
}

/* ------------------------------- Tour ghép ------------------------------ */

export type GroupTourSeoInput = {
  name: string
  summary?: string | null
  durationDays?: number | null
  durationNights?: number | null
  departureCities?: string[]
  countries?: string[]
  destinations?: string[]
  highlights?: string[]
  /** Departs every week / every day (recurrence set). */
  repeats?: 'DAILY' | 'WEEKLY' | null
}

export function durationLabel(days?: number | null, nights?: number | null): string {
  if (!days) return ''
  return `${days}N${nights ?? Math.max(days - 1, 0)}Đ`
}

export function groupTourAutoSeo(t: GroupTourSeoInput): AutoSeo {
  const dur = durationLabel(t.durationDays, t.durationNights)
  const nameHasDuration = /\d+\s*N\s*\d+\s*Đ|\d+\s*ngày/iu.test(t.name)
  const place = t.countries?.[0] ?? t.destinations?.[0]
  const title = composeSeoTitle(t.name, {
    prefix: 'Tour',
    qualifiers: nameHasDuration ? [place] : [dur, place],
  })
  const cities = (t.departureCities ?? []).filter(Boolean)
  const facts = [
    t.durationDays ? `Tour ${t.durationDays} ngày ${t.durationNights ?? Math.max(t.durationDays - 1, 0)} đêm` : '',
    cities.length ? `khởi hành từ ${cities.join(', ')}` : '',
    t.repeats === 'WEEKLY' ? 'lịch đi hằng tuần' : t.repeats === 'DAILY' ? 'khởi hành hằng ngày' : '',
  ].filter(Boolean)
  const factSentence = facts.length ? `${facts.join(', ')}.` : ''
  return {
    title,
    // Tour prices change with each date: never in the snippet.
    description: composeMetaDescription([factSentence, t.summary, ...(t.highlights ?? []).slice(0, 2)], { noMoney: true }),
  }
}

/* ------------------------ Khách sạn & Du thuyền ------------------------- */

export type ShowroomSeoInput = {
  kind: 'HOTEL' | 'CRUISE'
  name: string
  summary?: string | null
  tagline?: string | null
  classLabel?: string | null
  /** Hotels: "Resort", "Khách sạn"... from the spec card. */
  propertyTypeLabel?: string | null
  starRating?: number | null
  areaName?: string | null
  address?: string | null
  departure?: string | null
}

const UNVERIFIED_CLASS = /chưa xác minh|chua xac minh/i

export function showroomAutoSeo(i: ShowroomSeoInput): AutoSeo {
  const classLabel = i.classLabel && !UNVERIFIED_CLASS.test(i.classLabel) ? i.classLabel : ''
  const starred = i.propertyTypeLabel && i.starRating ? `${i.propertyTypeLabel} ${i.starRating} sao` : ''
  const fromName = i.kind === 'CRUISE' ? 'Du thuyền' : /resort/i.test(i.name) ? 'Resort' : /homestay/i.test(i.name) ? 'Homestay' : 'Khách sạn'
  const type = classLabel || starred || i.propertyTypeLabel || fromName
  // Short type word ("Resort", "Du thuyền") when the full label doesn't fit.
  const shortType = type.replace(/\s*\d\s*sao\b.*$/iu, '').trim() || fromName
  const area = newPart(i.name, i.areaName)
  const t = newPart(i.name, type)
  const st = newPart(i.name, shortType)
  const qualifiers = [`${t} ${area}`, `${st} ${area}`, area, t, st].map((q) => q.trim())
  const title = composeSeoTitle(i.name, { qualifiers })
  const where = i.kind === 'CRUISE' ? (i.departure ? `Khởi hành từ ${i.departure}` : '') : i.address ? `Địa chỉ: ${i.address}` : ''
  return {
    title,
    // The showroom never shows prices (thread decision 29/11/2026).
    description: composeMetaDescription([i.summary, i.tagline, where], { noMoney: true }),
  }
}

/* ---------------------------- Combo, vé vui chơi ---------------------------- */

export type ShowroomProductSeoInput = {
  kind: 'combo' | 've-vui-choi'
  title: string
  summary?: string | null
  destinationName?: string | null
  badge?: string | null
  highlights?: string[]
}

export function showroomProductAutoSeo(p: ShowroomProductSeoInput): AutoSeo {
  const type = p.kind === 'combo' ? 'Combo' : 'Vé vui chơi'
  const dest = newPart(p.title, p.destinationName)
  const t = newPart(p.title, type)
  const qualifiers = [`${t} ${dest}`, dest, t].map((q) => q.trim())
  return {
    title: composeSeoTitle(p.title, { qualifiers }),
    description: composeMetaDescription([p.summary, ...(p.highlights ?? []).slice(0, 3)], { noMoney: true }),
  }
}

/* -------------------------- Bài viết, Ưu đãi --------------------------- */

export type ArticleSeoInput = {
  title: string
  excerpt?: string | null
  /** Text of the first paragraphs of the body, used when the excerpt is short. */
  firstParagraphs?: string[]
}

export function articleAutoSeo(a: ArticleSeoInput): AutoSeo {
  return {
    title: composeSeoTitle(a.title),
    description: composeMetaDescription([a.excerpt, ...(a.firstParagraphs ?? [])]),
  }
}

export type DealSeoInput = ArticleSeoInput & {
  /** Partner or supplier name shown on the deal card. */
  partnerName?: string | null
  /** "dd/mm/yyyy" end of the offer, when known. */
  endsOn?: string | null
  /** "Khởi hành 01/12/2026 – 28/02/2027" as typed on the deal. */
  travelPeriod?: string | null
}

/** ISO timestamp → "dd/mm/yyyy" in Vietnam time. */
export function vnDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)
}

export function dealAutoSeo(d: DealSeoInput): AutoSeo {
  const isDeal = /uu dai|khuyen mai|giam gia|giam \d/.test(foldText(d.title))
  return {
    title: composeSeoTitle(d.title, { qualifiers: isDeal ? [] : ['Ưu đãi'] }),
    description: composeMetaDescription([d.excerpt, d.travelPeriod, d.endsOn ? `Hạn đặt đến ${d.endsOn}` : '', ...(d.firstParagraphs ?? [])]),
  }
}

/** First paragraphs of an article body (paragraph blocks only), for descriptions. */
export function bodyLeadParagraphs(body: readonly unknown[] | null | undefined, count = 2): string[] {
  const out: string[] = []
  for (const block of body ?? []) {
    const b = block as { type?: string; text?: unknown }
    if (b?.type === 'paragraph' && typeof b.text === 'string' && b.text.trim()) out.push(b.text)
    if (out.length >= count) break
  }
  return out
}

/* ------------------------------ Mappers ------------------------------ */

/** The fields of a tour that the formula reads (works for saved tours and Admin form values). */
export function groupTourSeoInput(t: {
  name: string
  summary?: string | null
  durationDays?: number | null
  durationNights?: number | null
  departureCities?: string[]
  countries?: string[]
  destinations?: string[]
  highlights?: string[]
  recurrence?: { pattern?: 'DAILY' | 'WEEKLY' | null } | null
}): GroupTourSeoInput {
  return {
    name: t.name,
    summary: t.summary,
    durationDays: t.durationDays,
    durationNights: t.durationNights,
    departureCities: t.departureCities,
    countries: t.countries,
    destinations: t.destinations,
    highlights: t.highlights,
    repeats: t.recurrence?.pattern ?? null,
  }
}

const PROPERTY_LABELS: Record<string, string> = {
  HOTEL: 'Khách sạn',
  RESORT: 'Resort',
  BUNGALOW: 'Bungalow',
  HOMESTAY: 'Homestay',
  VILLA: 'Biệt thự',
  APARTMENT: 'Căn hộ',
}

/** The fields of a cruise/hotel that the formula reads. */
export function showroomSeoInput(
  item: {
    kind: 'HOTEL' | 'CRUISE'
    name: string
    summary?: string | null
    tagline?: string | null
    classLabel?: string | null
    propertyType?: string | null
    starRating?: number | null
    starBasis?: string | null
    location?: { address?: string | null; departure?: string | null } | null
  },
  areaName?: string | null,
): ShowroomSeoInput {
  return {
    kind: item.kind,
    name: item.name,
    summary: item.summary,
    tagline: item.tagline,
    classLabel: item.classLabel,
    propertyTypeLabel: item.propertyType ? PROPERTY_LABELS[item.propertyType] ?? null : null,
    // Stars only when not marked "chưa xác minh".
    starRating: item.starBasis === 'UNVERIFIED' ? null : item.starRating,
    areaName,
    address: item.location?.address,
    departure: item.location?.departure,
  }
}
