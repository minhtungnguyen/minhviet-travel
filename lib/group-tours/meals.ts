import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * Đếm bữa ăn từ ô "Bữa ăn" của từng ngày trong lịch trình (owner 14/12/2026):
 *   bữa chính = trưa + tối; bữa sáng đếm riêng; ăn trên máy bay và bữa
 *   "tự túc" không tính.
 * Như đếm phiếu ăn trong tập vé của đoàn: phiếu nào ghi "tự túc" thì không
 * phải phiếu của tour.
 */

export type MealFlags = { breakfast: boolean; lunch: boolean; dinner: boolean }
export type MealCount = { main: number; breakfast: number }

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()

/** Which meals of one day are in the price. "Sáng, trưa (tối tự túc)" → sáng + trưa. */
export function mealFlags(meals: string | undefined | null): MealFlags {
  const flags: MealFlags = { breakfast: false, lunch: false, dinner: false }
  if (!meals) return flags
  const parts = fold(meals)
    .replace(/[()]/g, ',')
    .split(/[,;/+&]|\bva\b|-/)
    .map((p) => p.trim())
    .filter(Boolean)
  for (const part of parts) {
    if (/tu tuc|khong bao gom|may bay/.test(part)) continue
    if (/\bsang\b|^b$/.test(part)) flags.breakfast = true
    if (/\btrua\b|^l$/.test(part)) flags.lunch = true
    if (/\btoi\b|^d$/.test(part)) flags.dinner = true
  }
  return flags
}

/** Null when no day says anything about meals (nothing to count). */
export function countMeals(itinerary: { meals?: string | null }[]): MealCount | null {
  if (!itinerary.some((d) => d.meals?.trim())) return null
  return itinerary.reduce<MealCount>(
    (acc, day) => {
      const f = mealFlags(day.meals)
      return { main: acc.main + (f.lunch ? 1 : 0) + (f.dinner ? 1 : 0), breakfast: acc.breakfast + (f.breakfast ? 1 : 0) }
    },
    { main: 0, breakfast: 0 },
  )
}

/** Số bữa chính hiện ra ngoài: số nhân viên nhập thắng, trống thì đếm từ lịch trình. */
export function mainMealsOf(tour: Pick<GroupTour, 'spec' | 'itinerary'>): number | undefined {
  if (tour.spec?.mainMeals !== undefined) return tour.spec.mainMeals
  const count = countMeals(tour.itinerary)
  return count && count.main > 0 ? count.main : undefined
}
