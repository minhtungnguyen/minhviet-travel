/**
 * Alt text for showroom photos (audit 20/12/2026, mục G): many hotel photos
 * were uploaded with the file name as their description ("HUY_2046",
 * "IMG_9901", "z4568682079081_2ce4…", "images (19)"). Google and screen
 * readers would read that out. On the public site such an alt is replaced
 * by "<tên khách sạn> – ảnh N". A real description typed in Admin →
 * Showroom (any normal sentence) is always kept as is.
 */

const HASH = /[0-9a-f]{8,}/i
const LONG_NUMBER = /\d{4,}/
const COPY_WORDS = /\b(copy|edit|hdr|final)\b|bản sao/i
const BROWSER_NAME = /^(images?|image|img|photo|untitled|ảnh|anh)\s*(\(\d+\)|\d+)?$/i

/** True when an alt looks like a file name or camera code rather than words a person wrote. */
export function looksLikeFileName(alt: string | undefined | null): boolean {
  const text = (alt ?? '').trim()
  if (text.length < 3) return true
  if (BROWSER_NAME.test(text)) return true
  if (text.includes('_')) return true
  if (!/\s/.test(text)) return true // one token: "POOL", "Marina-Bay-Vung-Tau", "01", "401da1c1"
  if (HASH.test(text.replace(/\s/g, '')) && !/[à-ỹ]/i.test(text)) return true
  if (LONG_NUMBER.test(text)) return true
  if (COPY_WORDS.test(text)) return true
  // ALL CAPS ASCII ("DELUXE SUITE 11", "BAR PHONG DIEN"): a file or folder name, not a description.
  if (/[A-Z]/.test(text) && text === text.toUpperCase() && !/[À-Ỹ]/.test(text)) return true
  return false
}

/** The alt shown on the web: the stored one, or "<name> – ảnh N" when it is a file name. */
export function displayAlt(alt: string | undefined | null, itemName: string, index: number): string {
  if (!looksLikeFileName(alt)) return (alt ?? '').trim()
  return index === 0 ? itemName : `${itemName} – ảnh ${index + 1}`
}

/** Same item with every gallery alt made readable (public pages only; Admin keeps the stored text). */
export function withReadableAlts<T extends { name: string; gallery: { alt: string }[] }>(item: T): T {
  return { ...item, gallery: item.gallery.map((image, index) => ({ ...image, alt: displayAlt(image.alt, item.name, index) })) }
}
