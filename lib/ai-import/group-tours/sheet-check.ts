import type { AiTour } from '@/lib/ai-import/group-tours/ai-schema'
import type { ImportFlag } from '@/lib/ai-import/group-tours/checks'
import type { ImportSource } from '@/lib/ai-import/job-model'

/** The file against the supplier's own table, as it stood when the file was sent. Pure, tested. */

const money = (n: number) => `${n.toLocaleString('vi-VN')}đ`
const day = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`

export function checkAgainstSheet(tour: AiTour, index: number, tourCount: number, source: ImportSource, today: string, flags: ImportFlag[]) {
  const sheet = new Map(source.departures.filter((d) => d.date >= today).map((d) => [d.date, d.price]))
  if (!sheet.size) return
  const field = 'So với bảng nhà cung cấp'
  const dates = tour.departures.map((d) => d.departureDate)
  for (const d of tour.departures) {
    if (!sheet.has(d.departureDate)) {
      // A file with several tours holds dates of other rows too.
      if (tourCount === 1) flags.push({ level: 'yellow', tour: index, field, message: `Ngày ${day(d.departureDate)} có trong file nhưng không có ở dòng này trong bảng` })
      continue
    }
    const price = sheet.get(d.departureDate)
    // A partner price is not the retail price the table holds.
    if (tour.priceKind === 'PARTNER' || price === undefined || d.priceAdult === null || price === d.priceAdult) continue
    flags.push({ level: 'yellow', tour: index, field, message: `Ngày ${day(d.departureDate)}: file ghi ${money(d.priceAdult)}, bảng ghi ${money(price)}` })
  }
  const others = [...sheet.keys()].filter((d) => !dates.includes(d))
  if (tourCount === 1 && dates.length && others.length) {
    flags.push({ level: 'info', tour: index, field, message: `Bảng còn ${others.length} ngày khác của chương trình này: ${others.slice(0, 10).map(day).join(', ')}${others.length > 10 ? '…' : ''}` })
  }
}

/**
 * The supplier's name in text customers read. Asked for a look, not refused:
 * a supplier may be called after a place ("Tràng An"). Short names count only
 * as written ("TAT", not "tất").
 */
export function supplierNamesIn(text: string, names: string[]): string[] {
  return names.filter((name) => {
    const word = name.normalize('NFC').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(?<![\\p{L}\\d])${word}(?![\\p{L}\\d])`, name.length < 5 ? 'u' : 'iu').test(text.normalize('NFC'))
  })
}
