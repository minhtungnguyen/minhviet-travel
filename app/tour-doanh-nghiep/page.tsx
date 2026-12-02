import type { Metadata } from 'next'
import { AudienceLandingPage, audiencePageMetadata } from '@/components/audience-tours/audience-landing-page'

/** Brief mục 16. Content: Admin → Nội dung trang → key `tour-doanh-nghiep`. */
export async function generateMetadata(): Promise<Metadata> {
  return audiencePageMetadata('tour-doanh-nghiep')
}

export default function TourDoanhNghiepPage() {
  return <AudienceLandingPage pageKey="tour-doanh-nghiep" />
}
