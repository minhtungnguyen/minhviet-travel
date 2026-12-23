import 'server-only'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import { renderToBuffer } from '@react-pdf/renderer'
import QRCode from 'qrcode'
import { registerFonts, toJpegDataUri } from '@/lib/group-tours/program/render'
import { LetterDocument } from '@/lib/student-tours/letter/document'
import type { LetterModel } from '@/lib/student-tours/letter/model'

/**
 * Tạo file PDF thư ngỏ từ model (dùng chung phông, cách đổi ảnh WebP → JPEG
 * với PDF chương trình tour ghép). Cùng nội dung = cùng file, giữ trong bộ nhớ.
 */

const qr = (text: string) => QRCode.toDataURL(text, { margin: 1, width: 300, color: { dark: '#0B1F5C', light: '#FFFFFF' } })

const cache = new Map<string, Buffer>()
const CACHE_MAX = 6

export async function renderLetterPdf(m: LetterModel, links: { pageUrl: string; zaloUrl?: string }): Promise<Buffer> {
  const key = JSON.stringify([m, links])
  const hit = cache.get(key)
  if (hit) return hit
  registerFonts()
  const programs = m.levels.flatMap((l) => l.programs)
  const gallery = await Promise.all(m.gallery.map((src) => toJpegDataUri(src, 520)))
  const [logo, cover, qrPage, qrZalo, ...thumbs] = await Promise.all([
    readFile(path.join(process.cwd(), 'public', 'logo-minhviet.png')).then((b) => `data:image/png;base64,${b.toString('base64')}`),
    toJpegDataUri(m.cover?.src, 1400),
    qr(links.pageUrl),
    links.zaloUrl ? qr(links.zaloUrl) : Promise.resolve(undefined),
    ...programs.map((p) => toJpegDataUri(p.thumb, 300)),
  ])
  const pdf = await renderToBuffer(<LetterDocument m={m} img={{ logo, cover, qrPage, qrZalo, thumbs, gallery: gallery.filter((g): g is string => Boolean(g)) }} />)
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string)
  cache.set(key, pdf)
  return pdf
}
