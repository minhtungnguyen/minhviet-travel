import { describe, expect, it } from 'vitest'
import { countMeals, mainMealsOf, mealFlags } from '@/lib/group-tours/meals'
import { groupToursSeed } from '@/lib/group-tours/group-tours-seed'

describe('mealFlags', () => {
  it('reads the usual Vietnamese wording', () => {
    expect(mealFlags('Sáng, trưa, tối')).toEqual({ breakfast: true, lunch: true, dinner: true })
    expect(mealFlags('Ăn sáng, ăn trưa')).toEqual({ breakfast: true, lunch: true, dinner: false })
    expect(mealFlags('Trưa và tối')).toEqual({ breakfast: false, lunch: true, dinner: true })
    expect(mealFlags('B/L/D')).toEqual({ breakfast: true, lunch: true, dinner: true })
  })
  it('skips meals on the plane and self-paid meals', () => {
    expect(mealFlags('Ăn nhẹ trên máy bay')).toEqual({ breakfast: false, lunch: false, dinner: false })
    expect(mealFlags('Sáng, trưa (tối tự túc)')).toEqual({ breakfast: true, lunch: true, dinner: false })
    expect(mealFlags(undefined)).toEqual({ breakfast: false, lunch: false, dinner: false })
  })
})

describe('countMeals', () => {
  it('main = lunch + dinner, breakfasts apart', () => {
    const hk = groupToursSeed.find((t) => t.slug === 'hong-kong-quang-chau-tham-quyen-5n4d')!
    expect(countMeals(hk.itinerary)).toEqual({ main: 7, breakfast: 4 })
    expect(mainMealsOf(hk)).toBe(7)
  })
  it('is null when no day mentions meals', () => {
    expect(countMeals([{ meals: undefined }, { meals: ' ' }])).toBeNull()
    expect(mainMealsOf({ itinerary: [], spec: undefined })).toBeUndefined()
  })
  it('the number staff typed wins', () => {
    expect(mainMealsOf({ itinerary: [{ day: 1, title: 'x', description: '', meals: 'Trưa, tối' }], spec: { mainMeals: 5 } })).toBe(5)
  })
})

describe('cardPerks (thẻ tour)', () => {
  it('shows the first gift and the main meals with CMS labels', async () => {
    const { cardPerks } = await import('@/lib/group-tours/derive')
    const hk = groupToursSeed.find((t) => t.slug === 'hong-kong-quang-chau-tham-quyen-5n4d')!
    const withGift = { ...hk, spec: { gifts: [{ kind: 'EXPERIENCE' as const, title: 'Du thuyền vịnh Victoria' }, { kind: 'MEAL' as const, title: 'Dimsum' }] } }
    expect(cardPerks(withGift)).toEqual({ gift: { badge: 'Quà tặng', title: 'Du thuyền vịnh Victoria', more: 1 }, meals: '7 bữa chính' })
    expect(cardPerks({ ...hk, itinerary: [], spec: undefined })).toBeUndefined()
  })
})
