import type { PromoBanner } from '@/lib/promo/promo-banners'

/**
 * Sample side banners for Vercel Preview builds and local dev only.
 * Previews have no database, so without these the new "cột dọc cạnh Hỏi đáp"
 * frames would stay empty and nobody could judge the look before deploy.
 * Production always reads Admin → Banner quảng cáo and never sees these
 * (getLiveBanners only falls back here when the Supabase env is missing
 * and VERCEL_ENV is not 'production').
 *
 * Image: owner-supplied standee of the Smart Hải Phòng citizen app
 * (Trung tâm Xúc tiến Du lịch TP Hải Phòng), used unchanged; the link is
 * the Google Play address its QR code points to.
 */
export const PREVIEW_SAMPLE_BANNERS: PromoBanner[] = [
  {
    id: 'preview-sample-smart-hai-phong',
    placement: 'FAQ_SIDE_RIGHT',
    imageDesktop: '/images/banner-mau/smart-hai-phong-standee.webp',
    imageMobile: null,
    alt: 'Ứng dụng công dân số Smart Hải Phòng: quét mã tải ứng dụng trên App Store và Google Play',
    linkUrl: 'https://play.google.com/store/apps/details?id=vn.vnpt.digo.vncitizens.tphaiphong&hl=vi',
    openInNewTab: true,
    isSponsored: false,
    sponsorName: null,
    utmSource: null,
    utmMedium: null,
    utmCampaign: null,
    targetPaths: [],
    startsAt: null,
    endsAt: null,
    position: 0,
    previewNote: 'Bản thử',
  },
]

export function shouldUsePreviewSamples(): boolean {
  const hasDb = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  return !hasDb && process.env.VERCEL_ENV !== 'production'
}
