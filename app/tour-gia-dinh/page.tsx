import type { Metadata } from 'next'
import { AudienceLandingPage, audiencePageMetadata } from '@/components/audience-tours/audience-landing-page'

/** Brief mục 16. Content: Admin → Nội dung trang → key `tour-gia-dinh`. */
export async function generateMetadata(): Promise<Metadata> {
  return audiencePageMetadata('tour-gia-dinh')
}

export default function TourGiaDinhPage() {
  return <AudienceLandingPage pageKey="tour-gia-dinh" />
}
