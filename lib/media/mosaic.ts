/**
 * Photos to the right of the large one in a 4-column, 2-row mosaic: 1–4 of
 * them always fill the whole right half, no empty cells.
 */
export function sideTileClass(index: number, count: number): string {
  if (count === 1) return 'sm:col-span-2 sm:row-span-2'
  if (count === 2 || (count === 3 && index === 0)) return 'sm:col-span-2'
  return ''
}
