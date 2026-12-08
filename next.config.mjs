import { PHASE_PRODUCTION_BUILD } from 'next/constants.js'
import { assertProductionEnv } from './scripts/check-production-env.mjs'

const IMAGE_OPTIMIZATION_ON = process.env.IMAGE_OPTIMIZATION === 'on'

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Vercel Hobby includes 5,000 image transformations a month; past that,
    // new sizes fail (HTTP 402) and the page shows only the alt text. Every
    // (image, width, quality, format) combination is one transformation, and
    // a cached one is transformed again once it is older than minimumCacheTTL.
    //
    // IMAGE_OPTIMIZATION=on turns Vercel's optimizer on with the lean settings
    // below. Anything else (the default) serves each file as it is, so images
    // always show, at the cost of heavier pages for big uploads.
    unoptimized: !IMAGE_OPTIMIZATION_ON,
    // WebP only: AVIF as a second format doubles transformations.
    formats: ['image/webp'],
    // Phones at 2x/3x get 828/1200, desktops 1920. Dropped 750, 1080, 2048,
    // 3840 (Next defaults), which mostly added near-duplicate transformations.
    deviceSizes: [640, 828, 1200, 1920],
    // Fixed-size thumbnails, avatars and the logo (64-384px incl. 2x).
    imageSizes: [64, 128, 256, 384],
    qualities: [75],
    // 31 days. Next 16 defaults to 4 hours: on a low-traffic site almost every
    // visit after that re-transforms the image and counts against the quota.
    // Changed images get new file names (uploads are uuid-prefixed).
    minimumCacheTTL: 2678400,
    // Public Media Library files (bucket media-public) used by Content Hub articles,
    // supplier media kits used in the cruise/hotel showroom (the person
    // distributes these products and approved using their photos), and
    // partner park photos and logos (Vé vui chơi).
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
      { protocol: 'https', hostname: 'ambassadorcruise.com', pathname: '/wp-content/**' },
      { protocol: 'https', hostname: 'sun-ecommerce-cdn.azureedge.net' },
      { protocol: 'https', hostname: 'static.vinwonders.com' },
    ],
  },
  async redirects() {
    return [
      // Vé máy bay: one page, /ve-may-bay. /flights was the old placeholder
      // linked from the header; booking itself happens on minhvietbooking.com.
      { source: '/flights', destination: '/ve-may-bay', permanent: true },
      // Brief mục 18: /register was a form that created nothing. Business
      // accounts are requested (and confirmed by a person) on this page.
      { source: '/register', destination: '/tai-khoan-doanh-nghiep', permanent: true },
      // Mock search/booking flow (sample fares only) replaced by the booking
      // site. Temporary, in case an in-house engine returns later.
      { source: '/ve-may-bay/tim-kiem', destination: 'https://minhvietbooking.com', permanent: false },
      { source: '/ve-may-bay/:step(chi-tiet|dat-ve|thanh-toan|thanh-cong|that-bai)/:id*', destination: '/ve-may-bay', permanent: false },
      // Flight guide articles were linked but never written (404).
      { source: '/cam-nang-bay/:slug*', destination: '/ve-may-bay#hoi-dap', permanent: false },
      // /tickets was the placeholder route before the real Vé vui chơi
      // module shipped (docs/mv-ticket/01-product-scope.md §5) — already
      // indexed via sitemap.ts, so redirect rather than break the URL.
      { source: '/tickets', destination: '/ve-vui-choi', permanent: true },
      // Header/footer/homepage linked to /brand/news* before the Content Hub
      // existed; those URLs returned 404 (CONTENT-HUB-AUDIT.md §6.1).
      { source: '/brand/news', destination: '/tin-tuc', permanent: true },
      // Individual stories are not written yet: temporary, so each one can
      // later point at its own article without a cached permanent redirect.
      { source: '/brand/news/:slug', destination: '/tin-tuc/tin-minh-viet', permanent: false },
      // Old footer links (brief mục 17): Đội ngũ is a block on /about, shown
      // once switched on; Tuyển dụng is /tuyen-dung. Temporary redirects.
      { source: '/brand/leadership', destination: '/about', permanent: false },
      { source: '/careers', destination: '/tuyen-dung', permanent: false },
      // The "Ưu đãi" nav item pointed at /deals, which never existed (404).
      { source: '/deals', destination: '/uu-dai', permanent: true },
      { source: '/deals/:slug', destination: '/uu-dai/:slug', permanent: true },
      // Footer "Hỗ trợ" used English placeholder paths that were never built
      // (brief mục 11-12). Temporary: the Vietnamese pages are the real ones.
      { source: '/faq', destination: '/hoi-dap', permanent: false },
      { source: '/policy/terms', destination: '/dieu-khoan', permanent: false },
      { source: '/policy/privacy', destination: '/chinh-sach-bao-mat', permanent: false },
      { source: '/policy/payment', destination: '/huong-dan-thanh-toan', permanent: false },
      // Brief mục 16: the menu used to send these two to the shared /tours
      // list (which ignored ?type). Each now has its own page.
      { source: '/tours', has: [{ type: 'query', key: 'type', value: 'corporate' }], destination: '/tour-doanh-nghiep', permanent: true },
      { source: '/tours', has: [{ type: 'query', key: 'type', value: 'family' }], destination: '/tour-gia-dinh', permanent: true },
      // Brief mục 23: "Thuê xe" used to open the contact form (mục 13). Any
      // link still saved that way (published menu/footer/homepage in the CMS,
      // shared links) now lands on the real page. Temporary on purpose.
      { source: '/contact', has: [{ type: 'query', key: 'dich-vu', value: 'car-rental' }], destination: '/car-rental', permanent: false },
    ]
  },
}

export default function config(phase) {
  // Fails a production `next build` when lead delivery / APP_URL would be
  // broken at runtime (scripts/check-production-env.mjs). Dev is untouched.
  if (phase === PHASE_PRODUCTION_BUILD) assertProductionEnv()
  return nextConfig
}
