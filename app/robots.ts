import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/constants/seo'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Private or per-user areas: no value in search results.
      disallow: ['/admin', '/api/', '/login', '/register', '/forgot-password', '/reset-password', '/xac-thuc-2-lop', '/auth/'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
