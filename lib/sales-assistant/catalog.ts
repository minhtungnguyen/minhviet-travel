import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import type { ShowroomArea, ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'
import type { Combo } from '@/lib/scheduled-combos/schema'
import { addDays, durationLabel, effectiveStatus, formatDate, recurrenceLabel, recurringDates, returnDateOf, tourHref, upcomingDepartures } from '@/lib/group-tours/derive'
import { ageBands, effectiveKidPrices } from '@/lib/group-tours/pricing'
import type { WithSeatAsks } from '@/lib/supplier-sheets/seats'
import { mainMealsOf } from '@/lib/group-tours/meals'
import { adultBand, bookableDepartures, comboHref, nightsOf } from '@/lib/scheduled-combos/derive'
import { fold } from '@/lib/leads/admin-leads'
import { guestCount, SINGLE_ROOM, type Candidate, type Need, type Offer, type PriceLine, type ProductKind } from '@/lib/sales-assistant/model'

/**
 * The search is done by CODE, on what the public website sells right now: the
 * AI only sees the few products picked here, so it cannot offer a tour that
 * does not exist. Pure; callers pass the data and today's date.
 *
 * Only fields named below are read. Supplier, cost and internal notes are not
 * among them, so they can never end up in a message.
 */
export type CatalogEntry = {
  ref: string
  kind: ProductKind
  name: string
  path: string
  pdfPath: string | null
  /** Folded words to match a place against. */
  places: string[]
  /** Names shown to the AI so it answers in our own words. */
  placeNames: string[]
  departureCities: string[]
  days: number | null
  duration: string
  facts: string[]
  offers: (need: Need, today: string) => Offer[]
}

/**
 * Cities our customers set off from. "Hà Nội – Kuala Lumpur" is not a trip to
 * Hà Nội, so in a name or a route these words are no destination. A tour that
 * does visit one of them says so in its own destinations.
 */
const START_CITIES = ['ha noi', 'hai phong', 'tp ho chi minh', 'thanh pho ho chi minh', 'ho chi minh', 'tp hcm', 'hcm', 'sai gon']
const wordsOf = (text: string) => ` ${fold(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
const withoutStartCities = (text: string, departureCity = '') => [...START_CITIES.map((c) => ` ${c} `), wordsOf(departureCity)].reduce((t, city) => (city.trim() ? t.replaceAll(city, ' | ') : t), wordsOf(text))

const uniq = (list: (string | undefined | null)[]) => [...new Set(list.map((v) => v?.trim() ?? '').filter(Boolean))]
const cut = (v: string, max: number) => (v.length > max ? `${v.slice(0, max - 1).trimEnd()}…` : v)
/** Dates to look at when the customer gave none. */
const DEFAULT_HORIZON = 180
/** A trip leaving today is too late to offer: the earliest date is tomorrow. */
const windowOf = (need: Need, today: string) => {
  const first = addDays(today, 1)
  const from = need.dateFrom && need.dateFrom > first ? need.dateFrom : first
  const to = need.dateTo && need.dateTo >= from ? need.dateTo : need.dateFrom && need.dateFrom >= today ? addDays(need.dateFrom, 14) : addDays(today, DEFAULT_HORIZON)
  return { from, to }
}

/** Dates inside the wish first; when there are none, the nearest ones. At most `limit`, in date order. */
function nearest<T extends { date: string }>(dates: T[], need: Need, today: string, limit = 4): T[] {
  const { from, to } = windowOf(need, today)
  const inside = dates.filter((d) => d.date >= from && d.date <= to)
  if (inside.length) return inside.slice(0, limit)
  const gap = (d: string) => Math.abs(Date.parse(d) - Date.parse(d < from ? from : to))
  return [...dates].sort((a, b) => gap(a.date) - gap(b.date)).slice(0, 2).sort((a, b) => a.date.localeCompare(b.date))
}

/** The supplier shows no seats: staff must ask before anyone says there is room (owner 31/12/2026). */
export const ASK_NOTE = 'Chưa biết còn chỗ, phải kiểm tra trước khi báo khách'

function tourOffer(tour: GroupTour, need: Need, id: string, date: string | null, returnDate: string | null, price: { priceAdult?: number; priceChild?: number; priceInfant?: number; singleSupplement?: number }, note: string): Offer {
  const adult = price.priceAdult || undefined
  const kids = effectiveKidPrices(tour, price)
  const { infantUnder, childUnder } = ageBands(tour)
  const prices: PriceLine[] = []
  if (adult) prices.push({ label: 'người lớn', amount: adult })
  else for (const o of tour.priceOptions) if (o.priceAdult) prices.push({ label: `người lớn, ${o.label}`, amount: o.priceAdult })
  if (kids.child) prices.push({ label: `trẻ em từ ${infantUnder} đến dưới ${childUnder} tuổi`, amount: kids.child })
  if (kids.infant) prices.push({ label: `em bé dưới ${infantUnder} tuổi`, amount: kids.infant })
  if (price.singleSupplement) prices.push({ label: SINGLE_ROOM, amount: price.singleSupplement })

  let total: Offer['total'] = null
  if (adult && need.adults) {
    const each = need.childAges.map((age) => (age === null ? undefined : age < infantUnder ? kids.infant : age < childUnder ? kids.child : adult))
    if (each.every((v) => v !== undefined)) {
      total = {
        label: `${need.adults} người lớn${each.length ? `, ${each.length} trẻ em` : ''}`,
        amount: adult * need.adults + each.reduce<number>((n, v) => n + (v ?? 0), 0),
      }
    }
  }
  const adults = prices.filter((p) => p.label.startsWith('người lớn')).map((p) => p.amount)
  return { id, date, returnDate, prices, from: adults.length ? Math.min(...adults) : null, total, note, ...(note.startsWith(ASK_NOTE) && { ask: true }) }
}

export function tourEntry(tour: GroupTour & WithSeatAsks): CatalogEntry {
  const ref = `group_tour:${tour.slug}`
  const rec = tour.recurrence
  const stars = tour.hotelStarsMin ? `Khách sạn ${tour.hotelStarsMin}${tour.hotelStarsMax && tour.hotelStarsMax !== tour.hotelStarsMin ? `–${tour.hotelStarsMax}` : ''} sao` : undefined
  const meals = mainMealsOf(tour)
  return {
    ref,
    kind: 'group_tour',
    name: tour.name,
    path: tourHref(tour),
    pdfPath: `${tourHref(tour)}/chuong-trinh-tour`,
    places: uniq([...[tour.name, tour.route ?? ''].map((t) => withoutStartCities(t)), ...[tour.region ?? '', ...tour.countries, ...tour.destinations].map(fold)]),
    placeNames: uniq([...tour.countries, ...tour.destinations]),
    departureCities: tour.departureCities,
    days: tour.durationDays,
    duration: durationLabel(tour.durationDays, tour.durationNights),
    facts: uniq([
      tour.route && `Hành trình: ${tour.route}`,
      rec && recurrenceLabel(rec),
      tour.carrier && `Hãng: ${tour.carrier}`,
      stars,
      meals !== undefined ? `${meals} bữa chính` : null,
      tour.spec?.shoppingStops === 0 ? 'Không ghé điểm mua sắm' : tour.spec?.shoppingStops ? `${tour.spec.shoppingStops} điểm mua sắm` : null,
      ...tour.highlights.slice(0, 5).map((h) => cut(h, 160)),
    ]),
    offers(need, today) {
      const dated = upcomingDepartures(tour.departures, addDays(today, 1)).map((d) => {
        const status = effectiveStatus(d)
        return { date: d.departureDate, full: status === 'FULL', offer: tourOffer(tour, need, `${ref}@${d.departureDate}`, d.departureDate, returnDateOf(d, tour.durationDays, tour.durationNights), d, uniq([d.askSeats ? ASK_NOTE : status === 'LIMITED' ? 'Sắp hết chỗ' : null, d.note]).join('. ')) }
      })
      const own = new Set(dated.map((d) => d.date))
      const { from, to } = windowOf(need, today)
      const repeating = rec
        ? recurringDates(rec, from, Math.min(366, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)), 4)
            .filter((date) => !own.has(date) && tour.seatAnswers?.[date] !== 'FULL')
            .map((date) => ({ date, full: false, offer: tourOffer(tour, need, `${ref}@${date}`, date, returnDateOf({ departureDate: date }, tour.durationDays, tour.durationNights), rec, uniq([tour.askSeats && !tour.seatAnswers?.[date] ? ASK_NOTE : null, rec.note]).join('. ')) }))
        : []
      const open = [...dated.filter((d) => !d.full), ...repeating].sort((a, b) => a.date.localeCompare(b.date))
      const picked = nearest(open, need, today).map((d) => d.offer)
      // A tour with a price list but no date on the web is still worth offering.
      return picked.length || dated.length ? picked : [tourOffer(tour, need, `${ref}@`, null, null, rec ?? {}, uniq([tour.askSeats ? ASK_NOTE : null, rec?.note]).join('. '))]
    },
  }
}

export function showroomEntry(item: ShowroomItem, area: ShowroomArea | undefined): CatalogEntry {
  const kind: ProductKind = item.kind === 'HOTEL' ? 'hotel' : 'cruise'
  const ref = `${kind}:${item.slug}`
  return {
    ref,
    kind,
    name: item.name,
    path: `/${kind === 'hotel' ? 'hotels' : 'cruises'}/${item.slug}`,
    pdfPath: null,
    places: uniq([item.name, area?.name, area?.region, item.location.address]).map(fold),
    placeNames: uniq([area?.name]),
    departureCities: [],
    days: null,
    duration: item.classLabel ?? '',
    facts: uniq([area && `Khu vực: ${area.name}`, item.tagline, cut(item.summary, 300), ...item.facts.slice(0, 5).map((f) => `${f.label}: ${f.value}`), item.amenities.length ? `Tiện ích: ${item.amenities.slice(0, 8).join(', ')}` : null]),
    offers: () => [{ id: `${ref}@`, date: null, returnDate: null, prices: [], from: null, total: null, note: '' }],
  }
}

export function comboEntry(combo: Combo): CatalogEntry {
  const ref = `combo:${combo.slug}`
  const adult = adultBand(combo.ageBands)
  return {
    ref,
    kind: 'combo',
    name: combo.name,
    path: comboHref(combo.slug),
    pdfPath: null,
    places: uniq([withoutStartCities(combo.name, combo.departureCity), fold(combo.destination)]),
    placeNames: uniq([combo.destination]),
    departureCities: uniq([combo.departureCity]),
    days: null,
    duration: '',
    facts: uniq([cut(combo.summary, 300), combo.carrier && `Hãng: ${combo.carrier}`, ...combo.highlights.slice(0, 4), combo.includes.length ? `Gồm: ${cut(combo.includes.slice(0, 5).join('; '), 300)}` : null]),
    offers(need, today) {
      if (!adult) return []
      const wanted = need.days ? [need.days - 1, need.days] : null
      const dates = bookableDepartures(combo, today)
        .filter((d) => d.availability !== 'FULL' && (!wanted || wanted.includes(nightsOf(d))))
        .flatMap((d) => {
          const prices = combo.priceClasses.flatMap((c) => combo.ageBands.flatMap((b): PriceLine[] => (d.prices[c.key]?.[b.key] ? [{ label: `${b.label}, ${c.label}`, amount: d.prices[c.key][b.key] }] : [])))
          const adults = combo.priceClasses.flatMap((c) => d.prices[c.key]?.[adult.key] ?? [])
          if (!adults.length) return []
          const times = d.outboundTime ? `Bay ${d.outboundCode} ${d.outboundTime}` : ''
          const offer: Offer = { id: `${ref}@${d.id}`, date: d.departureDate, returnDate: d.returnDate, prices, from: Math.min(...adults), total: null, note: uniq([d.availability === 'LIMITED' ? 'Sắp hết chỗ' : null, times]).join('. ') }
          return [{ date: d.departureDate, offer }]
        })
      // Several flights a day: keep the cheapest of each date.
      const perDay = new Map<string, { date: string; offer: Offer }>()
      for (const d of dates) if (!perDay.has(d.date) || d.offer.from! < perDay.get(d.date)!.offer.from!) perDay.set(d.date, d)
      return nearest([...perDay.values()], need, today).map((d) => d.offer)
    },
  }
}

/** Place names the AI should answer with, so "Tàu" and "Trung Quốc" land on the same word. */
export const placeVocabulary = (entries: CatalogEntry[]) => uniq(entries.flatMap((e) => e.placeNames)).sort((a, b) => a.localeCompare(b, 'vi'))
export const cityVocabulary = (entries: CatalogEntry[]) => uniq(entries.flatMap((e) => e.departureCities)).sort((a, b) => a.localeCompare(b, 'vi'))

const hasWord = (haystack: string, needle: string) => ` ${haystack.replace(/[^\p{L}\p{N}]+/gu, ' ')} `.includes(` ${needle.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `)
const matchesPlace = (entry: CatalogEntry, places: string[]) => places.filter((p) => entry.places.some((have) => hasWord(have, p))).length

export type SearchResult = { candidates: Candidate[]; nothingFits: boolean }

/**
 * Products worth showing for this need, best first. `nothingFits` = no product
 * at the place asked for; then only the same area counts, and an empty list is
 * a fair answer: an unrelated tour is worse than none.
 */
export function findProducts(entries: CatalogEntry[], need: Need, today: string, limit = 10): SearchResult {
  if (need.flightOnly) return { nothingFits: false, candidates: [] }
  const places = need.destinations.map(fold).filter(Boolean)
  const atPlace = places.length ? entries.filter((e) => matchesPlace(e, places) > 0) : entries
  const ofKind = (list: CatalogEntry[]) => (need.kinds.length ? list.filter((e) => need.kinds.includes(e.kind)) : list)
  // The place matters more than the kind of product: "khách sạn Trung Quốc" still shows our tours there.
  const pool = ofKind(atPlace).length ? ofKind(atPlace) : atPlace
  const nothingFits = places.length > 0 && pool.length === 0
  const near = nothingFits ? need.nearby.map(fold).filter(Boolean) : []
  const { from, to } = windowOf(need, today)
  const city = need.departureCity ? fold(need.departureCity) : ''

  const scored = (nothingFits ? ofKind(entries.filter((e) => matchesPlace(e, near) > 0)) : pool).flatMap((e) => {
    const offers = e.offers(need, today)
    if (!offers.length) return []
    const mismatches: string[] = []
    let score = matchesPlace(e, places) * 40
    if (nothingFits) mismatches.push('Khác điểm khách hỏi')
    if (need.kinds.length && !need.kinds.includes(e.kind)) mismatches.push('Khác loại dịch vụ khách hỏi')
    const dated = offers.filter((o) => o.date)
    if ((need.dateFrom || need.dateTo) && dated.length) {
      if (dated.some((o) => o.date! >= from && o.date! <= to)) score += 30
      else mismatches.push('Ngoài khoảng ngày khách muốn')
    } else if (dated.length) score += 10
    if (need.days && e.days) {
      const gap = Math.abs(e.days - need.days)
      score += gap === 0 ? 15 : gap === 1 ? 5 : -10
      if (gap > 0) mismatches.push(`Dài ${e.days} ngày, khách muốn ${need.days} ngày`)
    }
    const cheapest = Math.min(...offers.map((o) => o.from ?? Infinity))
    if (need.budgetPerPerson && Number.isFinite(cheapest)) {
      if (cheapest <= need.budgetPerPerson) score += 20
      else {
        score -= cheapest <= need.budgetPerPerson * 1.15 ? 0 : 15
        mismatches.push('Cao hơn ngân sách khách nói')
      }
    }
    if (city && e.departureCities.length) {
      if (e.departureCities.some((c) => hasWord(fold(c), city))) score += 10
      else mismatches.push(`Khởi hành từ ${e.departureCities.join(', ')}`)
    }
    const candidate: Candidate = { ref: e.ref, kind: e.kind, name: e.name, path: e.path, pdfPath: e.pdfPath, duration: e.duration, from: e.departureCities.join(', '), facts: e.facts, offers, mismatches }
    return [{ score, cheapest, candidate }]
  })
  return { nothingFits, candidates: scored.sort((a, b) => b.score - a.score || a.cheapest - b.cheapest).slice(0, nothingFits ? 5 : limit).map((s) => s.candidate) }
}

/** From this many guests on, a tour of their own is usually the better answer. */
export const PRIVATE_GROUP_FROM = 15
export const suggestsPrivateTour = (need: Need) => need.privateGroup || guestCount(need) >= PRIVATE_GROUP_FROM

/** Prices or dates that are no longer what the web says; [] = the stored suggestion is still right. */
export function changedOptions(options: Candidate[], entries: CatalogEntry[], need: Need, today: string): string[] {
  return options.flatMap((o) => {
    const entry = entries.find((e) => e.ref === o.ref)
    if (!entry) return [`${o.name}: không còn bán trên web`]
    const live = new Map(entry.offers(need, today).map((x) => [x.id, x]))
    return o.offers.flatMap((old) => {
      const now = live.get(old.id)
      const day = old.date ? ` ngày ${formatDate(old.date).dm}` : ''
      if (!now) return [`${o.name}${day}: không còn mở bán`]
      return JSON.stringify(now.prices) === JSON.stringify(old.prices) ? [] : [`${o.name}${day}: giá đã đổi`]
    })
  })
}
