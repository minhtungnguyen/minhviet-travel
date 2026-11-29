/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  async redirects() {
    return [
      // Vé máy bay: one page, /ve-may-bay. /flights was the old placeholder
      // linked from the header; booking itself happens on minhvietbooking.com.
      { source: '/flights', destination: '/ve-may-bay', permanent: true },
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
    ]
  },
}

export default nextConfig
