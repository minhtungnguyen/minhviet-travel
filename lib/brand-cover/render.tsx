import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { ImageResponse } from 'next/og'
import { loadDefaultOgImage, OG_SIZE } from '@/lib/seo/default-og-image'
import { titleFontSize } from '@/lib/brand-cover/cover'

/**
 * Draws one brand cover (1200×630 JPEG, the size Facebook/Zalo show best).
 * Mẫu "Bản tin" without a photo, mẫu "Ảnh + khung" with one. Same fonts and
 * logo as the default share card (app/opengraph-image.tsx).
 *
 * `card` draws 1200×750 (16:10) instead, for cards and article pages. Those
 * boxes are 16:10, 16:9 or 4:3, so text keeps CARD_SIDE / CARD_EDGE away
 * from the edges and is never cut; no gold frame, which would be.
 */

const CARD_SIZE = { width: 1200, height: 750 } as const
/** 4:3 cuts 100 px off each side. */
const CARD_SIDE = 104
/** 16:9 cuts 37 px off the top and bottom. */
const CARD_EDGE = 74

export type CoverInput = {
  title: string
  category: string
  /** "Bản tin" label before the category on the brand template ('' = none). */
  newsLabel: string
  date: string
  footerLeft: string
  hotline: string
  /** Address of a Kho ảnh bìa photo; null = "Bản tin". */
  photoSrc: string | null
  credit?: string
  /** 16:10 drawing for cards and article pages. */
  card?: boolean
}

const NAVY = '#0b2f6e'
const GOLD = 'linear-gradient(90deg, #E1BC6E, #BA873D)'

let assets: Promise<{ logo: string; bold: Buffer; medium: Buffer }> | null = null
function loadAssets() {
  assets ??= (async () => {
    const fonts = path.join(process.cwd(), 'assets/fonts/program-pdf')
    const [logo, bold, medium] = await Promise.all([
      readFile(path.join(process.cwd(), 'public/logo-minhviet.png')),
      readFile(path.join(fonts, 'BeVietnamPro-Bold.ttf')),
      readFile(path.join(fonts, 'BeVietnamPro-Medium.ttf')),
    ])
    return { logo: `data:image/png;base64,${logo.toString('base64')}`, bold, medium }
  })()
  return assets
}

function Logo({ src, height }: { src: string; height: number }) {
  return (
    <div style={{ display: 'flex', background: '#fff', borderRadius: 14, padding: '10px 16px', boxShadow: '0 6px 20px rgba(0,0,0,0.25)' }}>
      {/* eslint-disable-next-line jsx-a11y/alt-text, @next/next/no-img-element */}
      <img src={src} height={height} width={Math.round(height * 2.224)} />
    </div>
  )
}

function Tag({ text, size }: { text: string; size: number }) {
  return (
    <div style={{ display: 'flex', alignSelf: 'flex-start', background: GOLD, color: NAVY, fontWeight: 700, fontSize: size, letterSpacing: 2, padding: '7px 18px', borderRadius: 6, textTransform: 'uppercase' }}>{text}</div>
  )
}

function BanTin(input: CoverInput, logo: string) {
  const card = input.card
  const side = card ? CARD_SIDE : 64
  const tag = [input.newsLabel ? input.category : null, input.newsLabel || input.category].filter(Boolean).join(' · ')
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: 'linear-gradient(135deg, #0E47AC 0%, #173f8a 55%, #0b2f6e 100%)', color: '#fff', fontFamily: 'BVP' }}>
      <div style={{ position: 'absolute', right: -180, top: -160, width: 620, height: 620, borderRadius: 620, border: '2px solid rgba(225,188,110,0.35)' }} />
      <div style={{ position: 'absolute', right: -90, top: -70, width: 440, height: 440, borderRadius: 440, border: '2px solid rgba(30,168,233,0.35)' }} />
      <div style={{ position: 'absolute', left: side, top: card ? CARD_EDGE : 52, display: 'flex' }}>
        <Logo src={logo} height={card ? 66 : 58} />
      </div>
      <div style={{ position: 'absolute', left: side, top: card ? 222 : 178, width: card ? 1200 - 2 * CARD_SIDE : 940, display: 'flex', flexDirection: 'column' }}>
        <Tag text={tag} size={card ? 25 : 22} />
        <div style={{ display: 'flex', marginTop: 22, fontSize: titleFontSize(input.title, false) + (card ? 8 : 0), lineHeight: 1.16, fontWeight: 700 }}>{input.title}</div>
        <div style={{ display: 'flex', marginTop: 24, fontSize: card ? 25 : 22, fontWeight: 500, color: '#cfe0ff' }}>Cập nhật {input.date}</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: card ? 116 : 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: card ? `0 ${CARD_SIDE}px 30px` : '0 64px', background: 'rgba(0,0,0,0.22)', borderTop: '3px solid #E1BC6E', fontSize: card ? 26 : 22, fontWeight: 700 }}>
        <span>{input.footerLeft}</span>
        <div style={{ display: 'flex' }}>
          <span>Hotline&nbsp;</span>
          <span style={{ color: '#E1BC6E' }}>{input.hotline}</span>
        </div>
      </div>
    </div>
  )
}

function AnhKhung(input: CoverInput, logo: string, photo: string) {
  const card = input.card
  const { width, height } = card ? CARD_SIZE : OG_SIZE
  const side = card ? CARD_SIDE : 64
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', color: '#fff', fontFamily: 'BVP' }}>
      {/* eslint-disable-next-line jsx-a11y/alt-text, @next/next/no-img-element */}
      <img src={photo} width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} />
      <div style={{ position: 'absolute', left: 0, top: 0, width, height, display: 'flex', backgroundImage: 'linear-gradient(180deg, rgba(11,47,110,0) 25%, rgba(11,47,110,0.55) 52%, rgba(11,47,110,0.95) 100%)' }} />
      {card ? null : <div style={{ position: 'absolute', left: 18, top: 18, right: 18, bottom: 18, display: 'flex', border: '2px solid rgba(225,188,110,0.85)', borderRadius: 6 }} />}
      <div style={{ position: 'absolute', left: card ? CARD_SIDE : 44, top: card ? CARD_EDGE : 40, display: 'flex' }}>
        <Logo src={logo} height={card ? 62 : 50} />
      </div>
      {input.credit ? (
        <div style={{ position: 'absolute', right: card ? CARD_SIDE : 30, top: card ? CARD_EDGE : 30, display: 'flex', fontSize: card ? 17 : 13, fontWeight: 500, background: 'rgba(0,0,0,0.35)', padding: '3px 8px', borderRadius: 4 }}>Ảnh: {input.credit}</div>
      ) : null}
      <div style={{ position: 'absolute', left: side, right: card ? CARD_SIDE : 76, bottom: card ? 132 : 96, display: 'flex', flexDirection: 'column' }}>
        <Tag text={input.category} size={card ? 25 : 20} />
        <div style={{ display: 'flex', marginTop: 16, fontSize: titleFontSize(input.title, true) + (card ? 8 : 0), lineHeight: 1.15, fontWeight: 700, textShadow: '0 2px 12px rgba(0,0,0,0.35)' }}>{input.title}</div>
      </div>
      <div style={{ position: 'absolute', left: side, right: side, bottom: card ? CARD_EDGE : 40, display: 'flex', justifyContent: 'space-between', fontSize: card ? 25 : 20, fontWeight: 700, color: '#e8efff' }}>
        <span>{input.footerLeft} · {input.date}</span>
        <div style={{ display: 'flex' }}>
          <span>Hotline&nbsp;</span>
          <span style={{ color: '#E1BC6E' }}>{input.hotline}</span>
        </div>
      </div>
    </div>
  )
}

export async function renderBrandCover(input: CoverInput): Promise<Buffer> {
  const { logo, bold, medium } = await loadAssets()
  const size = input.card ? CARD_SIZE : OG_SIZE
  const photo = input.photoSrc ? await loadDefaultOgImage(input.photoSrc, size) : null
  const tree = photo ? AnhKhung(input, logo, `data:image/jpeg;base64,${photo.toString('base64')}`) : BanTin(input, logo)
  const png = new ImageResponse(tree, {
    ...size,
    fonts: [
      { name: 'BVP', data: bold, weight: 700, style: 'normal' },
      { name: 'BVP', data: medium, weight: 500, style: 'normal' },
    ],
  })
  return sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 86 }).toBuffer()
}
