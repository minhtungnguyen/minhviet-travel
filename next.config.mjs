/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
    // Public Media Library files (bucket media-public) used by Content Hub articles.
    remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' }],
  },
  async redirects() {
    return [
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
      // No team page yet. Temporary until /about has a leadership section.
      { source: '/brand/leadership', destination: '/about', permanent: false },
      // The "Ưu đãi" nav item pointed at /deals, which never existed (404).
      { source: '/deals', destination: '/uu-dai', permanent: true },
      { source: '/deals/:slug', destination: '/uu-dai/:slug', permanent: true },
    ]
  },
}

export default nextConfig
