import type { Metadata } from 'next'
import { GroupTourListingPage, groupTourListingMetadata } from '@/components/group-tours/group-tour-pages'

/** Re-read tours every 5 minutes (admin saves also revalidate this path). Past dates drop off on each refresh. */
export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  return groupTourListingMetadata('INTERNATIONAL')
}

export default function InternationalGroupToursPage() {
  return <GroupTourListingPage market="INTERNATIONAL" />
}
