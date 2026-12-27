/**
 * When the reading rules for tour ghép last changed on the live site
 * (deploy time). A draft read before that was read with the old rules:
 * the review page says so and offers a re-read at the top.
 * Bump this when prompt.ts / checks.ts change what the AI is told to do.
 */
export const GROUP_TOUR_RULES_UPDATED_AT = '2026-12-27T14:30:00Z'
export const GROUP_TOUR_RULES_SUMMARY =
  'chỉ lấy ngày từ hôm nay, giá trong file là giá khách lẻ, tự tính ngày về, giá trẻ em và em bé theo phần trăm, Lễ/Tết, tour đường bộ, điểm đón kèm giờ và phụ thu hoặc giảm'

export function readBeforeRules(finishedAt: string | null | undefined, rulesAt = GROUP_TOUR_RULES_UPDATED_AT): boolean {
  if (!finishedAt) return false
  const read = Date.parse(finishedAt)
  return Number.isFinite(read) && read < Date.parse(rulesAt)
}
