/** One entry per non-empty line. */
export function parseLines(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.replace(/^[-•*]\s+/, '').trim())
    .filter(Boolean)
}

/** <input type="datetime-local"> works in Vietnam time (UTC+7, no DST). */
export function isoToVnLocal(iso: string | undefined | null): string {
  if (!iso) return ''
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000)
  return d.toISOString().slice(0, 16)
}

export function vnLocalToIso(value: string): string | undefined {
  if (!value) return undefined
  const d = new Date(`${value}:00+07:00`)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}
