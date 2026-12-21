import { describe, expect, it } from 'vitest'
import { groupScheduleByDay } from '@/lib/student-tours/schedule-days'

const item = (time: string, title = 'x') => ({ time, title, description: '' })

describe('groupScheduleByDay', () => {
  it('tách N1 / Ngày 2 thành từng ngày và bỏ tiền tố khỏi giờ', () => {
    const days = groupScheduleByDay([item('N1 · 06:00'), item('N1 · 19:30'), item('Ngày 2 - 08:00'), item('n2 13:00')])
    expect(days.map((d) => d.day)).toEqual([1, 2])
    expect(days[0].steps.map((s) => s.time)).toEqual(['06:00', '19:30'])
    expect(days[1].steps.map((s) => s.time)).toEqual(['08:00', '13:00'])
  })
  it('chương trình 1 ngày (không tiền tố) thành một nhóm không số ngày', () => {
    const days = groupScheduleByDay([item('07:00'), item('12:30 – 14:00')])
    expect(days).toHaveLength(1)
    expect(days[0].day).toBeNull()
    expect(days[0].steps[1].time).toBe('12:30 – 14:00')
  })
  it('không nhầm chữ bắt đầu bằng n như "Nửa ngày"', () => {
    expect(groupScheduleByDay([item('Nửa ngày')])[0].day).toBeNull()
  })
})
