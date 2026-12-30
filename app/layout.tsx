import { Analytics } from '@vercel/analytics/next'
import { getHomepageContent } from '@/lib/cms/client'
import type { Metadata, Viewport } from 'next'
import { Inter, Plus_Jakarta_Sans } from 'next/font/google'
import { SkipLink } from '@/components/layout/skip-link'
import { SmoothAnchorScroll } from '@/components/layout/smooth-anchor-scroll'
import { AnnouncementModal } from '@/components/site/announcement-modal'
import { SITE_URL } from '@/constants/seo'
import { SiteInfoProvider } from '@/components/site/site-info-provider'
import { getSiteInfo, getTrackingConfig } from '@/lib/site-info/get-site-info'
import { getSiteMenu } from '@/lib/site-menu/get-site-menu'
import { getSiteFooter } from '@/lib/site-footer/get-site-footer'
import { SiteFooterProvider } from '@/components/site/site-footer-provider'
import { SiteMenuProvider } from '@/components/site/site-menu-provider'
import { getSitewideBanners } from '@/lib/promo/get-promo-banners'
import { getLiveAnnouncement } from '@/lib/announcements/get-live-announcement'
import { PromoPopup, SitewidePromosProvider } from '@/components/promo/sitewide-promos'
import { SiteJsonLd } from '@/components/seo/json-ld'
import { AttributionCapture } from '@/components/analytics/attribution-capture'
import { GoogleTagManager } from '@/components/analytics/google-tag-manager'
import { ConsentProvider } from '@/components/consent/consent-provider'
import { getConsentContent } from '@/lib/consent/get-consent'
import { getMascotContent } from '@/lib/mascot/get-mascot'
import { MascotProvider } from '@/components/mascot/mascot-provider'
import { EARLY_PHOTO_CLICK_SCRIPT } from '@/lib/media/early-photo-click'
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

/**
 * Site-wide fallback title/description for pages without their own: the
 * homepage SEO block in Admin → Nội dung trang → Trang chủ → SEO (brief
 * item 03: no hardcoded "ứng dụng AI"/"sang trọng" claim).
 */
export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getHomepageContent()
  return {
    metadataBase: new URL(SITE_URL),
    title: seo.title,
    description: seo.description,
    keywords: ['Minh Việt Travel', 'du lịch doanh nghiệp', 'MICE', 'tour đoàn', 'team building', 'du lịch Hải Phòng'],
  }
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
  const [siteInfo, sitewideBanners, siteMenu, siteFooter, announcement, tracking, mascot, consent] = await Promise.all([
    getSiteInfo(),
    getSitewideBanners(),
    getSiteMenu(),
    getSiteFooter(),
    getLiveAnnouncement(),
    getTrackingConfig(),
    getMascotContent(),
    getConsentContent(),
  ])
  return (
    <html
      lang="vi"
      className={`${inter.variable} ${jakarta.variable} bg-background`}
    >
      <body className="font-sans antialiased">
        {/* First in the body: photos clicked before the page is ready open as soon as it is. */}
        <script dangerouslySetInnerHTML={{ __html: EARLY_PHOTO_CLICK_SCRIPT }} />
        <ConsentProvider content={consent}>
        {/* Admin → Settings → Analytics: GTM container (GA4 runs inside it), only after "Đồng ý" on the consent bar. */}
        <GoogleTagManager config={tracking} />
        <SiteInfoProvider value={siteInfo}>
          <SiteMenuProvider value={siteMenu}>
            <SiteFooterProvider value={siteFooter}>
              <MascotProvider value={mascot}>
                <SitewidePromosProvider banners={sitewideBanners}>
                  <SkipLink />
                  {children}
                  <AnnouncementModal announcement={announcement} />
                  <PromoPopup />
                </SitewidePromosProvider>
              </MascotProvider>
            </SiteFooterProvider>
          </SiteMenuProvider>
        </SiteInfoProvider>
        <SiteJsonLd />
        <AttributionCapture />
        <SmoothAnchorScroll />
        {process.env.NODE_ENV === 'production' && <Analytics />}
        </ConsentProvider>
      </body>
    </html>
  )
}
