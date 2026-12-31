import { fold } from '@/lib/supplier-sheets/text'

/**
 * What a programme file says about its departures, read with plain rules, no AI:
 * which dates, at what price, on which flights, and the headline of each day.
 * Suppliers send one file per departure date and only these parts change.
 * Pure, tested.
 */
export type Flight = { code: string; time: string }
export type FileFacts = {
  /** Lines naming departure dates ("12/02 – 17/02 | 41.990.000 | VN334 …"). Days as MM-DD. */
  lines: { days: string[]; prices: number[]; flights: Flight[] }[]
  /** Flights named anywhere else, mostly in the day by day text. */
  body: Flight[]
  /** "Ngày 1" … in order: the headline as the supplier wrote it. */
  plan: string[]
}

const CODE = /(?<!\p{L})([A-Z]{2}|\d[A-Z])\s?(\d{3,4})(?!\d)/gu
const TIME = /(?<!\d)([01]?\d|2[0-3])\s?[:hH]\s?([0-5]\d)(?!\d)/
/** A departure time stands close behind its flight number; further on it belongs to something else. */
const REACH = 80

export function flightsIn(text: string): Flight[] {
  const codes = [...text.matchAll(CODE)]
  const found = new Map<string, Flight>()
  codes.forEach((m, i) => {
    const from = m.index + m[0].length
    const at = TIME.exec(text.slice(from, Math.min(from + REACH, codes[i + 1]?.index ?? Infinity)))
    if (!at) return
    const flight = { code: m[1] + m[2], time: `${at[1].padStart(2, '0')}:${at[2]}` }
    found.set(`${flight.code} ${flight.time}`, flight)
  })
  return [...found.values()]
}

const day = (d: string, m: string) => (Number(d) >= 1 && Number(d) <= 31 && Number(m) >= 1 && Number(m) <= 12 ? [`${m.padStart(2, '0')}-${d.padStart(2, '0')}`] : [])

/** Departure days only: of "12/02 – 17/02" and "26 - 31/03" the first one. */
function daysIn(text: string): string[] {
  const days: string[] = []
  const rest = text.replace(/(?<![\d/.:])(\d{1,2})(?:\/(\d{1,2}))?(?:\/\d{4})?\s*[-–—]\s*\d{1,2}\/(\d{1,2})(?:\/\d{4})?(?![\d/])/g, (_, d: string, m: string | undefined, end: string) => {
    days.push(...day(d, m ?? end))
    return ' '
  })
  for (const m of rest.matchAll(/(?<![\d/.:])(\d{1,2})\/(\d{1,2})(?:\/\d{4})?(?![\d/])/g)) days.push(...day(m[1], m[2]))
  return [...new Set(days)]
}

const pricesIn = (text: string) => [...text.matchAll(/(?<![\d.,])\d{1,3}(?:[.,]\d{3}){2}(?!\d)/g)].map((m) => Number(m[0].replace(/\D/g, '')))

export function readFileFacts(raw: string): FileFacts {
  const lines: FileFacts['lines'] = []
  const plan: string[] = []
  const rest: string[] = []
  for (const line of raw.normalize('NFC').split('\n')) {
    const heading = /^\W*ngày\s*0?(\d{1,2})\s*[:.–-]\s*(\S.*)$/iu.exec(line)
    if (heading && Number(heading[1]) === plan.length + 1) plan.push(heading[2].replace(/\s*\([^)]*(ăn|bữa)[^)]*\)?\s*$/iu, '').slice(0, 200))
    const days = heading ? [] : daysIn(line)
    const prices = pricesIn(line)
    const flights = flightsIn(line)
    if (days.length && (prices.length || flights.length || /khoi hanh/.test(fold(line)))) lines.push({ days, prices, flights })
    else rest.push(line)
  }
  return { lines, body: flightsIn(rest.join('\n')), plan }
}

export type DateFacts = {
  flights: Flight[]
  /** Flight numbers or times the same file writes differently elsewhere. */
  clash?: { table: Flight[]; text: Flight[] }
  /** The file does not name this date at all. */
  unnamed: boolean
  /** Prices the file gives for this date. */
  prices: number[]
  plan: string[]
}

export const namesDate = (facts: FileFacts, date: string) => facts.lines.some((l) => l.days.includes(date.slice(5)))
const uniq = (list: Flight[]) => [...new Map(list.map((f) => [`${f.code} ${f.time}`, f])).values()]
const sameFlights = (a: Flight[], b: Flight[]) => flightKey(a) === flightKey(b)
export const flightKey = (list: Flight[]) => list.map((f) => `${f.code} ${f.time}`).sort().join(' | ')

/** What one file says for one date. */
export function dateFacts(facts: FileFacts, date: string): DateFacts {
  const at = facts.lines.findIndex((l) => l.days.includes(date.slice(5)))
  const flown = facts.lines.filter((l) => l.flights.length)
  // Dates under one another often share one merged flight cell, written beside the first.
  const own = at < 0 ? undefined : facts.lines.slice(0, at + 1).findLast((l) => l.flights.length)
  const common = flown.length && flown.every((l) => sameFlights(l.flights, flown[0].flights)) ? flown[0] : undefined
  const table = (own ?? common)?.flights ?? []
  const all = facts.lines.flatMap((l) => l.flights)
  // A flight of another date of the same file is not a contradiction.
  const text = table.length ? facts.body.filter((f) => !all.some((x) => x.code === f.code && x.time === f.time)) : []
  const base = { unnamed: at < 0, prices: at < 0 ? [] : [...new Set(facts.lines.filter((l) => l.days.includes(date.slice(5))).flatMap((l) => l.prices))], plan: facts.plan }
  if (table.length) return { ...base, flights: table, clash: text.length ? { table, text } : undefined }
  return { ...base, flights: flown.length ? [] : uniq(facts.body) }
}

const words = (heading: string) => fold(heading).split(/[^a-z0-9]+/).filter((w) => w.length > 1)

/** Days whose headline differs, numbered from 1. Punctuation, capitals and word order do not count. */
export function planDiffers(a: string[], b: string[]): number[] {
  if (!a.length || !b.length) return []
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => i).flatMap((i) => {
    const [x, y] = [new Set(words(a[i] ?? '')), new Set(words(b[i] ?? ''))]
    return [...x].some((w) => !y.has(w)) || [...y].some((w) => !x.has(w)) ? [i + 1] : []
  })
}
