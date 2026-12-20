import { PolicyDocumentPage, policyMetadata } from '@/components/support/policy-document'

export const revalidate = 300

export const generateMetadata = () => policyMetadata('doi-huy-hoan-tien')

export default function Page() {
  return <PolicyDocumentPage pageKey="doi-huy-hoan-tien" />
}
