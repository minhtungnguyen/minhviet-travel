import { describe, expect, it } from 'vitest'
import { articleKind, buildMonthGrid, countByKind, gridRange, monthParam, parseMonth, shiftMonth, vnDateKey, vnTime, type CalendarEvent, vnLocalToIso, isoToVnLocal, isOverdue } from '@/lib/marketing/calendar'

const ev = (id: string, at: string, kind: CalendarEvent['kind'] = 'web_published'): CalendarEvent => ({ id, kind, title: id, at, href: '/x' })

describe('Lịch đăng', () => {
  it('uses Vietnam time for the day and the clock', () => {
    expect(vnDateKey('2026-12-20T16:59:00Z')).toBe('2026-12-20')
    expect(vnDateKey('2026-12-20T17:00:00Z')).toBe('2026-12-21')
    expect(vnTime('2026-12-20T02:30:00Z')).toBe('09:30')
  })

  it('reads ?thang= or falls back to the current Vietnam month', () => {
    expect(parseMonth('2027-01', new Date('2026-12-20T00:00:00Z'))).toEqual({ year: 2027, month: 1 })
    expect(parseMonth('2027-13', new Date('2026-12-31T18:00:00Z'))).toEqual({ year: 2027, month: 1 })
    expect(parseMonth(undefined, new Date('2026-12-20T00:00:00Z'))).toEqual({ year: 2026, month: 12 })
    expect(monthParam(2027, 1)).toBe('2027-01')
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
    expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 })
  })

  it('December 2026 grid starts Monday 30/11 and ends Sunday 3/1', () => {
    const weeks = buildMonthGrid(2026, 12, [], new Date('2026-12-20T03:00:00Z'))
    expect(weeks).toHaveLength(5)
    expect(weeks[0][0]).toMatchObject({ date: '2026-11-30', inMonth: false })
    expect(weeks[4][6]).toMatchObject({ date: '2027-01-03', inMonth: false })
    expect(weeks.flat().find((d) => d.isToday)?.date).toBe('2026-12-20')
    const range = gridRange(2026, 12)
    expect(range).toEqual({ from: '2026-11-29T17:00:00.000Z', to: '2027-01-03T17:00:00.000Z' })
  })

  it('places events on their Vietnam day, sorted by time, and skips bad dates', () => {
    const weeks = buildMonthGrid(
      2026,
      12,
      [ev('b', '2026-12-21T05:00:00Z'), ev('a', '2026-12-20T17:30:00Z'), ev('bad', 'nope')],
      new Date('2026-12-20T03:00:00Z'),
    )
    const day21 = weeks.flat().find((d) => d.date === '2026-12-21')!
    expect(day21.events.map((e) => e.id)).toEqual(['a', 'b'])
    expect(weeks.flat().some((d) => d.events.some((e) => e.id === 'bad'))).toBe(false)
  })

  it('an article with a future date is "hẹn giờ"', () => {
    const now = new Date('2026-12-20T03:00:00Z')
    expect(articleKind('2026-12-21T01:00:00Z', now)).toBe('web_scheduled')
    expect(articleKind('2026-12-19T01:00:00Z', now)).toBe('web_published')
    expect(countByKind([ev('1', 'x', 'web_scheduled'), ev('2', 'x', 'social_shared'), ev('3', 'x', 'social_shared')])).toEqual({ web_scheduled: 1, web_published: 0, social_scheduled: 0, social_shared: 2 })
  })

  it('converts the datetime-local box to and from Vietnam time', () => {
    expect(vnLocalToIso('2026-12-24T09:30')).toBe('2026-12-24T02:30:00.000Z')
    expect(vnLocalToIso('2026-12-24T03:00')).toBe('2026-12-23T20:00:00.000Z')
    expect(vnLocalToIso('2026-02-30T09:00')).toBeNull()
    expect(vnLocalToIso('')).toBeNull()
    expect(isoToVnLocal('2026-12-23T20:00:00.000Z')).toBe('2026-12-24T03:00')
    expect(isOverdue('2026-12-24T02:30:00.000Z', new Date('2026-12-24T03:00:00Z'))).toBe(true)
    expect(isOverdue('', new Date())).toBe(false)
  })
})
