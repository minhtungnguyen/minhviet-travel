import { ShowroomLandingPage, landingMetadata } from '@/components/showroom/showroom-pages'

export const generateMetadata = () => landingMetadata('combo')

/** Dates close and seat checks expire: refresh every 5 minutes. */
export const revalidate = 300

/** Showroom: products grouped by destination, Q&A, quote form. See docs/showroom/COMBO-VE-VUI-CHOI.md. */
export default function Page() {
  return <ShowroomLandingPage kind="combo" />
}
