import type { PromoBanner } from '@/lib/promo/promo-banners'

/**
 * Vercel Preview builds and local dev have no database, so the banner
 * frames would stay empty there. This mirrors exactly what
 * seeds/0030_faq_side_banner_smart_hai_phong.sql puts in production, so a
 * preview shows the page as it will look after deploy. Production always
 * reads Admin → Banner quảng cáo and never uses this list.
 */
export const PREVIEW_SAMPLE_BANNERS: PromoBanner[] = [
  {
    id: 'seed-0030-smart-hai-phong',
    placement: 'FAQ_SIDE_RIGHT',
    imageDesktop: '/images/banner/smart-hai-phong-standee.webp',
    imageMobile: null,
    alt: 'Ứng dụng công dân số Smart Hải Phòng: quét mã tải ứng dụng trên App Store và Google Play',
    linkUrl: 'https://play.google.com/store/apps/details?id=vn.vnpt.digo.vncitizens.tphaiphong&hl=vi',
    openInNewTab: true,
    isSponsored: false,
    sponsorName: null,
    badgeLabel: 'Thông tin hữu ích',
    utmSource: null,
    utmMedium: null,
    utmCampaign: null,
    targetPaths: [],
    startsAt: null,
    endsAt: null,
    position: 0,
  },
]

export function shouldUsePreviewSamples(): boolean {
  const hasDb = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  return !hasDb && process.env.VERCEL_ENV !== 'production'
}
