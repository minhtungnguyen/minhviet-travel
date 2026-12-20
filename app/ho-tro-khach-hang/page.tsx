import { PolicyDocumentPage, policyMetadata } from '@/components/support/policy-document'

export const revalidate = 300

export const generateMetadata = () => policyMetadata('ho-tro-khach-hang')

export default function Page() {
  return <PolicyDocumentPage pageKey="ho-tro-khach-hang" />
}
