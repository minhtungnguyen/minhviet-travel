import type { TourCardModel } from '@/lib/group-tours/derive'
import { SAMPLE_PROGRAM_REGIONS, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'

/**
 * Finds which places an article is about and which tours go there. Pure and
 * tested. Like a bookshop putting the travel guide next to the novel set in
 * the same town: right town or nothing, never "somewhere nearby" (owner
 * 22/12/2026, same rule as the cover photos).
 */

/** Departure cities: named in most of our articles without being what they are about. */
const HOME_PLACES = new Set(['hải phòng', 'hà nội', 'tp.hcm', 'tp hcm', 'hồ chí minh', 'sài gòn', 'cát bi', 'nội bài'])
/** Capitalised words in itinerary titles that are not places, or are chains found in several places. */
const NOT_PLACES = new Set(['gala dinner', 'team building', 'vinwonders', 'sun world', 'grand world', 'fantasy park', 'mini beach', 'happy land', 'viện hải dương học', 'việt nam', 'gạc ma', 'chu văn an', 'đá trắng'])
/** Different spellings of one place. */
const SPELLINGS: Record<string, string[]> = {
  sapa: ['sapa', 'sa pa'],
  'hong kong': ['hong kong', 'hồng kông', 'hongkong', 'hương cảng'],
  'thâm quyến': ['thâm quyến', 'thẩm quyến'],
  'ma cao': ['ma cao', 'macau', 'macao'],
  'mã pí lèng': ['mã pí lèng', 'mã pì lèng', 'mã pỉ lèng'],
  'núi phú sĩ': ['núi phú sĩ', 'phú sĩ'],
  // One-syllable names are also ordinary words or parts of other names (Mỹ Khê, ý nghĩa, anh em): only with a word before.
  ...Object.fromEntries(['mỹ', 'ý', 'nga', 'pháp', 'đức', 'anh', 'úc', 'lào'].map((n) => [n, ['nước', 'du lịch', 'tour', 'visa', 'thị thực', 'đi'].map((w) => `${w} ${n}`)])),
}
SPELLINGS['mỹ'].push('hoa kỳ')
const SPELLING_KEY = new Map(Object.entries(SPELLINGS).flatMap(([key, forms]) => forms.map((f) => [f, key])))

/** "Vịnh Lan Hạ" and "Lan Hạ" are one place. */
const GENERIC_PREFIX = /^(?:Combo|[Vv]ịnh|[Qq]uần đảo|[Bb]án đảo|[Đđ]ảo|[Đđ]èo|[Tt]hác|[Hh]ồ|[Pp]hố cổ|[Cc]ố đô|[Kk]inh thành|[Đđ]ại [Nn]ội|TP\.?|[Ll]àng cổ|[Vv]ườn quốc gia|[Rr]ừng quốc gia|[Dd]u thuyền [Vv]ịnh)\s+(?=\p{Lu})/u

const tidy = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim()

export function placeLabel(raw: string): string {
  const label = tidy(raw)
  return tidy(label.replace(GENERIC_PREFIX, '')) || label
}

export function placeKey(raw: string): string {
  const key = placeLabel(raw).toLowerCase()
  return SPELLING_KEY.get(key) ?? key
}

/** Place names inside a free title: "Ngày 1: Hà Nội ✈ Pleiku – Măng Đen" → Pleiku, Măng Đen. */
function namesInTitle(title: string): string[] {
  return tidy(title)
    .split(/\s*[–—✈,&:→/]\s*|\s+-\s+/u)
    .map((p) => tidy(p.replace(/\s*\d+\s*(N\s*\d+\s*Đ|ngày).*$/iu, '')))
    .map(placeLabel)
    .filter((p) => p.length >= 3 && p.split(' ').length <= 4 && p.split(' ').every((w) => /^\p{Lu}/u.test(w)))
}

export type Place = { key: string; label: string; /** A whole foreign country: used only when no exact place is named. */ broad: boolean }
export type TourEntry<T> = { item: T; places: Place[] }

const place = (label: string, broad = false): Place => ({ key: placeKey(label), label: placeLabel(label), broad })
const uniquePlaces = (list: Place[]) => [...new Map(list.filter((p) => p.key && !NOT_PLACES.has(p.key)).map((p) => [p.key, p])).values()]

export function groupTourPlaces(t: Pick<TourCardModel, 'market' | 'name' | 'countries' | 'destinations'>): Place[] {
  const abroad = t.market === 'INTERNATIONAL'
  return uniquePlaces([
    ...namesInTitle(t.name.split(':')[0]).map((n) => place(n)),
    // After the name: a country stays "broad" even when the tour name repeats it…
    ...t.countries.map((n) => place(n, abroad)),
    // …unless it is listed as a stop too (Hong Kong, Singapore).
    ...t.destinations.map((n) => place(n)),
  ]).filter((p) => !HOME_PLACES.has(p.key))
}

export function programPlaces(p: Pick<SampleProgram, 'title' | 'route' | 'region' | 'itinerary'>): Place[] {
  const home = p.region === SAMPLE_PROGRAM_REGIONS[0]
  const all = uniquePlaces([p.title, p.route, ...p.itinerary.map((d) => d.title)].flatMap(namesInTitle).map((n) => place(n)))
  // Hải Phòng is the place itself for local programmes, only the starting point for the others.
  return all.filter((x) => !HOME_PLACES.has(x.key) || (home && x.key === 'hải phòng'))
}

// ---------------------------------------------------------------------------
// Article → places

export type ArticleText = { title: string; excerpt?: string | null; categorySlug?: string | null; /** Set when the category is a child ("hai-phong"). */ parentCategorySlug?: string | null; body: string }

const formsOf = (key: string) => SPELLINGS[key] ?? [key]
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')

function positions(text: string, key: string): number[] {
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${formsOf(key).map(escape).join('|')})(?![\\p{L}\\p{N}])`, 'gu')
  return [...text.matchAll(re)].map((m) => m.index)
}

/** Places named in `text`, in reading order; `min` = mentions needed. */
function placesIn(text: string, known: Place[], min = 1): Place[] {
  const hay = tidy(text).toLowerCase()
  return known
    .map((p) => ({ p, at: positions(hay, p.key) }))
    .filter((x) => x.at.length >= min)
    .sort((a, b) => (min > 1 ? b.at.length - a.at.length : 0) || a.at[0] - b.at[0] || b.p.key.length - a.p.key.length)
    .map((x) => x.p)
}

/** Bad news about a place is not the moment to offer a tour there. */
const SAD_NEWS = /(?<![\p{L}])(tai nạn|tử vong|thiệt mạng|thương vong|mất tích|thiên tai|bão|lũ|lụt|sạt lở|động đất|sóng thần|cháy|chìm|dịch bệnh|lừa đảo|khủng bố|biểu tình)(?![\p{L}])/iu

/** Exact places win over the country they are in. */
const exactFirst = (list: Place[]) => (list.some((p) => !p.broad) ? list.filter((p) => !p.broad) : list)

/** Body-only mentions count from this many. */
const BODY_MENTIONS = 3
const MAX_PLACES = 3

/**
 * The title decides; then the summary; then, for travel stories only, the
 * places the text keeps coming back to. No clear place → [] and no block.
 */
export function articlePlaces(article: ArticleText, known: Place[]): Place[] {
  if (SAD_NEWS.test(tidy(article.title))) return []
  const away = known.filter((p) => !HOME_PLACES.has(p.key))
  for (const text of [article.title, article.excerpt ?? '']) {
    const found = exactFirst(placesIn(text, away))
    if (found.length) return found.slice(0, MAX_PLACES)
  }
  const travel = article.categorySlug === 'du-lich-viet-nam' || article.categorySlug === 'du-lich-quoc-te'
  const aboutHaiPhong = article.categorySlug === 'hai-phong' || article.parentCategorySlug === 'hai-phong'
  if (!travel && !aboutHaiPhong) return []
  // "Rừng ngập mặn Hải Phòng" is about Hải Phòng; "khởi hành từ Hải Phòng" is not.
  const title = tidy(article.title).toLowerCase().replace(/(từ|tại)\s+hải phòng/gu, ' ')
  const haiPhong = known.filter((p) => p.key === 'hải phòng')
  if (aboutHaiPhong) return haiPhong
  const home = placesIn(title, haiPhong)
  if (home.length) return home
  return exactFirst(placesIn(article.body, away, BODY_MENTIONS)).slice(0, MAX_PLACES)
}

// ---------------------------------------------------------------------------
// Places → tours

function rank<T>(entries: TourEntry<T>[], places: Place[]): T[] {
  return entries
    .map((e, order) => ({ e, order, first: places.findIndex((p) => e.places.some((x) => x.key === p.key)), hits: places.filter((p) => e.places.some((x) => x.key === p.key)).length }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.first - b.first || a.order - b.order)
    .map((x) => x.e.item)
}

export type RelatedTours<G, P> = { places: Place[]; tours: G[]; programs: P[]; showCustom: boolean }

/**
 * At most `limit` cards: scheduled tours first, one seat kept for a group
 * programme when there is one, the "thiết kế riêng" card if a seat is left.
 */
export function relatedTours<G, P>(input: { article: ArticleText; tours: TourEntry<G>[]; programs: TourEntry<P>[]; extraPlaces: string[]; limit: number; customCard: boolean }): RelatedTours<G, P> | null {
  const { limit } = input
  const listed = [...input.extraPlaces.map((n) => place(n)), ...input.programs.flatMap((e) => e.places), ...input.tours.flatMap((e) => e.places)]
  // Same place from several tours: "exact" wins over "broad" (the last one is kept).
  const known = uniquePlaces([...listed.filter((p) => p.broad), ...listed.filter((p) => !p.broad)])
  const places = articlePlaces(input.article, known)
  if (places.length === 0) return null
  const allTours = rank(input.tours, places)
  const allPrograms = rank(input.programs, places)
  const tours = allTours.slice(0, allPrograms.length && limit > 1 ? limit - 1 : limit)
  const programs = allPrograms.slice(0, limit - tours.length)
  const showCustom = input.customCard && tours.length + programs.length < limit
  if (!tours.length && !programs.length && !showCustom) return null
  return { places, tours, programs, showCustom }
}

/** "Măng Đen", "Quảng Châu và Nam Ninh". */
export function placeNames(places: Place[]): string {
  const names = places.map((p) => p.label)
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} và ${names[names.length - 1]}`
}
