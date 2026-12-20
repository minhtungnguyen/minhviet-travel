import { PolicyDocumentPage, policyMetadata } from '@/components/support/policy-document'

export const revalidate = 300

export const generateMetadata = () => policyMetadata('dieu-kien-dich-vu')

export default function Page() {
  return <PolicyDocumentPage pageKey="dieu-kien-dich-vu" />
}
