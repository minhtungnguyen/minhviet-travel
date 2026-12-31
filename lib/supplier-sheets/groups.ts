import { driveFileOf } from '@/lib/google-sheets/drive-link'
import { rowDays } from '@/lib/supplier-sheets/add-dates'
import { dateFacts, flightKey, flightsIn, namesDate, planDiffers, type DateFacts, type FileFacts } from '@/lib/supplier-sheets/file-facts'
import { upcoming, type SheetDeparture, type SheetProgram } from '@/lib/supplier-sheets/model'
import { fold } from '@/lib/supplier-sheets/text'

/**
 * One programme that the supplier spreads over several rows, one per departure
 * date or month, each with its own Word file (owner 31/12/2026). Pure, tested.
 */
export type RouteGroup = {
  key: string
  rows: SheetProgram[]
  /** The rows read as one programme. */
  whole: SheetProgram
}

/** Lines that only give flights or decoration: they differ per date and are compared on their own. */
const flightLine = (line: string) => /(?<![a-z])([a-z]{2}|\d[a-z]) ?\d{3,4}(?!\d)/.test(line) || !/[a-z]/.test(line)

/** Same tab, section, name, length and the supplier's own words under the name: "NO SHOP" is not "CÓ SHOP", another airline is another tour. */
function groupKey(p: SheetProgram): string {
  const plain = (text?: string) => fold(text ?? '').replace(/[^a-z0-9]+/g, ' ').trim()
  const remark = (p.remark ?? '').split(/\n| · /).filter((l) => !flightLine(fold(l))).map(plain).filter(Boolean)
  return JSON.stringify([p.tab, plain(p.section), plain(p.name), rowDays(p), plain(p.duration), remark])
}

/** In the order of the list. A row that stands alone is a group of one. */
export function routeGroups(programs: SheetProgram[], today: string): RouteGroup[] {
  const groups = new Map<string, SheetProgram[]>()
  programs.forEach((p, i) => {
    // Rows that ended stay on their own at the end of the list.
    const key = p.daily || !upcoming(p, today).length ? `${i}` : groupKey(p)
    groups.set(key, [...(groups.get(key) ?? []), p])
  })
  return [...groups.values()].map((rows) => ({
    key: `${rows[0].tab}|${rows[0].key}`,
    rows,
    whole: rows.length === 1 ? rows[0] : { ...rows[0], links: [...new Set(rows.flatMap((r) => r.links))], departures: rows.flatMap((r) => r.departures).sort((a, b) => a.date.localeCompare(b.date)) },
  }))
}

/** Worth the block with a tick per date: several rows, or one row with a file per date. */
export const isSpread = (g: RouteGroup, today: string) => g.rows.length > 1 || (!g.whole.daily && upcoming(g.whole, today).length > 1 && g.whole.links.filter(driveFileOf).length > 1)

export type GroupDate = { id: string; row: SheetProgram; departure: SheetDeparture; /** Only when we know which file is this date's. */ link?: string; facts?: DateFacts }

/** Every date with its file: the row's only one, or the one that names the date. Without flights in the file, those written in the row count. */
export function groupDates(g: RouteGroup, files: Record<string, FileFacts | undefined>, today: string): GroupDate[] {
  return g.rows
    .flatMap((row) =>
      upcoming(row, today).map((departure): GroupDate => {
        const link = row.links.length === 1 ? row.links[0] : row.links.find((l) => files[l] && namesDate(files[l], departure.date))
        const facts = link ? files[link] : undefined
        const said = facts && dateFacts(facts, departure.date)
        const inRow = said?.flights.length ? [] : flightsIn([row.transport, row.remark].filter(Boolean).join('\n'))
        return { id: `${row.key}|${departure.date}`, row, departure, link, facts: inRow.length ? { unnamed: false, prices: [], plan: [], ...said, flights: inRow } : said }
      }),
    )
    .sort((a, b) => a.departure.date.localeCompare(b.departure.date))
}

/** Dates flown the same way. '' = the flights are not known. */
export const flown = (d: GroupDate) => (d.facts?.flights.length ? flightKey([...d.facts.flights, ...(d.facts.clash?.text ?? [])]) : '')

/** Dates with the same flights together, in order of the first date. */
export function flightGroups(dates: GroupDate[]): GroupDate[][] {
  const groups = new Map<string, GroupDate[]>()
  for (const d of dates) if (flown(d)) groups.set(flown(d), [...(groups.get(flown(d)) ?? []), d])
  return [...groups.values()]
}

export type DateVerdict = { state: 'ON_TOUR' | 'SAME' | 'OTHER' | 'CLASH' | 'UNKNOWN' | 'NO_PRICE'; /** Days of the programme that read differently from the tour's own date. */ planDays: number[] }

/** Can this date go into that tour? Only SAME is ticked beforehand. `onTour`: dates the tour already sells. */
export function judgeDates(dates: GroupDate[], onTour: string[]): Map<string, DateVerdict> {
  const sold = dates.filter((d) => onTour.includes(d.departure.date))
  const ways = new Set(sold.map(flown).filter(Boolean))
  return new Map(
    dates.map((d) => {
      const like = sold.find((s) => flown(s) === flown(d)) ?? sold[0]
      const planDays = like?.facts && d.facts && like.link !== d.link ? planDiffers(like.facts.plan, d.facts.plan) : []
      const state: DateVerdict['state'] = onTour.includes(d.departure.date) ? 'ON_TOUR' : d.departure.price === undefined ? 'NO_PRICE' : d.facts?.clash ? 'CLASH' : !flown(d) || !ways.size ? 'UNKNOWN' : ways.has(flown(d)) ? 'SAME' : 'OTHER'
      return [d.id, { state, planDays }]
    }),
  )
}
