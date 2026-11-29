import { ShowroomDestinationPage, destinationMetadata, destinationStaticParams } from '@/components/showroom/showroom-pages'

type Params = { destinationSlug: string }

export const revalidate = 300

export function generateStaticParams() {
  return destinationStaticParams('ve-vui-choi')
}

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { destinationSlug } = await params
  return destinationMetadata('ve-vui-choi', destinationSlug)
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { destinationSlug } = await params
  return <ShowroomDestinationPage kind="ve-vui-choi" destinationSlug={destinationSlug} />
}
