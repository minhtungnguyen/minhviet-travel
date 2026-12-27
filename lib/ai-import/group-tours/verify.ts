import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import type { ImportTour } from '@/lib/group-tours/import-format'

/**
 * "Kiểm tra sau nhập" (AI Import R2): the tour is read back from the database
 * and compared with the draft the reviewer approved. It catches what silently
 * changes on the way: a column that does not exist yet on the server, a date
 * merged into an older draft, a price rounded, a list cut short.
 * Pure (unit-tested). Like re-counting the boxes on the shelf after the
 * delivery note was signed.
 */

export type VerifyMismatch = { field: string; expected: string; got: string }
export type VerifyResult = { ok: boolean; checked: number; mismatches: VerifyMismatch[] }

const money = (n: number | null | undefined) => (typeof n === 'number' ? `${n.toLocaleString('vi-VN')}đ` : '—')
const show = (v: unknown) => (v === undefined || v === null || v === '' ? '—' : String(v))

export function verifyImportedTour(expected: ImportTour, saved: GroupTour, pickups?: { expected: number; saved: number } | null): VerifyResult {
  const mismatches: VerifyMismatch[] = []
  let checked = 0
  const same = (field: string, e: unknown, g: unknown, fmt: (v: never) => string = show as never) => {
    checked += 1
    if (JSON.stringify(e ?? null) !== JSON.stringify(g ?? null)) mismatches.push({ field, expected: fmt(e as never), got: fmt(g as never) })
  }

  same('Tên tour', expected.name, saved.name)
  same('Thị trường', expected.market, saved.market)
  same('Số ngày', expected.durationDays, saved.durationDays)
  same('Số đêm', expected.durationNights, saved.durationNights)
  same('Số ngày lịch trình', expected.itinerary.length, saved.itinerary.length)
  same('Số dòng "Giá bao gồm"', expected.includes.length, saved.includes.length)
  same('Số dòng "Không bao gồm"', expected.excludes.length, saved.excludes.length)

  // Every approved date must be there with the same prices (an updated draft may hold more dates).
  const byDate = new Map(saved.departures.map((d) => [d.departureDate, d]))
  for (const d of expected.departures) {
    const got = byDate.get(d.departureDate)
    checked += 1
    if (!got) {
      mismatches.push({ field: `Ngày đi ${d.departureDate}`, expected: 'có', got: 'không thấy' })
      continue
    }
    for (const key of ['priceAdult', 'priceChild', 'priceInfant', 'singleSupplement'] as const) {
      if (typeof d[key] === 'number') same(`Ngày đi ${d.departureDate}: ${{ priceAdult: 'giá người lớn', priceChild: 'giá trẻ em', priceInfant: 'giá em bé', singleSupplement: 'phụ thu phòng đơn' }[key]}`, d[key], got[key], money as never)
    }
  }

  if (expected.recurrence) same('Lịch lặp: giá người lớn', expected.recurrence.priceAdult ?? null, saved.recurrence?.priceAdult ?? null, money as never)
  same('Số mức giá theo hạng', expected.priceOptions.length, saved.priceOptions.length)
  expected.priceOptions.forEach((o, i) => same(`Giá theo hạng "${o.label}"`, o.priceAdult ?? null, saved.priceOptions[i]?.priceAdult ?? null, money as never))

  // Bước B/C fields: they are dropped silently when the server's database lacks the columns.
  if (expected.childPercent !== undefined) same('Phần trăm giá trẻ em', expected.childPercent, saved.childPercent)
  if (expected.infantPercent !== undefined) same('Phần trăm giá em bé', expected.infantPercent, saved.infantPercent)
  if (expected.groupDiscounts?.length) same('Số ưu đãi nhóm', expected.groupDiscounts.length, saved.groupDiscounts?.length ?? 0)
  if (expected.visaInfo?.trim()) same('Thông tin visa', expected.visaInfo.trim(), saved.visaInfo?.trim() ?? '', ((v: string) => (v ? `${v.slice(0, 60)}${v.length > 60 ? '…' : ''}` : '—')) as never)
  if (expected.spec?.tipMode) same('Tiền tip', expected.spec.tipMode, saved.spec?.tipMode)
  if (expected.spec?.shoppingPlaces?.length) same('Số điểm mua sắm', expected.spec.shoppingPlaces.length, saved.spec?.shoppingPlaces?.length ?? 0)
  if (expected.spec?.gifts?.length) same('Số quà tặng', expected.spec.gifts.length, saved.spec?.gifts?.length ?? 0)
  // Points live in their own table and are saved right after the tour.
  if (pickups) same('Số điểm đón', pickups.expected, pickups.saved)

  return { ok: mismatches.length === 0, checked, mismatches: mismatches.slice(0, 40) }
}
