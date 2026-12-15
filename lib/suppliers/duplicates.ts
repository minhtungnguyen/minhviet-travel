/**
 * "Có thể trùng nhà cung cấp?" (design 9b.2, owner 15/12/2026).
 * Compares the tax code first, then the name with accents and the usual
 * company / hotel words removed, so "Công ty TNHH Vinpearl Hạ Long" and
 * "Vinpearl Resort Hạ Long" are flagged. It only warns: staff decide.
 */

const NOISE = [
  'cong ty', 'cty', 'tnhh', 'co phan', 'cp', 'mtv', 'mot thanh vien', 'tap doan', 'chi nhanh', 'doanh nghiep', 'tu nhan',
  'thuong mai', 'dich vu', 'du lich', 'lu hanh', 'quoc te', 'viet nam', 'vn',
  'hotel', 'hotels', 'resort', 'resorts', 'spa', 'khach san', 'khu nghi duong', 'and', 'va', 'company', 'co', 'ltd', 'jsc',
]

export function normalizeSupplierName(name: string): string {
  let s = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
  s = ` ${s} `
  for (const word of NOISE) s = s.split(` ${word} `).join(' ')
  return s.replace(/\s+/g, ' ').trim()
}

export type DuplicateCandidate = { id: string; code: string; fullName: string; shortName?: string; taxCode?: string }
export type DuplicateHit = { id: string; label: string; reason: 'tax_code' | 'name' }

export function findPossibleDuplicates(
  input: { fullName?: string; shortName?: string; taxCode?: string },
  suppliers: DuplicateCandidate[],
  ignoreId?: string | null,
): DuplicateHit[] {
  const hits: DuplicateHit[] = []
  const tax = input.taxCode?.replace(/\s+/g, '')
  const names = [input.fullName, input.shortName].map((n) => (n ? normalizeSupplierName(n) : '')).filter((n) => n.length >= 3)
  for (const s of suppliers) {
    if (s.id === ignoreId) continue
    const label = `${s.code} · ${s.shortName || s.fullName}`
    if (tax && s.taxCode && s.taxCode === tax) {
      hits.push({ id: s.id, label, reason: 'tax_code' })
      continue
    }
    const theirs = [s.fullName, s.shortName].map((n) => (n ? normalizeSupplierName(n) : '')).filter((n) => n.length >= 3)
    if (names.some((a) => theirs.some((b) => a === b || (Math.min(a.length, b.length) >= 6 && (a.includes(b) || b.includes(a)))))) {
      hits.push({ id: s.id, label, reason: 'name' })
    }
  }
  return hits
}
