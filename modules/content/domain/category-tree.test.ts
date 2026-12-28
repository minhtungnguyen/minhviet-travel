import { describe, expect, it } from 'vitest'
import { categoryFamilyIds, categoryParentIssue, orderCategoryTree } from '@/modules/content/domain/category-tree'

const list = [
  { id: 'food', parentId: 'hp' },
  { id: 'vn', parentId: null },
  { id: 'hp', parentId: null },
  { id: 'catba', parentId: 'hp' },
  { id: 'lost', parentId: 'hidden' },
]

describe('news category tree', () => {
  it('puts children right after their parent and never drops one', () => {
    expect(orderCategoryTree(list).map((c) => c.id)).toEqual(['vn', 'hp', 'food', 'catba', 'lost'])
  })
  it('a parent stands for its whole group', () => {
    expect(categoryFamilyIds(list, 'hp')).toEqual(['hp', 'food', 'catba'])
    expect(categoryFamilyIds(list, 'vn')).toEqual(['vn'])
  })
  it('keeps the tree one level deep', () => {
    expect(categoryParentIssue(list, null, 'hp')).toBeNull()
    expect(categoryParentIssue(list, 'vn', 'hp')).toBeNull()
    expect(categoryParentIssue(list, 'vn', 'vn')).toBe('SELF')
    expect(categoryParentIssue(list, 'vn', 'food')).toBe('NESTED_PARENT')
    expect(categoryParentIssue(list, 'hp', 'vn')).toBe('HAS_CHILDREN')
  })
})
