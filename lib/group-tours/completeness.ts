import { foldAccents } from '@/lib/ai-import/text'
import { needsPickupWork, type PickupSummary } from '@/lib/group-tour-pickups/schema'
import { GALLERY_MIN } from '@/lib/group-tours/gallery-rules'

/**
 * "Đủ thông tin chưa?" (owner 14/12/2026): a tour page sent to a customer
 * must be good-looking and complete, without padding. This list is shown in
 * the tour editor and on the AI Import review. It only reminds: a tour can
 * still be saved and published with items missing. Pure (unit-tested).
 */

type Money = number | null | undefined
type Text = string | null | undefined

/** The fields this check reads; GroupTour and ImportTour both fit. */
export type CompletenessInput = {
  market: string
  durationDays: number
  carrier?: Text
  transportModes?: string[]
  transportNote?: Text
  transportLegs?: unknown[]
  hotelStarsMin?: number | null
  hotelNote?: Text
  singleSupplementNote?: Text
  itinerary?: unknown[]
  includes?: string[]
  excludes?: string[]
  childPolicy?: string[]
  visaInfo?: string
  notes?: string[]
  cancellationPolicy?: string[]
  gallery?: unknown[]
  departures?: {
    departureDate: string
    priceAdult?: Money
    priceChild?: Money
    priceChildNote?: Text
    priceInfant?: Money
    priceInfantNote?: Text
    singleSupplement?: Money
  }[]
  /** Migration 0052: % of the adult price; the website then states the age rule itself. */
  childPercent?: number
  infantPercent?: number
  recurrence?: { priceAdult?: Money; priceChild?: Money; priceChildNote?: Text; singleSupplement?: Money } | null
  priceOptions?: { priceAdult?: Money }[]
  /** Migration 0062: counted by the tour page; undefined = not known here (new tour, AI Import), so the line is left out. */
  pickups?: PickupSummary
}

export type CompletenessItem = { key: string; label: string; ok: boolean; hint?: string }

const has = (text: Text) => Boolean(text && text.trim())
const any = (list?: string[]) => Boolean(list?.some((line) => line.trim()))
const VISA_WORDS = ['visa', 'thi thuc', 'giay thong hanh', 'ho chieu']
const isMoney = (value: Money) => typeof value === 'number' && value >= 0

export function tourCompleteness(tour: CompletenessInput, today: string): CompletenessItem[] {
  const departures = tour.departures ?? []
  const upcoming = departures.filter((d) => d.departureDate >= today)
  const rec = tour.recurrence ?? null
  const photos = tour.gallery?.length ?? 0
  const days = tour.itinerary?.length ?? 0
  const priced = upcoming.some((d) => isMoney(d.priceAdult)) || isMoney(rec?.priceAdult) || Boolean(tour.priceOptions?.some((o) => isMoney(o.priceAdult)))
  const childPriced =
    upcoming.some((d) => isMoney(d.priceChild) || has(d.priceChildNote) || isMoney(d.priceInfant) || has(d.priceInfantNote)) ||
    isMoney(rec?.priceChild) ||
    has(rec?.priceChildNote) ||
    any(tour.childPolicy) ||
    tour.childPercent !== undefined
  const byPercent = tour.childPercent !== undefined || tour.infantPercent !== undefined
  const ageRule = byPercent || Boolean(tour.childPolicy?.some((line) => foldAccents(line).includes('ngay khoi hanh')))
  const single = has(tour.singleSupplementNote) || upcoming.some((d) => isMoney(d.singleSupplement)) || isMoney(rec?.singleSupplement)
  const visa = Boolean(tour.visaInfo?.trim()) || [...(tour.notes ?? []), ...(tour.includes ?? [])].some((line) => VISA_WORDS.some((word) => foldAccents(line).includes(word)))
  // Tour quốc tế đi đường bộ (ô tô qua cửa khẩu sang Trung Quốc, Lào,
  // Campuchia) thường không ghi tên nhà xe: loại xe / cửa khẩu là đủ.
  const flies = (tour.transportModes ?? ['FLIGHT']).includes('FLIGHT')
  const vehicle = has(tour.carrier) || (!flies && (has(tour.transportNote) || (tour.transportLegs?.length ?? 0) > 0))
  const hotel = typeof tour.hotelStarsMin === 'number' || has(tour.hotelNote)

  const items: CompletenessItem[] = [
    { key: 'photos', label: 'Ảnh', ok: photos >= GALLERY_MIN, hint: photos >= GALLERY_MIN ? `${photos} ảnh` : `có ${photos}/${GALLERY_MIN} ảnh` },
    { key: 'itinerary', label: 'Lịch trình đủ ngày', ok: days > 0 && days === tour.durationDays, hint: `${days}/${tour.durationDays} ngày` },
    {
      key: 'departures',
      label: 'Ngày khởi hành sắp tới có giá',
      ok: (upcoming.length > 0 || Boolean(rec)) && priced,
      hint: upcoming.length || rec ? (priced ? undefined : 'chưa có giá người lớn') : 'chưa có ngày nào sắp tới',
    },
    { key: 'child', label: 'Giá trẻ em, em bé và mốc tuổi', ok: childPriced && ageRule, hint: !childPriced ? 'chưa có giá trẻ em / em bé' : ageRule ? undefined : 'thiếu câu giải thích tuổi của trẻ tính theo ngày khởi hành của đoàn (không phải ngày đặt tour)' },
    {
      key: 'transport',
      label: 'Phương tiện (máy bay, ô tô...), khách sạn',
      ok: vehicle && hotel,
      hint: !vehicle ? (flies ? 'thiếu hãng bay' : 'thiếu loại xe hoặc cửa khẩu') : 'thiếu hạng khách sạn',
    },
    { key: 'includes', label: 'Giá bao gồm và không bao gồm', ok: any(tour.includes) && any(tour.excludes) },
    { key: 'single', label: 'Phụ thu phòng đơn', ok: single },
    { key: 'cancellation', label: 'Điều kiện hủy, đổi', ok: any(tour.cancellationPolicy) },
  ]
  if (tour.market === 'INTERNATIONAL') items.push({ key: 'visa', label: 'Visa / giấy tờ (hộ chiếu, giấy thông hành)', ok: visa })
  if (tour.pickups) {
    const { total, incomplete } = tour.pickups
    items.push({
      key: 'pickups',
      label: 'Điểm đón, giờ đón',
      ok: !needsPickupWork(tour.pickups),
      hint: total === 0 ? 'chưa có điểm đón nào' : `${incomplete}/${total} điểm còn thiếu chỗ, giờ hoặc giá`,
    })
  }
  return items.map((item) => (item.ok ? { ...item, hint: item.key === 'photos' ? item.hint : undefined } : item))
}

export const missingItems = (items: CompletenessItem[]) => items.filter((item) => !item.ok)
