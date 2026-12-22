/**
 * Hides who the customer is before their words are stored here or sent to
 * Claude: phone numbers, emails, ID and passport numbers, and the name when it
 * is known from the lead. Like covering the name on a letter before showing it
 * to an outside translator. Prices ("14.990.000") and dates stay readable.
 */
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g
// 0912 345 678, 0912.345.678, +84 912-345-678, (0225) 3… and a 12-digit căn cước (starts with 0 too).
const PHONE_OR_ID = /(?<![\d.,/])\(?(?:\+?84|0)(?:[\s.\-()]{0,2}\d){8,11}(?!\d)/g
const PASSPORT = /\b[A-Z]\d{7,8}\b/g

const escape = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function maskCustomerText(text: string, names: string[] = []): string {
  let out = text.normalize('NFC').replace(EMAIL, '[email]').replace(PHONE_OR_ID, '[số điện thoại]').replace(PASSPORT, '[số giấy tờ]')
  for (const name of names) {
    const clean = name.normalize('NFC').trim()
    if (clean.length >= 4) out = out.replace(new RegExp(escape(clean), 'giu'), '[tên khách]')
  }
  return out.trim()
}
