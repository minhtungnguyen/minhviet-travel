import { PolicyDocumentPage, policyMetadata } from '@/components/support/policy-document'

export const revalidate = 300

export const generateMetadata = () => policyMetadata('huong-dan-thanh-toan')

export default function Page() {
  return <PolicyDocumentPage pageKey="huong-dan-thanh-toan" />
}
