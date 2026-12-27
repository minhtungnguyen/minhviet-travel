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
 */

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
  const tag = [input.newsLabel ? input.category : null, input.newsLabel || input.category].filter(Boolean).join(' · ')
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: 'linear-gradient(135deg, #0E47AC 0%, #173f8a 55%, #0b2f6e 100%)', color: '#fff', fontFamily: 'BVP' }}>
      <div style={{ position: 'absolute', right: -180, top: -160, width: 620, height: 620, borderRadius: 620, border: '2px solid rgba(225,188,110,0.35)' }} />
      <div style={{ position: 'absolute', right: -90, top: -70, width: 440, height: 440, borderRadius: 440, border: '2px solid rgba(30,168,233,0.35)' }} />
      <div style={{ position: 'absolute', left: 64, top: 52, display: 'flex' }}>
        <Logo src={logo} height={58} />
      </div>
      <div style={{ position: 'absolute', left: 64, top: 178, width: 940, display: 'flex', flexDirection: 'column' }}>
        <Tag text={tag} size={22} />
        <div style={{ display: 'flex', marginTop: 22, fontSize: titleFontSize(input.title, false), lineHeight: 1.16, fontWeight: 700 }}>{input.title}</div>
        <div style={{ display: 'flex', marginTop: 24, fontSize: 22, fontWeight: 500, color: '#cfe0ff' }}>Cập nhật {input.date}</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 64px', background: 'rgba(0,0,0,0.22)', borderTop: '3px solid #E1BC6E', fontSize: 22, fontWeight: 700 }}>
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
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', color: '#fff', fontFamily: 'BVP' }}>
      {/* eslint-disable-next-line jsx-a11y/alt-text, @next/next/no-img-element */}
      <img src={photo} width={1200} height={630} style={{ position: 'absolute', left: 0, top: 0 }} />
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1200, height: 630, display: 'flex', backgroundImage: 'linear-gradient(180deg, rgba(11,47,110,0) 25%, rgba(11,47,110,0.55) 52%, rgba(11,47,110,0.95) 100%)' }} />
      <div style={{ position: 'absolute', left: 18, top: 18, right: 18, bottom: 18, display: 'flex', border: '2px solid rgba(225,188,110,0.85)', borderRadius: 6 }} />
      <div style={{ position: 'absolute', left: 44, top: 40, display: 'flex' }}>
        <Logo src={logo} height={50} />
      </div>
      {input.credit ? (
        <div style={{ position: 'absolute', right: 30, top: 30, display: 'flex', fontSize: 13, fontWeight: 500, background: 'rgba(0,0,0,0.35)', padding: '3px 8px', borderRadius: 4 }}>Ảnh: {input.credit}</div>
      ) : null}
      <div style={{ position: 'absolute', left: 64, right: 76, bottom: 96, display: 'flex', flexDirection: 'column' }}>
        <Tag text={input.category} size={20} />
        <div style={{ display: 'flex', marginTop: 16, fontSize: titleFontSize(input.title, true), lineHeight: 1.15, fontWeight: 700, textShadow: '0 2px 12px rgba(0,0,0,0.35)' }}>{input.title}</div>
      </div>
      <div style={{ position: 'absolute', left: 64, right: 64, bottom: 40, display: 'flex', justifyContent: 'space-between', fontSize: 20, fontWeight: 700, color: '#e8efff' }}>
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
  const photo = input.photoSrc ? await loadDefaultOgImage(input.photoSrc) : null
  const tree = photo ? AnhKhung(input, logo, `data:image/jpeg;base64,${photo.toString('base64')}`) : BanTin(input, logo)
  const png = new ImageResponse(tree, {
    ...OG_SIZE,
    fonts: [
      { name: 'BVP', data: bold, weight: 700, style: 'normal' },
      { name: 'BVP', data: medium, weight: 500, style: 'normal' },
    ],
  })
  return sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 86 }).toBuffer()
}
