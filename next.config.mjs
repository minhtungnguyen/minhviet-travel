import { PHASE_PRODUCTION_BUILD } from 'next/constants.js'
import { assertProductionEnv } from './scripts/check-production-env.mjs'

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  async redirects() {
    return [
      // /tickets was the placeholder route before the real Vé vui chơi
      // module shipped (docs/mv-ticket/01-product-scope.md §5) — already
      // indexed via sitemap.ts, so redirect rather than break the URL.
      { source: '/tickets', destination: '/ve-vui-choi', permanent: true },
    ]
  },
}

export default function config(phase) {
  // Fails a production `next build` when lead delivery / APP_URL would be
  // broken at runtime (scripts/check-production-env.mjs). Dev is untouched.
  if (phase === PHASE_PRODUCTION_BUILD) assertProductionEnv()
  return nextConfig
}
