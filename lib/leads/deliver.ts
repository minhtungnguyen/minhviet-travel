/**
 * Channel-agnostic delivery for public submissions (leads, newsletter).
 *
 * The previous behaviour returned "success" to the visitor whenever
 * `LEADS_WEBHOOK_URL` was unset, while the lead only reached a server
 * log line — i.e. it was silently lost. This module makes the outcome
 * explicit:
 *   - no channel configured  -> `not_configured` (caller must show an error)
 *   - every channel failed   -> `failed`         (caller must show an error)
 *   - at least one succeeded -> `delivered`      (honest success)
 *
 * Channels run in parallel and independently, so a webhook outage never
 * blocks the database write (and vice versa).
 */

export type DeliveryChannel<T> = {
  name: string
  deliver: (item: T) => Promise<void>
}

export type DeliveryResult =
  | { status: 'not_configured' }
  | { status: 'delivered'; delivered: string[]; failed: { channel: string; error: string }[] }
  | { status: 'failed'; failed: { channel: string; error: string }[] }

export async function deliverToChannels<T>(channels: DeliveryChannel<T>[], item: T): Promise<DeliveryResult> {
  if (channels.length === 0) return { status: 'not_configured' }

  const settled = await Promise.allSettled(channels.map((channel) => channel.deliver(item)))

  const delivered: string[] = []
  const failed: { channel: string; error: string }[] = []
  settled.forEach((outcome, index) => {
    const name = channels[index].name
    if (outcome.status === 'fulfilled') delivered.push(name)
    else failed.push({ channel: name, error: outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason) })
  })

  return delivered.length > 0 ? { status: 'delivered', delivered, failed } : { status: 'failed', failed }
}

/** POSTs JSON to a webhook and treats any non-2xx response as a failure. */
export function webhookChannel<T>(name: string, url: string, toBody: (item: T) => unknown = (item) => item): DeliveryChannel<T> {
  return {
    name,
    async deliver(item) {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(toBody(item)),
        signal: AbortSignal.timeout(8000),
      })
      if (!response.ok) throw new Error(`${name} responded with status ${response.status}`)
    },
  }
}
