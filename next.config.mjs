import { PHASE_PRODUCTION_BUILD } from 'next/constants.js'
import { SECURITY_HEADERS } from './lib/security/headers.mjs'
import { assertProductionEnv } from './scripts/check-production-env.mjs'

const IMAGE_OPTIMIZATION_ON = process.env.IMAGE_OPTIMIZATION === 'on'

/** @type {import('next').NextConfig} */
const nextConfig = {
  // No "X-Powered-By: Next.js": visitors do not need to know what runs the site.
  poweredByHeader: false,
  experimental: {
    // proxy.ts also runs on /api, and Next then keeps only the first 10 MB of
    // a request body by default: bigger uploads reached the route cut off
    // (AI Import, 23/12/2026). Kept just above Nginx's client_max_body_size
    // (25m on the VPS), so Nginx stays the real outer limit.
    proxyClientMaxBodySize: 26 * 1024 * 1024,
  },
  images: {
    // Since 09/12/2026 the site runs on the BKNS VPS (scripts/vps/), where
    // Next's own optimizer (sharp) has no monthly quota. IMAGE_OPTIMIZATION=on
    // (set there) resizes and converts to WebP; anything else serves each
    // file as uploaded (the Vercel Hobby fallback: 5,000 transformations a
    // month, past that new sizes fail with HTTP 402).
    unoptimized: !IMAGE_OPTIMIZATION_ON,
    // WebP only: AVIF is much slower to encode on a 3-vCPU VPS.
    formats: ['image/webp'],
    // Up to 3840 so full-width photos stay sharp on 2x/3x and large screens
    // (owner saw softer photos at 1920 max on 09/12/2026).
    deviceSizes: [640, 828, 1200, 1920, 2560, 3840],
    // Small fixed-size thumbnails, avatars and the logo. No 384: many cards
    // crop landscape photos into portrait boxes (object-cover), which needs
    // more pixels than `sizes` says; without 384 a mid-size card gets 640 and
    // stays sharp instead of being upscaled (owner report 09/12/2026).
    imageSizes: [64, 128, 256],
    // No <Image> sets quality, so Next asks for its default 75 and the
    // optimizer uses the closest allowed value: 85 everywhere. WebP at 85 is
    // visually close to the original while still far lighter than the
    // multi-MB uploads.
    qualities: [85],
    // 31 days. Next 16 defaults to 4 hours. Changed images get new file names
    // (uploads are uuid-prefixed).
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
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }]
  },
  async redirects() {
    return [
      // One address for Google: the bare domain moves to www (owner 22/12/2026,
      // Search Console). Needs Nginx to pass the visitor's Host header; if it
      // does not, this rule simply never matches.
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'minhviettravel.com' }],
        destination: 'https://www.minhviettravel.com/:path*',
        permanent: true,
      },
      // Vé máy bay: one page, /ve-may-bay. /flights was the old placeholder
      // linked from the header; booking itself happens on minhvietbooking.com.
      { source: '/flights', destination: '/ve-may-bay', permanent: true },
      // Work order mục I (owner 20/12/2026): the 6 static sample tours were removed;
      // /tours is now the 3-type gateway. Temporary so the URLs can be reused later.
      { source: '/tour/:slug*', destination: '/tours', permanent: false },
      // Brief mục 18: /register was a form that created nothing. Business
      // accounts are requested (and confirmed by a person) on this page.
      { source: '/register', destination: '/tai-khoan-doanh-nghiep', permanent: true },
      // Mock search/booking flow (sample fares only) replaced by the booking
      // site. Temporary, in case an in-house engine returns later.
      { source: '/ve-may-bay/tim-kiem', destination: 'https://minhvietbooking.com', permanent: false },
      { source: '/ve-may-bay/:step(chi-tiet|dat-ve|thanh-toan|thanh-cong|that-bai)/:id*', destination: '/ve-may-bay', permanent: false },
      // Old "cẩm nang bay" links (articles never written under this URL): the
      // flight guides now live in Tin tức → Vé máy bay (CMS). Temporary, so
      // the target can move again without search engines caching it.
      { source: '/cam-nang-bay/:slug*', destination: '/tin-tuc/ve-may-bay', permanent: false },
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
