import type { Metadata } from 'next'
import { AudienceLandingPage, audiencePageMetadata } from '@/components/audience-tours/audience-landing-page'

/** Brief mục 16. Content: Admin → Nội dung trang → key `team-building`. */
export async function generateMetadata(): Promise<Metadata> {
  return audiencePageMetadata('team-building')
}

export default function TeamBuildingPage() {
  return <AudienceLandingPage pageKey="team-building" />
}
