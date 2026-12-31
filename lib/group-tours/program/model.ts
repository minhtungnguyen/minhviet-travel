import type { GroupTour, GiftKind } from '@/modules/group-tours/schemas/group-tour.schema'
import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'
import { countMeals, mainMealsOf, mealFlags, type MealFlags } from '@/lib/group-tours/meals'
import { effectiveKidPrices, kidPolicyLines } from '@/lib/group-tours/pricing'
import { tipLines, shoppingSummary } from '@/lib/group-tours/compare'
import {
  durationLong,
  effectiveStatus,
  hotelLabel,
  recurrenceLabel,
  returnDateOf,
  tourPriceFrom,
  TRANSPORT_LABELS,
  transportLabels,
  upcomingDepartures,
} from '@/lib/group-tours/derive'
import { cardPickupAreas, hasPriceDifference, pickupPlaceLine, pickupPriceLine, pickupTimeLine, type WithPickups } from '@/lib/group-tour-pickups/public'
import { anyTourCode } from '@/lib/group-tours/tour-code'

/**
 * Everything the "Chương trình tour chi tiết" PDF prints, built from the
 * approved tour only (no AI call). Pure and unit-tested.
 *
 * Public fields only: never supplierId, internalNote, sourceRef,
 * compareSkip or costs. Like a menu printed for guests: the kitchen's supplier
 * list and purchase prices never go on it.
 */

export type ProgramSite = {
  legalName: string
  address: string
  hotline: string
  email: string
  website: string
}

export type ProgramFact = { icon: 'clock' | 'plane' | 'bus' | 'bed' | 'meal' | 'pin' | 'users'; label: string; value: string }
export type ProgramDeparture = { date: string; returnDate?: string; priceAdult?: number; priceChild?: number; note?: string; full: boolean }
export type ProgramDay = { day: number; title: string; meals: MealFlags & { raw?: string; planeOnly: boolean }; lines: { bullet: boolean; text: string }[]; overnight?: string; gift: boolean }

export type ProgramModel = {
  name: string
  route?: string
  /** MV_THS_TQ_001 (owner 27/12/2026: khách thấy mã đầy đủ), tour chưa có thì mã cũ. */
  code?: string
  summary: string
  market: GroupTour['market']
  facts: ProgramFact[]
  priceFrom?: number
  highlights: string[]
  gifts: { kindLabel: string; kind: GiftKind; title: string; text?: string; day?: number }[]
  transportLegs: { code?: string; from?: string; to?: string; time?: string; note?: string }[]
  transportNote?: string
  hotelNote?: string
  departures: ProgramDeparture[]
  moreDepartures: number
  recurrence?: { label: string; priceAdult?: number; note?: string }
  priceOptions: { label: string; priceAdult?: number; note?: string }[]
  priceNotes: string[]
  /** Điểm đón theo thứ tự tuyến; rỗng thì PDF ghi "Khởi hành từ" như cũ. */
  pickups: { route?: string; area: string; kind: string; place: string; note?: string; time: string; price: string }[]
  itinerary: ProgramDay[]
  includes: string[]
  excludes: string[]
  childLines: string[]
  docs: string[]
  notes: string[]
  shopping: string[]
  tips: string[]
  cancellation: string[]
  site: ProgramSite
  texts: GroupTourPageContent['program']
  giftTexts: GroupTourPageContent['gifts']
  pickupTexts: GroupTourPageContent['pickup']
  printedOn: string
}

/** Max rows in the price table; the rest is "và N ngày khác". */
export const PROGRAM_MAX_DEPARTURES = 12

const VISA_PREFIX = /^\s*(visa|giấy tờ|hồ sơ)\s*:\s*/i
/** Notes about papers go to "Giấy tờ cần chuẩn bị" (AI Import writes them as "Visa: ..."). */
const DOC_NOTE = /^\s*(visa|giấy tờ|hồ sơ)\s*:|visa|hộ chiếu|giấy thông hành|khai sinh|ủy quyền|căn cước|cccd/i

function splitLines(text: string | undefined): string[] {
  return (text ?? '')
    .split('\n')
    .map((l) => l.replace(/^[-•]\s*/, '').trim())
    .filter(Boolean)
}

function dayLines(description: string): ProgramDay['lines'] {
  return description
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim())
    .map((l) => (l.trim().startsWith('- ') ? { bullet: true, text: l.trim().slice(2) } : { bullet: false, text: l.trim() }))
}

export function buildProgramModel(
  tour: GroupTour & WithPickups,
  input: {
    today: string
    site: ProgramSite
    texts: GroupTourPageContent['program']
    giftTexts: GroupTourPageContent['gifts']
    pickupTexts: GroupTourPageContent['pickup']
    /** "Liên hệ để biết chỗ", printed beside dates whose seats must be asked. */
    askLabel?: string
  },
): ProgramModel {
  const { today } = input
  const upcoming = upcomingDepartures(tour.departures, today)
  const rec = tour.recurrence
  const mainMeals = mainMealsOf(tour)
  const counted = countMeals(tour.itinerary)
  const hotel = hotelLabel(tour.hotelStarsMin, tour.hotelStarsMax)
  const firstMode = tour.transportModes[0]
  const otherVehicles = transportLabels(tour.transportModes.slice(1))
  const direct = tour.spec?.directFlight === true
  const directOnly = direct && otherVehicles.length === 0
  const gifts = tour.spec?.gifts ?? []
  const pickups = tour.pickups ?? []
  const comparing = hasPriceDifference(pickups)
  const giftDays = new Set(gifts.map((g) => g.day).filter(Boolean))

  const meals =
    mainMeals !== undefined
      ? `${mainMeals} ${input.giftTexts.mealsLabel}${counted && counted.breakfast > 0 && tour.spec?.mainMeals === undefined ? ` · ${counted.breakfast} bữa sáng` : ''}`
      : undefined
  const facts: ProgramFact[] = [
    { icon: 'clock', label: 'Thời gian', value: durationLong(tour.durationDays, tour.durationNights) },
    firstMode
      ? {
          icon: firstMode === 'FLIGHT' ? 'plane' : 'bus',
          label: directOnly ? 'Bay thẳng' : 'Phương tiện',
          value: [`${tour.carrier ?? TRANSPORT_LABELS[firstMode]}${direct && !directOnly ? ' (bay thẳng)' : ''}`, ...otherVehicles].join(', '),
        }
      : null,
    hotel ? { icon: 'bed' as const, label: 'Khách sạn', value: hotel.replace(/^Khách sạn /, '').replace('★', ' sao') } : null,
    meals ? { icon: 'meal' as const, label: 'Ăn uống', value: meals } : null,
    pickups.length
      ? { icon: 'pin' as const, label: input.pickupTexts.cardLabel, value: cardPickupAreas(tour).map((a) => a.name).join(', ') }
      : tour.departureCities.length
        ? { icon: 'pin' as const, label: 'Khởi hành từ', value: tour.departureCities.join(', ') }
        : null,
    tour.groupSizeNote && tour.groupSizeNote.length <= 60 ? { icon: 'users' as const, label: 'Đoàn', value: tour.groupSizeNote } : null,
  ].filter((f): f is ProgramFact => f !== null)

  const departures: ProgramDeparture[] = upcoming.map((d) => {
    const kids = effectiveKidPrices(tour, d)
    return {
      date: d.departureDate,
      returnDate: returnDateOf(d, tour.durationDays, tour.durationNights),
      priceAdult: d.priceAdult,
      priceChild: kids.child,
      note: [d.askSeats && effectiveStatus(d) !== 'FULL' ? input.askLabel : undefined, d.note].filter(Boolean).join('. ') || undefined,
      full: effectiveStatus(d) === 'FULL',
    }
  })

  const visaFromNotes = tour.notes.filter((n) => DOC_NOTE.test(n)).map((n) => n.replace(VISA_PREFIX, ''))
  const docs = [...splitLines(tour.visaInfo), ...visaFromNotes]
  const shopping = shoppingSummary(tour)

  return {
    name: tour.name,
    route: tour.route,
    code: anyTourCode(tour),
    summary: tour.summary,
    market: tour.market,
    facts: facts.slice(0, 6),
    priceFrom: tourPriceFrom(upcoming, rec, tour.priceOptions),
    highlights: tour.highlights.slice(0, 8),
    gifts: gifts.map((g) => ({ kind: g.kind, kindLabel: input.giftTexts.kinds[g.kind], title: g.title, text: g.text, day: g.day })),
    transportLegs: tour.transportLegs.map((l) => ({
      code: l.code,
      from: l.from,
      to: l.to,
      time: l.departTime || l.arriveTime ? [l.departTime, l.arriveTime].filter(Boolean).join(' – ') : undefined,
      note: l.note,
    })),
    transportNote: tour.transportNote,
    hotelNote: tour.hotelNote,
    departures: departures.slice(0, PROGRAM_MAX_DEPARTURES),
    moreDepartures: Math.max(0, departures.length - PROGRAM_MAX_DEPARTURES),
    recurrence: rec ? { label: recurrenceLabel(rec), priceAdult: rec.priceAdult, note: rec.note } : undefined,
    priceOptions: tour.priceOptions.map((o) => ({ label: o.label, priceAdult: o.priceAdult, note: o.note })),
    priceNotes: [tour.singleSupplementNote].filter((n): n is string => Boolean(n)),
    pickups: pickups.map((p) => ({
      route: p.routeLabel,
      area: p.area.name,
      kind: input.pickupTexts.kinds[p.kind],
      place: pickupPlaceLine(p, input.pickupTexts),
      note: [p.note, p.dropoffNote && `${input.pickupTexts.dropoffLabel}: ${p.dropoffNote}`].filter(Boolean).join('. ') || undefined,
      time: pickupTimeLine(p, input.pickupTexts),
      price: pickupPriceLine(p, input.pickupTexts, comparing),
    })),
    itinerary: tour.itinerary.map((d) => {
      const f = mealFlags(d.meals)
      const planeOnly = Boolean(d.meals && /máy bay/i.test(d.meals) && !f.breakfast && !f.lunch && !f.dinner)
      return { day: d.day, title: d.title, meals: { ...f, raw: d.meals, planeOnly }, lines: dayLines(d.description), overnight: d.overnight, gift: giftDays.has(d.day) }
    }),
    includes: tour.includes,
    excludes: tour.excludes,
    childLines: [...kidPolicyLines(tour), ...tour.childPolicy],
    docs,
    notes: tour.notes.filter((n) => !DOC_NOTE.test(n)),
    shopping: shopping.lines,
    tips: tipLines(tour),
    cancellation: tour.cancellationPolicy,
    site: input.site,
    texts: input.texts,
    giftTexts: input.giftTexts,
    pickupTexts: input.pickupTexts,
    printedOn: today,
  }
}

/** "chuong-trinh-hong-kong-quang-chau-5n4d.pdf". */
export const programFileName = (slug: string) => `chuong-trinh-${slug}.pdf`
