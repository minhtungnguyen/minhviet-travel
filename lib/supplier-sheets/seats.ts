import { diffPairs } from '@/lib/supplier-sheets/diff'
import { upcoming, type SheetDeparture, type SheetProgram, type SheetSeats, type SeatStatus } from '@/lib/supplier-sheets/model'

/**
 * "Số chỗ" of a supplier's table → the status of one departure (owner
 * 28/12/2026). Every supplier writes it differently and many never update what
 * they sold, so a number only counts as "seats left" when it says so. Pure, tested.
 */
export const LIMITED_SEATS = 5
/** Not read for longer than this: the website goes back to "Nhận khách". */
export const SEATS_FRESH_DAYS = 2

/** seats: "SỐ CHỖ", "SL". state: "CÒN NHẬN", "TÌNH TRẠNG CHỖ". date: words typed behind the date, "15/12 (FULL)". */
export type SeatCell = 'seats' | 'state' | 'date'

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim()
const TOTAL_MAX = 400
const NOT_COUNTED = 1
const byLeft = (left: number): SeatStatus => (left === 0 ? 'FULL' : left <= LIMITED_SEATS ? 'LIMITED' : 'OPEN')

export function readSeats(raw: string, cell: SeatCell): SheetSeats | undefined {
  const text = fold(raw)
  if (!text) return undefined
  const found = ((): Omit<SheetSeats, 'text'> | undefined => {
    if (/\btam (full|het|day|dung|ngung)\b/.test(text)) return { status: 'PAUSED' }
    if (/\bsap (day|full|het|kin)\b/.test(text)) return { status: 'LIMITED' }
    // A cancelled flight takes nobody either; the supplier's own words stay visible in Admin.
    if (/\b(full|het (cho|ve)|kin cho|du (cho|khach)|huy (chuyen|tour|doan)|dong (doan|cho))\b/.test(text)) return { status: 'FULL' }
    const left = /\bcon (?:nhan |lai |trong |khoang )?:?\s*(\d{1,3})\s*(?:s|cho|khach|pax|slot|ghe|ve)?(?![\d/])\b/.exec(text)
    if (left) return { status: byLeft(Number(left[1])), left: Number(left[1]) }
    if (cell === 'date') return undefined
    // "10/25": 10 sold of 25.
    const sold = /^(\d{1,3})\s*\/\s*(\d{1,3})(?:\s*(?:cho|khach|pax))?$/.exec(text)
    if (sold) {
      const total = Number(sold[2])
      const rest = Math.max(0, total - Number(sold[1]))
      if (total < 5 || total > TOTAL_MAX) return undefined
      // "0/42", "1/26" stand on nearly every far date: the tour is open, but nobody has counted yet.
      return Number(sold[1]) <= NOT_COUNTED ? { status: 'OPEN', total } : { status: byLeft(rest), total, left: rest }
    }
    const number = /^(\d{1,3})\s*(?:s|cho|khach|pax|slot|ghe)?(?:\s*\/\s*(?:chuyen|doan|tour))?$/.exec(text)
    if (number) {
      const n = Number(number[1])
      if (cell === 'state') return { status: byLeft(n), left: n }
      // Only the size of the group: says nothing about what is left.
      return n > 0 && n <= TOTAL_MAX ? { total: n } : undefined
    }
    return /\b(con (nhan|cho)|nhan khach|dang nhan|mo ban)\b/.test(text) ? { status: 'OPEN' } : undefined
  })()
  return found && { ...found, text: raw.replace(/\s+/g, ' ').trim().slice(0, 60) }
}

const CLOSED: SeatStatus[] = ['FULL', 'PAUSED']

/** Total from one column, FULL from another. Closed beats a number that was not updated. */
export function mergeSeats(...cells: (SheetSeats | undefined)[]): SheetSeats | undefined {
  const known = cells.filter((c): c is SheetSeats => c !== undefined)
  if (!known.length) return undefined
  const closed = known.find((c) => c.status && CLOSED.includes(c.status))
  const lead = closed ?? known.find((c) => c.left !== undefined) ?? known.find((c) => c.status)
  const left = closed ? undefined : lead?.left
  const total = known.find((c) => c.total !== undefined)?.total
  return { status: lead?.status, total: total !== undefined && left !== undefined && total < left ? undefined : total, left, text: [...new Set(known.map((c) => c.text))].join(' · ').slice(0, 120) }
}

/** The seats of every day in one row. Several dates share a word such as FULL, never a count. */
export function rowSeats(cells: { seats: string; state: string; date: string }, days: number): (SheetSeats | undefined)[] {
  const lines = (raw: string) => raw.split('\n').map((l) => l.trim()).filter(Boolean)
  const read = (raw: string, cell: SeatCell): (SheetSeats | undefined)[] => {
    if (days === 1) return [readSeats(raw, cell)]
    if (lines(raw).length === days) return lines(raw).map((l) => readSeats(l, cell))
    // Words behind one of several dates: which date they belong to is a guess.
    const one = cell === 'date' ? undefined : readSeats(raw, cell)
    const shared = one && one.left !== undefined ? (one.total === undefined ? undefined : { total: one.total, text: one.text }) : one
    return Array.from({ length: days }, () => shared)
  }
  const [seats, state, date] = [read(cells.seats, 'seats'), read(cells.state, 'state'), read(cells.date, 'date')]
  return seats.map((s, i) => mergeSeats(s, state[i], date[i]))
}

// Programme ↔ tour on the website ------------------------------------------------

export type SheetRowRef = { programKey: string; programTab?: string; programName: string }
/** `also`: more rows of the same table for the same tour. Suppliers often give each departure date its own row. */
export type TourSheetLink = SheetRowRef & { tourId: string; priceSheetId: string; also?: SheetRowRef[] }
export type TourSeats = { date: string; status?: SeatStatus; total?: number; left?: number; text: string; checkedAt: string }

/** The programme a link points at. Another tab under the same key is another tour of the same name. */
export const linkedProgram = (link: Pick<TourSheetLink, 'programKey' | 'programTab'>, programs: SheetProgram[]) => programs.find((p) => p.key === link.programKey && p.tab === link.programTab)

export const linkRows = (link: SheetRowRef & { also?: SheetRowRef[] }): SheetRowRef[] => [link, ...(link.also ?? [])]
export const sameSheetRow = (a: Pick<SheetRowRef, 'programKey' | 'programTab'>, b: Pick<SheetRowRef, 'programKey' | 'programTab'>) => a.programKey === b.programKey && a.programTab === b.programTab

/** All rows a tour follows, read as one programme. On a date two rows share, the first with a price counts. */
export function followedProgram(link: SheetRowRef & { also?: SheetRowRef[] }, programs: SheetProgram[]): SheetProgram | undefined {
  const found = linkRows(link).flatMap((row) => linkedProgram(row, programs) ?? [])
  if (found.length < 2) return found[0]
  const dates = new Map<string, SheetDeparture>()
  for (const d of found.flatMap((p) => p.departures)) if (dates.get(d.date)?.price === undefined) dates.set(d.date, d)
  return { ...found[0], ...(found[0].stopped && { stopped: found.every((p) => p.stopped) }), links: [...new Set(found.flatMap((p) => p.links))], departures: [...dates.values()].sort((a, b) => a.date.localeCompare(b.date)) }
}

/** Keys follow the row's name and number: a renamed or moved row keeps its tour. */
export function followLinks(links: TourSheetLink[], before: SheetProgram[] | undefined, after: SheetProgram[]): TourSheetLink[] {
  if (!before) return links
  const { match, joined } = diffPairs(before, after)
  const next = new Map([...[...match].map(([now, old]) => [old, now] as const), ...joined])
  const follow = <T extends SheetRowRef>(row: T): T => {
    const old = linkedProgram(row, before)
    const now = old && next.get(old)
    return now ? { ...row, programKey: now.key, programTab: now.tab, programName: now.name } : row
  }
  return links.map((link) => {
    const main = follow(link)
    // Two rows the supplier joined into one stay in the list once.
    return link.also?.length ? { ...main, also: link.also.map(follow).filter((r, i, all) => !sameSheetRow(r, main) && all.findIndex((x) => sameSheetRow(x, r)) === i) } : main
  })
}

/** What to keep for one tour: only dates ahead that say something about seats. */
export const seatRows = (program: SheetProgram | undefined, today: string, checkedAt: string): TourSeats[] =>
  program ? upcoming(program, today).flatMap((d) => (d.seats ? [{ date: d.date, ...d.seats, checkedAt }] : [])) : []

/**
 * Text list: dates on the website that the supplier took off, closed until
 * staff take them off too or choose "Giữ như web". A tour with an unclear line
 * closes nothing: the missing date may be the one nobody could read.
 */
export function droppedDates(program: SheetProgram | undefined, tour: { departures: { departureDate: string; status: string }[]; kept: Record<string, number | 'GONE'> }, today: string, checkedAt: string): TourSeats[] {
  if (!program || program.doubts?.length) return []
  const listed = new Set(program.departures.map((d) => d.date))
  const text = program.stopped ? 'Chuyển sang mục dừng bán' : 'Không còn ngày này trong danh sách'
  return tour.departures
    .filter((d) => d.departureDate >= today && d.status !== 'CANCELLED' && !listed.has(d.departureDate) && tour.kept[d.departureDate] !== 'GONE')
    .map((d) => ({ date: d.departureDate, status: 'PAUSED', text, checkedAt }))
}

/** Words that name a place, not "6N5Đ", "bay thẳng" or "chương trình cao cấp", which every tour has. */
const COMMON = new Set('tour bay thang hang khong chuong trinh cao cap tiet kiem khoi hanh ngay dem tron khach san tai tang mien phi gia tet duong lich nguyen dan cung hon ngoc dao quoc the gioi kham pha hanh trinh mua airlines'.split(' '))
const placeList = (text: string) => fold(text).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^\d/.test(w) && !COMMON.has(w))
const placeWords = (text: string) => new Set(placeList(text))

/** Not one place in common: Dubai linked to a Japan programme. */
export function namesDiffer(tourName: string, program: SheetProgram): boolean {
  const mine = placeWords(tourName)
  return mine.size > 0 && ![...placeWords([program.name, program.remark].filter(Boolean).join(' '))].some((w) => mine.has(w))
}

/** The same places in another order: Osaka → Tokyo is not Tokyo → Osaka, the flights and every day differ. */
export function routeDiffers(tourName: string, program: Pick<SheetProgram, 'name' | 'remark'>): boolean {
  // A word said twice ("Hải Phòng – … – Thượng Hải") says nothing about the order.
  const once = (text: string) => placeList(text).filter((w, _, all) => all.indexOf(w) === all.lastIndexOf(w))
  const mine = once(tourName)
  const order = once([program.name, program.remark].filter(Boolean).join(' ')).map((w) => mine.indexOf(w)).filter((i) => i >= 0)
  return order.some((at, i) => i > 0 && at < order[i - 1])
}

/** Why a link looks wrong, in words for staff; nothing when it looks right. */
export function doubtfulLink(tour: { name: string; dates: string[] }, program: SheetProgram, today: string): string | undefined {
  const dates = tour.dates.filter((d) => d >= today)
  if (namesDiffer(tour.name, program)) return 'Tên chương trình không giống tên tour. Có thể đã nối nhầm.'
  if (dates.length && !program.departures.some((d) => dates.includes(d.date))) return 'Chưa trùng ngày khởi hành nào với tour trên web, nên web chưa ghi được tình trạng chỗ.'
}

/** Programmes most likely to be this tour: same dates first, then the same places in the name. */
export function suggestPrograms(tour: { name: string; dates: string[] }, programs: SheetProgram[], today: string, max = 3): { program: SheetProgram; sameDates: number }[] {
  const mine = placeWords(tour.name)
  const dates = new Set(tour.dates.filter((d) => d >= today))
  return programs
    .filter((program) => !program.daily)
    .map((program) => {
      const shared = [...placeWords(program.name)].filter((w) => mine.has(w)).length
      return { program, shared, sameDates: program.departures.filter((d) => dates.has(d.date)).length }
    })
    .filter((s) => s.shared >= 2 || (s.shared && s.sameDates))
    .sort((a, b) => b.shared + b.sameDates * 2 - (a.shared + a.sameDates * 2))
    .slice(0, max)
    .map(({ program, sameDates }) => ({ program, sameDates }))
}

// The website -------------------------------------------------------------------

type WebDeparture = { departureDate: string; status: 'OPEN' | 'LIMITED' | 'FULL' | 'CANCELLED'; seatsTotal?: number; seatsAvailable?: number }
export const isFresh = (checkedAt: string, now: number) => now - Date.parse(checkedAt) <= SEATS_FRESH_DAYS * 86_400_000

/** What staff were told when they asked the supplier. "Còn chỗ" ends at `until`. */
export type SeatAnswer = { date: string; status: 'OPEN' | 'FULL'; at: string; until?: string }
/** asking: this supplier shows no seats, every date without a known status must be asked first (owner 31/12/2026). */
export type SeatAsks = { asking: boolean; answers: SeatAnswer[] }
/** Tour-wide, for daily and weekly tours whose days are not listed one by one. */
export type WithSeatAsks = { askSeats?: boolean; seatAnswers?: Record<string, 'OPEN' | 'FULL'> }

/**
 * Status only (owner 28/12/2026): the numbers never leave Admin. A status typed
 * by staff wins, then the newer of the supplier's table and their answer to us;
 * an old reading counts for nothing.
 */
export function withSeatStatus<T extends { departures: D[] }, D extends WebDeparture>(tour: T, seats: Pick<TourSeats, 'date' | 'status' | 'checkedAt'>[], now: number, asks?: SeatAsks): T & WithSeatAsks {
  const table = new Map(seats.filter((s) => s.status && isFresh(s.checkedAt, now)).map((s) => [s.date, s]))
  const answers = new Map(asks?.asking ? asks.answers.filter((a) => a.status === 'FULL' || (a.until && Date.parse(a.until) > now)).map((a) => [a.date, a]) : [])
  return {
    ...tour,
    departures: tour.departures.map((d) => {
      const own = d.status !== 'OPEN' ? d.status : d.seatsAvailable !== undefined ? byLeft(d.seatsAvailable) : undefined
      const [read, answer] = [table.get(d.departureDate), answers.get(d.departureDate)]
      const told = answer && !(read && Date.parse(read.checkedAt) > Date.parse(answer.at)) ? answer.status : read?.status
      const status = own ?? (told === 'PAUSED' ? 'FULL' : told)
      return { ...d, status: status ?? 'OPEN', ...(asks?.asking && !status && { askSeats: true }), seatsTotal: undefined, seatsAvailable: undefined }
    }),
    ...(asks?.asking && { askSeats: true, seatAnswers: Object.fromEntries([...answers].map(([date, a]) => [date, a.status])) }),
  }
}
