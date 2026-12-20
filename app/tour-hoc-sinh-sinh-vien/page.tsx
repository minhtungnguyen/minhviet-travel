import type { Metadata } from 'next'
import { AudienceLandingPage, audiencePageMetadata } from '@/components/audience-tours/audience-landing-page'

/** Owner 20/12/2026. Content: Admin → Nội dung trang → key `tour-hoc-sinh-sinh-vien`. */
export async function generateMetadata(): Promise<Metadata> {
  return audiencePageMetadata('tour-hoc-sinh-sinh-vien')
}

export default function TourHocSinhSinhVienPage() {
  return <AudienceLandingPage pageKey="tour-hoc-sinh-sinh-vien" />
}
