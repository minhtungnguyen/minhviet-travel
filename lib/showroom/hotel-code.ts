/** Next free KS_<KÝ HIỆU>_NNN from the codes already used. */
export function nextHotelCode(supplierCode: string, usedCodes: string[]) {
  const prefix = `KS_${supplierCode}_`
  const max = usedCodes
    .filter((code) => code.startsWith(prefix))
    .map((code) => Number(code.slice(prefix.length)))
    .filter((n) => Number.isInteger(n))
    .reduce((a, b) => Math.max(a, b), 0)
  return `${prefix}${String(max + 1).padStart(3, '0')}`
}
