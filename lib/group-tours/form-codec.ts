import type { GroupTourImage, GroupTourPriceOption, TransportLeg } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * Text <-> list helpers for the admin tour form: staff paste one entry per
 * line, fields split by " | ". Pure, so they are unit tested.
 */

const cells = (line: string) => line.split('|').map((c) => c.trim())
const lines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
const opt = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined)

export const parseList = (text: string) => lines(text)
export const formatList = (items: string[]) => items.join('\n')

/** "Link ảnh | Mô tả | Nguồn" */
export function parseGallery(text: string): GroupTourImage[] {
  return lines(text).map((line) => {
    const [src, alt, credit] = cells(line)
    return { src, alt: alt || 'Ảnh tour', ...(opt(credit) ? { credit: opt(credit) } : {}) }
  })
}
export const formatGallery = (images: GroupTourImage[]) =>
  images.map((i) => [i.src, i.alt, i.credit].filter((v) => v !== undefined).join(' | ')).join('\n')

/** "VN348 | Hà Nội (HAN) | Nagoya (NGO) | 00:15 | 06:30 | Ghi chú" */
export function parseLegs(text: string): TransportLeg[] {
  return lines(text).map((line) => {
    const [code, from, to, departTime, arriveTime, note] = cells(line)
    const leg: TransportLeg = {}
    if (opt(code)) leg.code = opt(code)
    if (opt(from)) leg.from = opt(from)
    if (opt(to)) leg.to = opt(to)
    if (opt(departTime)) leg.departTime = opt(departTime)
    if (opt(arriveTime)) leg.arriveTime = opt(arriveTime)
    if (opt(note)) leg.note = opt(note)
    return leg
  })
}
export const formatLegs = (legs: TransportLeg[]) =>
  legs.map((l) => [l.code, l.from, l.to, l.departTime, l.arriveTime, l.note].map((v) => v ?? '').join(' | ').replace(/( \| )+$/, '')).join('\n')

/** Comma or newline separated short values ("Nhật Bản, Hàn Quốc"). */
export const parseTags = (text: string) =>
  text
    .split(/[,\n]/)
    .map((t) => t.trim())
    .filter(Boolean)
export const formatTags = (items: string[]) => items.join(', ')

/** "Khách sạn 3 sao phố | 1950000 | Happy, Maison hoặc tương đương". Empty price = Liên hệ báo giá. */
export function parsePriceOptions(text: string): GroupTourPriceOption[] {
  return lines(text).map((line) => {
    const [label, price, note] = cells(line)
    const digits = (price ?? '').replace(/[^\d]/g, '')
    return { label, ...(digits ? { priceAdult: Number(digits) } : {}), ...(opt(note) ? { note: opt(note) } : {}) }
  })
}
export const formatPriceOptions = (options: GroupTourPriceOption[]) =>
  options.map((o) => [o.label, o.priceAdult ?? '', o.note].filter((v) => v !== undefined).join(' | ')).join('\n')
