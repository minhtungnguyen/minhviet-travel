import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { ShowroomListing } from '@/components/showroom/showroom-listing'
import { SHOWROOM_CONFIG } from '@/lib/showroom/showroom-config'
import { SITE_URL } from '@/constants/seo'

const config = SHOWROOM_CONFIG.HOTEL

/** Re-read published items from the database every 5 minutes (admin saves also revalidate this path). */
export const revalidate = 300

export const metadata: Metadata = {
  title: config.seoTitle,
  description: config.seoDescription,
  alternates: { canonical: config.basePath },
  openGraph: {
    title: config.seoTitle,
    description: config.seoDescription,
    url: `${SITE_URL}${config.basePath}`,
    images: [{ url: shareImage(config.heroImage) }],
    locale: 'vi_VN',
    type: 'website',
  },
}

export default function HotelsPage() {
  return <ShowroomListing kind="HOTEL" />
}
