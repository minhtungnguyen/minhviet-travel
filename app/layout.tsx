import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter, Plus_Jakarta_Sans } from 'next/font/google'
import { SkipLink } from '@/components/layout/skip-link'
import { AnnouncementModal } from '@/components/site/announcement-modal'
import { SITE_URL } from '@/constants/seo'
import { SiteInfoProvider } from '@/components/site/site-info-provider'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { getSiteMenu } from '@/lib/site-menu/get-site-menu'
import { SiteMenuProvider } from '@/components/site/site-menu-provider'
import { getSitewideBanners } from '@/lib/promo/get-promo-banners'
import { getLiveAnnouncement } from '@/lib/announcements/get-live-announcement'
import { PromoPopup, SitewidePromosProvider } from '@/components/promo/sitewide-promos'
import { SiteJsonLd } from '@/components/seo/json-ld'
import { AttributionCapture } from '@/components/analytics/attribution-capture'
import './globals.css'

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-inter',
  display: 'swap',
})

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Minh Việt Travel — Kiến tạo hành trình, kết nối giá trị',
  description:
    'Đối tác tin cậy của doanh nghiệp, tổ chức & khách hàng cao cấp. Tour đoàn, MICE & Sự kiện, Khách sạn, Du thuyền, Vé máy bay, Visa và Bảo hiểm — trải nghiệm sang trọng, chuyên nghiệp, ứng dụng AI.',
  keywords: [
    'Minh Việt Travel',
    'du lịch doanh nghiệp',
    'MICE',
    'tour đoàn',
    'team building',
    'corporate travel',
    'du thuyền cao cấp',
  ],
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [siteInfo, sitewideBanners, siteMenu, announcement] = await Promise.all([getSiteInfo(), getSitewideBanners(), getSiteMenu(), getLiveAnnouncement()])
  return (
    <html
      lang="vi"
      className={`${inter.variable} ${jakarta.variable} bg-background`}
    >
      <body className="font-sans antialiased">
        <SiteInfoProvider value={siteInfo}>
          <SiteMenuProvider value={siteMenu}>
            <SitewidePromosProvider banners={sitewideBanners}>
              <SkipLink />
              {children}
              <AnnouncementModal announcement={announcement} />
              <PromoPopup />
            </SitewidePromosProvider>
          </SiteMenuProvider>
        </SiteInfoProvider>
        <SiteJsonLd />
        <AttributionCapture />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
