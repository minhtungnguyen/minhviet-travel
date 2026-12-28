/**
 * News categories go one level deep: "Hải Phòng" (parent) → "Hải Phòng
 * Foodtour" (child). Shared by the public pages and Admin so both show the
 * same order.
 */
export type CategoryNode = { id: string; parentId: string | null }

/** Parents in their given order, each followed by its children. A child whose parent is missing goes last, never lost. */
export function orderCategoryTree<T extends CategoryNode>(categories: T[]): T[] {
  const ids = new Set(categories.map((c) => c.id))
  const ordered = categories
    .filter((c) => c.parentId === null)
    .flatMap((parent) => [parent, ...categories.filter((c) => c.parentId === parent.id)])
  return [...ordered, ...categories.filter((c) => c.parentId !== null && !ids.has(c.parentId))]
}

/** The category and its children: filtering by a parent shows the whole group. */
export function categoryFamilyIds(categories: CategoryNode[], id: string): string[] {
  return [id, ...categories.filter((c) => c.parentId === id).map((c) => c.id)]
}

export type CategoryParentIssue = 'SELF' | 'NESTED_PARENT' | 'HAS_CHILDREN'

/** Why `parentId` cannot be the parent of category `id` (null = a new category), or null when it can. */
export function categoryParentIssue(categories: CategoryNode[], id: string | null, parentId: string): CategoryParentIssue | null {
  if (id === parentId) return 'SELF'
  if (categories.find((c) => c.id === parentId)?.parentId) return 'NESTED_PARENT'
  if (id && categories.some((c) => c.parentId === id)) return 'HAS_CHILDREN'
  return null
}
