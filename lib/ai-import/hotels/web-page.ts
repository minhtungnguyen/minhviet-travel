import 'server-only'
import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import type { LookupFunction } from 'node:net'
import { checkWebsiteUrl, isPublicAddress, pageToText } from '@/lib/ai-import/hotels/url-guard'

const MAX_BYTES = 3 * 1024 * 1024
const TIMEOUT_MS = 15_000
const MAX_REDIRECTS = 3

export type WebPage = { ok: true; url: string; text: string } | { ok: false; url: string; reason: string }

/**
 * DNS lookup that refuses private addresses. Used as the socket's own lookup,
 * so the address checked is the address connected to (no DNS rebinding).
 */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, '', 4)
    const list = (Array.isArray(addresses) ? addresses : [addresses]) as LookupAddress[]
    const bad = list.find((entry) => !isPublicAddress(entry.address))
    if (bad || list.length === 0) return callback(new Error('Địa chỉ không phải trang công khai'), '', 4)
    if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list)
    callback(null, list[0].address, list[0].family)
  })
}

function getOnce(url: URL): Promise<{ status: number; location?: string; type: string; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http
    const request = client.get(
      url,
      {
        lookup: safeLookup,
        timeout: TIMEOUT_MS,
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; MinhVietTravelBot/1.0; doc trang khach san cho nhan vien)', accept: 'text/html,application/xhtml+xml' },
      },
      (response) => {
        const status = response.statusCode ?? 0
        const type = String(response.headers['content-type'] ?? '')
        if (status >= 300 && status < 400) {
          response.resume()
          return resolve({ status, location: response.headers.location, type, body: Buffer.alloc(0) })
        }
        const chunks: Buffer[] = []
        let size = 0
        response.on('data', (chunk: Buffer) => {
          size += chunk.length
          if (size > MAX_BYTES) {
            request.destroy(new Error('Trang quá lớn'))
            return
          }
          chunks.push(chunk)
        })
        response.on('end', () => resolve({ status, type, body: Buffer.concat(chunks) }))
        response.on('error', reject)
      },
    )
    request.on('timeout', () => request.destroy(new Error('Trang trả lời quá lâu')))
    request.on('error', reject)
  })
}

/** Fetches the hotel's official page as text. Never throws: a failure becomes a note for the reviewer. */
export async function fetchHotelPage(raw: string): Promise<WebPage> {
  const checked = checkWebsiteUrl(raw)
  if (!checked.ok) return { ok: false, url: raw, reason: checked.reason }
  let url = checked.url
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await getOnce(url)
      if (res.status >= 300 && res.status < 400) {
        if (!res.location) return { ok: false, url: url.toString(), reason: `Trang chuyển hướng không rõ đích (${res.status}).` }
        const next = checkWebsiteUrl(new URL(res.location, url).toString())
        if (!next.ok) return { ok: false, url: url.toString(), reason: `Trang chuyển sang địa chỉ không hợp lệ: ${next.reason}` }
        url = next.url
        continue
      }
      if (res.status !== 200) return { ok: false, url: url.toString(), reason: `Trang trả lỗi ${res.status}.` }
      if (res.type && !/html|text\/plain/i.test(res.type)) return { ok: false, url: url.toString(), reason: `Link không phải trang web (${res.type.split(';')[0]}).` }
      const text = pageToText(res.body.toString('utf8'))
      if (text.length < 200) return { ok: false, url: url.toString(), reason: 'Trang gần như không có chữ (có thể trang chạy bằng JavaScript). Hãy tải fact sheet PDF thay cho link.' }
      return { ok: true, url: url.toString(), text }
    }
    return { ok: false, url: url.toString(), reason: 'Trang chuyển hướng quá nhiều lần.' }
  } catch (error) {
    return { ok: false, url: url.toString(), reason: error instanceof Error ? error.message.slice(0, 200) : 'Không tải được trang.' }
  }
}
