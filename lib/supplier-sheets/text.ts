/** Lower case, no accents, single spaces: how headings and names are compared. */
export const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim()

/** "7.990.000", "5.490k", "800K", "600" (nghìn) → đồng. `thousandsBelow`: a bare number under this is in thousands. */
export function money(text: string, thousandsBelow: number): number | undefined {
  const m = /(\d[\d.,\s]*)\s*(k\b|nghin|ngan|tr\b|trieu)?/.exec(fold(text))
  if (!m) return undefined
  const unit = m[2] ?? ''
  if (unit.startsWith('tr')) return Math.round(Number(m[1].replace(/\s/g, '').replace(',', '.')) * 1_000_000) || undefined
  const n = Number(m[1].replace(/\D/g, ''))
  if (!n) return undefined
  return unit || n < thousandsBelow ? n * 1000 : n
}
