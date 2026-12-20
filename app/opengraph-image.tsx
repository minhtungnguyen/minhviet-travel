import { readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { ImageResponse } from 'next/og'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { loadDefaultOgImage, OG_SIZE } from '@/lib/seo/default-og-image'

/**
 * Ảnh chia sẻ mặc định cho MỌI trang không có ảnh riêng (Next tự gắn
 * og:image, trang có ảnh riêng vẫn dùng ảnh của nó).
 * 1) Có ảnh trong Admin → Cài đặt → SEO ("seo.default_og_image") → dùng ảnh đó.
 * 2) Chưa có → thẻ thương hiệu: logo + câu giới thiệu trên nền xanh.
 */
export const alt = 'Minh Việt Travel'
export const size = OG_SIZE
export const contentType = 'image/jpeg'
export const revalidate = 3600

export default async function OpengraphImage() {
  const site = await getSiteInfo()
  const configured = await loadDefaultOgImage(site.defaultOgImage)
  if (configured) {
    return new Response(new Uint8Array(configured), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600, s-maxage=3600' },
    })
  }

  const fonts = path.join(process.cwd(), 'assets/fonts/program-pdf')
  const [logo, bold, medium] = await Promise.all([
    readFile(path.join(process.cwd(), 'public/logo-minhviet.png')),
    readFile(path.join(fonts, 'BeVietnamPro-Bold.ttf')),
    readFile(path.join(fonts, 'BeVietnamPro-Medium.ttf')),
  ])
  const card = new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #EAF4FC 0%, #FFFFFF 55%, #FBF1D6 100%)', fontFamily: 'BVP' }}>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <img src={`data:image/png;base64,${logo.toString('base64')}`} width={640} height={288} />
        <div style={{ display: 'flex', marginTop: 28, fontSize: 40, fontWeight: 700, color: '#182987' }}>Kiến tạo hành trình, kết nối giá trị</div>
        <div style={{ display: 'flex', marginTop: 14, fontSize: 28, fontWeight: 500, color: '#4B5563' }}>Tour ghép · Tour đoàn · Vé máy bay · Khách sạn · Visa</div>
        <div style={{ display: 'flex', marginTop: 26, fontSize: 30, fontWeight: 700, color: '#B8860B' }}>{site.websiteDisplay} · {site.hotline.display}</div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: 'BVP', data: bold, weight: 700, style: 'normal' },
        { name: 'BVP', data: medium, weight: 500, style: 'normal' },
      ],
    },
  )
  // Thẻ thương hiệu cũng xuất JPEG để cùng loại với ảnh nhân viên chọn.
  const jpeg = await sharp(Buffer.from(await card.arrayBuffer())).jpeg({ quality: 88 }).toBuffer()
  return new Response(new Uint8Array(jpeg), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600, s-maxage=3600' },
  })
}
