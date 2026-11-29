import { ShowroomProductPage, productMetadata, productStaticParams } from '@/components/showroom/showroom-pages'

type Params = { destinationSlug: string; productSlug: string }

export const revalidate = 300

export function generateStaticParams() {
  return productStaticParams('combo')
}

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { destinationSlug, productSlug } = await params
  return productMetadata('combo', destinationSlug, productSlug)
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { destinationSlug, productSlug } = await params
  return <ShowroomProductPage kind="combo" destinationSlug={destinationSlug} productSlug={productSlug} />
}
