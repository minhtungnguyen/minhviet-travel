import { describe, expect, it } from 'vitest'
import { isoTimestampSchema } from './common'
import { articleUpdateSchema } from '@/modules/content/schemas/content.schema'

describe('isoTimestampSchema', () => {
  it('accepts Postgres timestamptz strings with a +00:00 offset and microseconds', () => {
    expect(isoTimestampSchema.safeParse('2026-11-30T12:34:56.123456+00:00').success).toBe(true)
    expect(isoTimestampSchema.safeParse('2026-11-30T19:34:56+07:00').success).toBe(true)
  })

  it('still accepts Z timestamps and rejects junk', () => {
    expect(isoTimestampSchema.safeParse('2026-11-30T12:34:56.123Z').success).toBe(true)
    expect(isoTimestampSchema.safeParse('').success).toBe(false)
    expect(isoTimestampSchema.safeParse('30/11/2026').success).toBe(false)
  })
})

describe('articleUpdateSchema expectedUpdatedAt (regression: "Invalid ISO datetime" on save)', () => {
  it('accepts the updated_at value the editor loaded from the database', () => {
    const result = articleUpdateSchema.safeParse({
      title: 'Bài viết',
      expectedUpdatedAt: '2026-12-01T10:15:30.654321+00:00',
    })
    expect(result.success).toBe(true)
  })
})
