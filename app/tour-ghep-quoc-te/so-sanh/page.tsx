import { GroupTourComparePage, compareMetadata } from '@/components/group-tours/group-tour-compare-page'
import { parseCompareParam } from '@/lib/group-tours/compare-links'

export const metadata = compareMetadata

export default async function CompareToursPage({ searchParams }: { searchParams: Promise<{ tour?: string | string[] }> }) {
  const { tour } = await searchParams
  return <GroupTourComparePage market="INTERNATIONAL" slugs={parseCompareParam(tour)} />
}
