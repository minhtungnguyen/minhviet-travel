import type { ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'

/**
 * The admin form edits list fields as plain text, one entry per line,
 * columns separated by "|". Staff can paste from a supplier's brochure
 * without clicking "add row" twenty times. These helpers turn that text
 * into the structured arrays the schema expects, and back.
 */

const lines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

const cols = (line: string, separator = '|') => line.split(separator).map((part) => part.trim())

const opt = (value: string | undefined) => (value ? value : undefined)

export function parseList(text: string): string[] {
  return lines(text)
}

/** "Nhãn: Giá trị" per line. */
export function parseFacts(text: string): ShowroomItem['facts'] {
  return lines(text).flatMap((line) => {
    const index = line.indexOf(':')
    if (index <= 0) return []
    const label = line.slice(0, index).trim()
    const value = line.slice(index + 1).trim()
    return label && value ? [{ label, value }] : []
  })
}

/** "Tên | Diện tích | Ghi chú" per line. */
export function parseRoomTypes(text: string): ShowroomItem['roomTypes'] {
  return lines(text).map((line) => {
    const [name, size, description] = cols(line)
    return { name, size: opt(size), description: opt(description) }
  })
}

/** "Tiêu đề | Mô tả" per line. */
export function parseItinerary(text: string): ShowroomItem['itinerary'] {
  return lines(text).map((line) => {
    const [title, ...rest] = cols(line)
    return { title, description: opt(rest.join(' | ')) }
  })
}

/** "URL ảnh | Mô tả ảnh | Nguồn ảnh" per line. */
export function parseGallery(text: string, illustrative: boolean): ShowroomItem['gallery'] {
  return lines(text).map((line) => {
    const [src, alt, credit] = cols(line)
    return { src, alt: alt || 'Ảnh', credit: opt(credit), illustrative }
  })
}

/** "Tên nguồn | https://..." per line. */
export function parseSources(text: string): ShowroomItem['sources'] {
  return lines(text).flatMap((line) => {
    const [label, url] = cols(line)
    return url ? [{ label, url }] : []
  })
}

export function formatFacts(facts: ShowroomItem['facts']) {
  return facts.map((fact) => `${fact.label}: ${fact.value}`).join('\n')
}

const join = (...parts: (string | undefined)[]) => {
  const trimmed = [...parts]
  while (trimmed.length > 1 && !trimmed[trimmed.length - 1]) trimmed.pop()
  return trimmed.map((part) => part ?? '').join(' | ')
}

export function formatRoomTypes(rooms: ShowroomItem['roomTypes']) {
  return rooms.map((room) => join(room.name, room.size, room.description)).join('\n')
}

export function formatItinerary(stops: ShowroomItem['itinerary']) {
  return stops.map((stop) => join(stop.title, stop.description)).join('\n')
}

export function formatGallery(images: ShowroomItem['gallery']) {
  return images.map((image) => join(image.src, image.alt, image.credit)).join('\n')
}

export function formatSources(sources: ShowroomItem['sources']) {
  return sources.map((source) => `${source.label} | ${source.url}`).join('\n')
}

/** "Hạ Long Bay & Cát Bà!" → "ha-long-bay-cat-ba". */
export function slugify(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
