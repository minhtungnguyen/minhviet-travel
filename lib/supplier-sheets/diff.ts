import { rateLines, tableChanges } from '@/lib/supplier-sheets/daily'
import { running, upcoming, type ProgramChange, type SheetDeparture, type SheetProgram, type ValueChange } from '@/lib/supplier-sheets/model'

/**
 * Tonight's reading against the last one. Only dates from today on count, so
 * a tour that has left is not news. Pure, tested.
 */
const docsOf = (p: SheetProgram) => p.links.filter((l) => l.includes('/document/'))

/** The name without the number that tells rows of the same name apart. */
const baseKey = (p: SheetProgram) => p.key.replace(/ [@#].*$/, '')

/**
 * Old and new rows of the same programme: same name, or renamed but still on
 * the same Word file. Among rows of one name the same file and the most shared
 * dates win, so removing one row does not make news of all the rows below it.
 */
export function diffPairs(before: SheetProgram[], after: SheetProgram[]) {
  const free = new Set(before)
  const match = new Map<SheetProgram, SheetProgram>()
  const sameFile = (a: SheetProgram, b: SheetProgram) => docsOf(a).some((l) => docsOf(b).includes(l))
  const byName = new Map<string, SheetProgram[]>()
  for (const old of before) byName.set(baseKey(old), [...(byName.get(baseKey(old)) ?? []), old])
  const candidates = after.flatMap((now) => {
    const dates = new Set(now.departures.map((d) => d.date))
    return (byName.get(baseKey(now)) ?? []).map((old) => ({ now, old, score: (sameFile(now, old) ? 1000 : 0) + old.departures.filter((d) => dates.has(d.date)).length * 2 + (old.key === now.key ? 1 : 0) }))
  })
  for (const { now, old } of candidates.sort((a, b) => b.score - a.score)) {
    if (match.has(now) || !free.has(old)) continue
    match.set(now, old)
    free.delete(old)
  }
  for (const now of after) {
    const old = match.has(now) ? undefined : [...free].find((o) => sameFile(o, now))
    if (!old) continue
    match.set(now, old)
    free.delete(old)
  }
  // A daily tour that got a code, or another one, keeps its name.
  for (const now of after) {
    const old = !now.daily || match.has(now) ? undefined : [...free].find((o) => o.daily && o.tab === now.tab && o.name === now.name)
    if (!old) continue
    match.set(now, old)
    free.delete(old)
  }
  // Rows that used to be read as two programmes and are now one: the old one is part of it, not gone.
  const joined = new Map<SheetProgram, SheetProgram>()
  for (const old of free) {
    const now = after.find((n) => {
      const first = match.get(n)
      if (!first || n.tab !== old.tab || baseKey(n) !== baseKey(old) || old.links.some((l) => !n.links.includes(l))) return false
      const has = (list: SheetProgram) => old.departures.some((d) => list.departures.some((x) => x.date === d.date))
      return has(n) && !has(first)
    })
    if (now) joined.set(old, now)
  }
  return { match, joined, gone: [...free].filter((old) => !joined.has(old)) }
}

function values(before: Map<string, SheetDeparture>, after: SheetDeparture[], pick: (d: SheetDeparture) => number | undefined): ValueChange[] {
  const groups = new Map<string, ValueChange>()
  for (const d of after) {
    const old = before.get(d.date)
    if (!old || pick(old) === pick(d)) continue
    const key = `${pick(old)}|${pick(d)}`
    const group = groups.get(key) ?? { dates: [], from: pick(old), to: pick(d) }
    group.dates.push(d.date)
    groups.set(key, group)
  }
  return [...groups.values()]
}

export function diffPrograms(before: SheetProgram[], after: SheetProgram[], today: string): ProgramChange[] {
  const { match, joined, gone } = diffPairs(before, after)
  const out: ProgramChange[] = []
  const base = (p: SheetProgram) => ({ key: p.key, name: p.daily ? [p.daily.code, p.name].filter(Boolean).join(' ').slice(0, 200) : [p.name, p.remark].filter(Boolean).join(' · ').slice(0, 200), duration: p.duration, added: [], removed: [], prices: [], coms: [], newLinks: [] })

  for (const now of after) {
    const first = match.get(now)
    const parts = [...joined].flatMap(([part, whole]) => (whole === now ? [part] : []))
    const old = first && { ...first, departures: [first, ...parts].flatMap((p) => p.departures), links: [first, ...parts].flatMap((p) => p.links) }
    const dates = upcoming(now, today)
    if (!old) {
      if (dates.length || now.links.length || now.daily) out.push({ ...base(now), kind: 'NEW', added: dates, newLinks: now.links, note: now.note, ...(now.daily && { lines: rateLines(now.daily) }) })
      continue
    }
    const known = new Map(old.departures.map((d) => [d.date, d]))
    const present = new Set(dates.map((d) => d.date))
    const change: ProgramChange = {
      ...base(now),
      kind: 'CHANGED',
      added: dates.filter((d) => !known.has(d.date)),
      removed: upcoming(old, today).map((d) => d.date).filter((d) => !present.has(d)),
      prices: values(known, dates, (d) => d.price),
      coms: values(known, dates, (d) => d.com),
      newLinks: now.links.filter((l) => !old.links.includes(l)),
      note: now.note !== old.note ? now.note : undefined,
      transport: now.transport !== old.transport ? now.transport : undefined,
    }
    if (now.daily && old.daily) {
      const lines = [...(now.name === old.name ? [] : [`Tên: ${old.name} → ${now.name}`]), ...rateLines(now.daily, old.daily)]
      change.lines = lines
    }
    if (change.lines?.length || change.added.length || change.removed.length || change.prices.length || change.coms.length || change.newLinks.length || change.note || change.transport) out.push(change)
  }
  for (const old of gone) {
    const left = upcoming(old, today)
    if (left.length || old.daily) out.push({ ...base(old), kind: 'GONE', removed: left.map((d) => d.date), ...(old.daily && { lines: [] }) })
  }
  return [...out, ...tableChanges(before, after)]
}

/** Half the programmes missing at once is more often a table being edited than a real change. */
export const looksHalfDone = (before: SheetProgram[], after: SheetProgram[], today: string) => {
  const count = (list: SheetProgram[]) => list.filter((p) => running(p, today)).length
  return count(before) >= 4 && count(after) * 2 < count(before)
}
