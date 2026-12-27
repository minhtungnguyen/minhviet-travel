import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { ShowroomListing } from '@/components/showroom/showroom-listing'
import { SHOWROOM_CONFIG } from '@/lib/showroom/showroom-config'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { SITE_URL } from '@/constants/seo'

const config = SHOWROOM_CONFIG.CRUISE

/** Re-read published items from the database every 5 minutes (admin saves also revalidate this path). */
export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const { seo, hero } = await getCmsPageContent('cruises')
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: config.basePath },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `${SITE_URL}${config.basePath}`,
      images: [{ url: shareImage(hero.image.src), alt: hero.image.alt }],
      locale: 'vi_VN',
      type: 'website',
    },
  }
}

export default function CruisesPage() {
  return <ShowroomListing kind="CRUISE" />
}
