/** How long customers wait. The median, so one message found days late does not hide a good week. */
export function medianReplyMinutes(requests: { receivedAt: string; sentAt: string | null }[]): number | null {
  const waits = requests.flatMap((r) => (r.sentAt ? [(Date.parse(r.sentAt) - Date.parse(r.receivedAt)) / 60_000] : [])).sort((a, b) => a - b)
  if (!waits.length) return null
  const mid = Math.floor(waits.length / 2)
  return waits.length % 2 ? waits[mid] : (waits[mid - 1] + waits[mid]) / 2
}

export function waitText(minutes: number): string {
  const m = Math.max(1, Math.round(minutes))
  if (m < 60) return `${m} phút`
  if (m < 1440) return m % 60 ? `${Math.floor(m / 60)} giờ ${m % 60} phút` : `${m / 60} giờ`
  return `${Math.round(m / 1440)} ngày`
}
