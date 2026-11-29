import type { Metadata } from 'next'
import { ShowroomListing } from '@/components/showroom/showroom-listing'
import { SHOWROOM_CONFIG } from '@/lib/showroom/showroom-config'
import { SITE_URL } from '@/constants/seo'

const config = SHOWROOM_CONFIG.CRUISE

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
    images: [{ url: config.heroImage }],
    locale: 'vi_VN',
    type: 'website',
  },
}

export default function CruisesPage() {
  return <ShowroomListing kind="CRUISE" />
}
