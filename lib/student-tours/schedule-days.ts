import type { StudentProgram } from '@/lib/student-tours/student-tours-content'

export type ScheduleStep = { time: string; title: string; description: string }
export type ScheduleDay = { day: number | null; steps: ScheduleStep[] }

/** "N1 · 06:00", "Ngày 2 - 08:00", "n3 13:00" → ngày + giờ. Không có tiền tố = chương trình 1 ngày. */
const DAY_PREFIX = /^\s*(?:ngày|n)\s*(\d{1,2})\b\s*[·•:\-–|]?\s*(.*)$/i

/**
 * Nhóm lịch trình theo ngày để trang chi tiết tách rõ Ngày 1, Ngày 2…
 * Admin chỉ cần ghi tiền tố "N1 · " hoặc "Ngày 1 · " ở ô Giờ.
 */
export function groupScheduleByDay(schedule: StudentProgram['schedule']): ScheduleDay[] {
  const days: ScheduleDay[] = []
  for (const s of schedule) {
    const m = DAY_PREFIX.exec(s.time)
    const day = m ? Number(m[1]) : null
    const time = m ? m[2].trim() : s.time.trim()
    let group = days[days.length - 1]
    if (!group || group.day !== day) {
      group = { day, steps: [] }
      days.push(group)
    }
    group.steps.push({ time, title: s.title, description: s.description })
  }
  return days
}
