/**
 * "Tên ngắn" for a supplier read from a contract. The first version only cut
 * the leading "Công ty TNHH", which left names such as "KHÁCH SẠN BAMBOO SAPA)"
 * or an 80-letter sentence in the list (27/12/2026). Staff still see and can
 * change the name before saving.
 */

const LEGAL =
  /^(công ty|cty|ct)\s+((trách nhiệm hữu hạn|tnhh|cổ phần|cp|liên doanh|hợp danh)\s*)?((một thành viên|mtv|1 thành viên|hai thành viên)\s*)?/i
const HOTEL_WORD = /^(khách sạn|khu nghỉ dưỡng)\s+/i
const LODGING = /khách sạn|khu nghỉ dưỡng|hotel|resort|homestay|villa/i

const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/^[\s,;:()–-]+|[\s,;:()–-]+$/g, '')

/** "ĐẦU TƯ TÂN HOA LƯ" → "Đầu Tư Tân Hoa Lư". Names with any lower-case letter are kept as written. */
function unshout(s: string) {
  if (s !== s.toUpperCase() || s.length <= 4) return s
  return s.toLowerCase().replace(/(^|[\s&/–-])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase())
}

export function shortNameFromContract(partyName: string): string {
  const name = partyName.replace(/\s+/g, ' ').trim()
  const cut = (s: string) => unshout(clean(s)).slice(0, 80).trim()

  // The trade name, when the contract gives one: "..., giao dịch với tên Hyatt Regency Nha Trang".
  const trade = name.match(/(?:giao dịch (?:với|dưới) tên|tên giao dịch|tên thương mại)\s*(?:là|:)?\s*([^,()]+)/i)?.[1]
  if (trade && clean(trade).length >= 2) return cut(clean(trade).replace(HOTEL_WORD, ''))
  // "... (KHÁCH SẠN BAMBOO SAPA)": only a bracket that is itself a lodging name, not a remark ("Bên A, đơn vị đại diện khách sạn...").
  for (const [, inside] of name.matchAll(/\(([^()]+)\)?/g)) {
    if (LODGING.test(inside) && !/[,;]|bên [ab]\b|đơn vị|đại diện|chủ sở hữu/i.test(inside)) return cut(clean(inside).replace(HOTEL_WORD, ''))
  }

  let rest = name.replace(/\([^()]*\)?/g, ' ').replace(/\s+/g, ' ').trim()
  // "Chi nhánh Mỹ Khê – Công ty ..." → "... (Mỹ Khê)", so two branches stay apart in the list.
  const branch = rest.match(/^chi nhánh\s+(.+?)\s*[–-]\s*(?=(?:công ty|cty|ct)\s)/i)
  if (branch) rest = rest.slice(branch[0].length)
  rest = rest.replace(/^chi nhánh\s+(?=(công ty|cty|ct)\s)/i, '').replace(LEGAL, '')
  const base = cut(rest)
  if (base.length < 2) return name.slice(0, 80).trim()
  return branch ? `${base.slice(0, 50).trim()} (${cut(branch[1]).slice(0, 26)})` : base
}
