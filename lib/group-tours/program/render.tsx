import 'server-only'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import { Font, renderToBuffer } from '@react-pdf/renderer'
import QRCode from 'qrcode'
import sharp from 'sharp'
import { ProgramDocument, type ProgramImages } from '@/lib/group-tours/program/document'
import { buildProgramModel, type ProgramSite } from '@/lib/group-tours/program/model'
import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'
import type { WithPickups } from '@/lib/group-tour-pickups/public'
import { libraryStoragePath } from '@/lib/media/library-url'
import { readLibraryFile } from '@/lib/media/media-store'
import type { GroupTour, GroupTourDeparture } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * Server side of the "Chương trình tour chi tiết" PDF: fonts, photos (WebP →
 * JPEG with sharp, since the PDF engine reads JPEG/PNG only), QR codes, then
 * renderToBuffer. Built on request from the saved tour, so an edited tour
 * gets a new file at once; finished files are kept in memory per tour version.
 */

const FONT_DIR = path.join(process.cwd(), 'assets', 'fonts', 'program-pdf')
let fontsReady = false
function registerFonts() {
  if (fontsReady) return
  Font.register({
    family: 'BVP',
    fonts: [
      { src: path.join(FONT_DIR, 'BeVietnamPro-Regular.ttf') },
      { src: path.join(FONT_DIR, 'BeVietnamPro-Medium.ttf'), fontWeight: 500 },
      { src: path.join(FONT_DIR, 'BeVietnamPro-SemiBold.ttf'), fontWeight: 600 },
      { src: path.join(FONT_DIR, 'BeVietnamPro-Bold.ttf'), fontWeight: 700 },
    ],
  })
  Font.register({ family: 'PJS', fonts: [{ src: path.join(FONT_DIR, 'PlusJakartaSans-ExtraBold.ttf'), fontWeight: 800 }] })
  // Vietnamese words are short: never hyphenate.
  Font.registerHyphenationCallback((word) => [word])
  fontsReady = true
}

const PUBLIC_DIR = path.join(process.cwd(), 'public')
const MAX_IMAGE_BYTES = 15 * 1024 * 1024

/**
 * Only two kinds of source (no request to arbitrary hosts):
 * a file under /public ("/images/..."), or the public Media Library.
 */
async function readSource(src: string): Promise<Buffer | null> {
  if (libraryStoragePath(src)) return readLibraryFile(src, MAX_IMAGE_BYTES)
  if (src.startsWith('/') && !src.startsWith('//')) {
    const file = path.normalize(path.join(PUBLIC_DIR, decodeURIComponent(src.split('?')[0])))
    if (!file.startsWith(PUBLIC_DIR + path.sep)) return null
    return readFile(file).catch(() => null)
  }
  return null
}

async function toJpegDataUri(src: string | undefined, width: number): Promise<string | undefined> {
  if (!src) return undefined
  const raw = await readSource(src)
  if (!raw) return undefined
  try {
    const jpeg = await sharp(raw).rotate().resize({ width, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer()
    return `data:image/jpeg;base64,${jpeg.toString('base64')}`
  } catch {
    return undefined
  }
}

const qr = (text: string) => QRCode.toDataURL(text, { margin: 1, width: 300, color: { dark: '#0E3F8F', light: '#FFFFFF' } })

export type ProgramInput = {
  tour: GroupTour & WithPickups
  tourUrl: string
  zaloUrl?: string
  site: ProgramSite
  texts: GroupTourPageContent['program']
  giftTexts: GroupTourPageContent['gifts']
  pickupTexts: GroupTourPageContent['pickup']
  askLabel?: string
  today: string
}

const cache = new Map<string, Buffer>()
const CACHE_MAX = 40

/** Same tour version + same pickup points + same texts + same day = same file. */
function cacheKey(input: ProgramInput) {
  return JSON.stringify([input.tour.id, input.tour.updatedAt ?? '', input.today, input.site, input.texts, input.giftTexts, input.pickupTexts, input.tour.pickups, input.zaloUrl, input.tourUrl, input.tour.internalCode, input.askLabel, input.tour.departures.map((d) => [d.status, (d as GroupTourDeparture).askSeats])])
}

export async function renderProgramPdf(input: ProgramInput, options: { useCache?: boolean } = {}): Promise<Buffer> {
  const key = cacheKey(input)
  if (options.useCache !== false) {
    const hit = cache.get(key)
    if (hit) return hit
  }
  registerFonts()
  const model = buildProgramModel(input.tour, { today: input.today, site: input.site, texts: input.texts, giftTexts: input.giftTexts, pickupTexts: input.pickupTexts, askLabel: input.askLabel })
  const [logo, cover, side1, side2, qrZalo, qrTour] = await Promise.all([
    // PNG kept as PNG: the logo is transparent (JPEG would paint it black).
    readFile(path.join(PUBLIC_DIR, 'logo-minhviet.png')).then((b) => `data:image/png;base64,${b.toString('base64')}`),
    toJpegDataUri(input.tour.gallery[0]?.src, 1600),
    toJpegDataUri(input.tour.gallery[1]?.src, 700),
    toJpegDataUri(input.tour.gallery[2]?.src, 700),
    input.zaloUrl ? qr(input.zaloUrl) : Promise.resolve(undefined),
    qr(input.tourUrl),
  ])
  const images: ProgramImages = { logo, cover, side: [side1, side2].filter((x): x is string => Boolean(x)), qrZalo, qrTour }
  const pdf = await renderToBuffer(<ProgramDocument m={model} img={images} />)
  if (options.useCache !== false) {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string)
    cache.set(key, pdf)
  }
  return pdf
}
