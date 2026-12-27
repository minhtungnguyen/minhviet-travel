import { expect, it } from 'vitest'
import { isTrial, trialTitle } from '@/lib/ai-hub/trial'

it('marks a test run once', () => {
  const marked = trialTitle('Khách sạn Tam Đảo, 2 người lớn')
  expect(isTrial(marked)).toBe(true)
  expect(trialTitle(marked)).toBe(marked)
  expect(isTrial('Khách sạn Tam Đảo, 2 người lớn')).toBe(false)
})
