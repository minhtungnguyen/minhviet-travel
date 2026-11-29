import { ShowroomDestinationPage, destinationMetadata, destinationStaticParams } from '@/components/showroom/showroom-pages'

type Params = { destinationSlug: string }

export const revalidate = 300

export function generateStaticParams() {
  return destinationStaticParams('combo')
}

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { destinationSlug } = await params
  return destinationMetadata('combo', destinationSlug)
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { destinationSlug } = await params
  return <ShowroomDestinationPage kind="combo" destinationSlug={destinationSlug} />
}
