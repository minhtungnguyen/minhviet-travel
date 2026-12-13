import { describe, expect, it } from 'vitest'
import { isWithinDisplayWindow, planServiceTopicChange, type ServiceTopic } from '@/modules/content/domain/service-topics'

const topic = (id: string, status: ServiceTopic['status'] = 'ACTIVE'): ServiceTopic => ({ id, key: id, name: id, description: null, status, position: 0 })
const topics = [topic('flight'), topic('park'), topic('old', 'INACTIVE')]

describe('planServiceTopicChange', () => {
  it('adds and removes only the difference', () => {
    expect(planServiceTopicChange(['flight'], ['park'], topics)).toEqual({ add: ['park'], remove: ['flight'], rejected: [] })
  })
  it('is idempotent when the selection does not change', () => {
    expect(planServiceTopicChange(['flight', 'park'], ['park', 'flight', 'park'], topics)).toEqual({ add: [], remove: [], rejected: [] })
  })
  it('allows clearing every topic', () => {
    expect(planServiceTopicChange(['flight', 'park'], [], topics)).toEqual({ add: [], remove: ['flight', 'park'], rejected: [] })
  })
  it('rejects unknown ids and newly picked hidden topics', () => {
    const plan = planServiceTopicChange([], ['ghost', 'old', 'flight'], topics)
    expect(plan.rejected).toEqual(['ghost', 'old'])
    expect(plan.add).toEqual(['flight'])
  })
  it('keeps a hidden topic that was already linked', () => {
    expect(planServiceTopicChange(['old'], ['old'], topics)).toEqual({ add: [], remove: [], rejected: [] })
  })
})

describe('isWithinDisplayWindow', () => {
  const now = new Date('2026-12-13T00:00:00Z')
  it('shows articles without an end date', () => expect(isWithinDisplayWindow(null, now)).toBe(true))
  it('hides articles past their end date', () => expect(isWithinDisplayWindow('2026-12-12T23:59:00Z', now)).toBe(false))
  it('shows articles before their end date', () => expect(isWithinDisplayWindow('2026-12-14T00:00:00Z', now)).toBe(true))
})
