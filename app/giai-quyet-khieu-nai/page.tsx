import { PolicyDocumentPage, policyMetadata } from '@/components/support/policy-document'

export const revalidate = 300

export const generateMetadata = () => policyMetadata('giai-quyet-khieu-nai')

export default function Page() {
  return <PolicyDocumentPage pageKey="giai-quyet-khieu-nai" />
}
