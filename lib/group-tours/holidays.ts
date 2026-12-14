import { addDays } from '@/lib/group-tours/derive'

/**
 * Lễ/Tết windows for tour ghép prices (owner 14/12/2026).
 *
 * Suppliers price international group tours higher at Vietnamese holidays
 * and agree among themselves which dates count, by the solar calendar. A
 * departure counts as "dịp lễ" when its DEPARTURE DATE falls in a window
 * (owner accepted this rule). The supplier's own file always wins: these
 * windows are only used when the file gives two price levels ("ngày thường"
 * / "lễ Tết") without saying which dates are which.
 *
 * Tết Âm lịch: from 25 tháng Chạp to mùng 6 Tết. Lunar dates are written out
 * per year (lunar months have 29 or 30 days, so they cannot be computed from
 * mùng 1 alone). Add the next year here before its Tết season opens.
 * Giỗ Tổ (10/3 âm lịch) is not listed yet: its solar date must be confirmed
 * per year before it is added.
 */

export type HolidayWindow = { id: string; label: string; start: string; end: string }

/** Tết Âm lịch, 25 tháng Chạp → mùng 6 (solar dates). */
const LUNAR_NEW_YEAR: Record<number, { start: string; end: string; firstDay: string }> = {
  // Bính Ngọ: mùng 1 = 17/02/2026 (start = mùng 1 − 5 ngày, verify 25 Chạp if prices depend on it).
  2026: { start: '2026-02-12', end: '2026-02-22', firstDay: '2026-02-17' },
  // Đinh Mùi: mùng 1 = 06/02/2027; tháng Chạp có 29 ngày (28 Chạp = 04/02, as in supplier files).
  2027: { start: '2027-02-01', end: '2027-02-11', firstDay: '2027-02-06' },
  // Mậu Thân: mùng 1 = 26/01/2028 (start = mùng 1 − 5 ngày, verify 25 Chạp before Tết 2028 season).
  2028: { start: '2028-01-21', end: '2028-01-31', firstDay: '2028-01-26' },
}

/** Every window that touches the given solar year. */
export function holidayWindows(year: number): HolidayWindow[] {
  const windows: HolidayWindow[] = [
    { id: `tet-duong-${year}`, label: `Tết Dương lịch ${year}`, start: `${year - 1}-12-30`, end: `${year}-01-02` },
    { id: `30-4-${year}`, label: `Lễ 30/4 – 1/5/${year}`, start: `${year}-04-28`, end: `${year}-05-03` },
    { id: `2-9-${year}`, label: `Lễ Quốc khánh 2/9/${year}`, start: `${year}-08-30`, end: `${year}-09-03` },
    { id: `tet-duong-${year + 1}`, label: `Tết Dương lịch ${year + 1}`, start: `${year}-12-30`, end: `${year + 1}-01-02` },
  ]
  const lunar = LUNAR_NEW_YEAR[year]
  if (lunar) windows.push({ id: `tet-am-${year}`, label: `Tết Âm lịch ${year} (mùng 1 = ${toVietnamese(lunar.firstDay)})`, start: lunar.start, end: lunar.end })
  return windows.sort((a, b) => a.start.localeCompare(b.start))
}

/** The holiday window a departure date falls in, if any. */
export function holidayOf(isoDate: string): HolidayWindow | null {
  const year = Number(isoDate.slice(0, 4))
  for (const window of [...holidayWindows(year - 1), ...holidayWindows(year)]) {
    if (isoDate >= window.start && isoDate <= window.end) return window
  }
  return null
}

/** Windows from `today` for about 18 months: what the AI is told. */
export function upcomingHolidayWindows(today: string, horizonDays = 550): HolidayWindow[] {
  const until = addDays(today, horizonDays)
  const year = Number(today.slice(0, 4))
  const seen = new Set<string>()
  const out: HolidayWindow[] = []
  for (const y of [year, year + 1, year + 2]) {
    for (const w of holidayWindows(y)) {
      if (seen.has(w.id) || w.end < today || w.start > until) continue
      seen.add(w.id)
      out.push(w)
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start))
}

export function toVietnamese(isoDate: string): string {
  const [y, m, d] = isoDate.split('-')
  return `${d}/${m}/${y}`
}
