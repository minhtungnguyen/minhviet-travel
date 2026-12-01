import { PolicyDocumentPage, policyMetadata } from '@/components/support/policy-document'

export const revalidate = 300

export const generateMetadata = () => policyMetadata('chinh-sach-bao-mat')

export default function Page() {
  return <PolicyDocumentPage pageKey="chinh-sach-bao-mat" />
}
