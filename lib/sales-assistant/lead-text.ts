import type { AdminLead } from '@/lib/leads/admin-leads'
import { maskCustomerText } from '@/lib/sales-assistant/privacy'

/** Form fields that say who the customer is or where they came from, not what they want. */
const NOT_THE_WISH = /^(họ|tên|số điện thoại|điện thoại|email|zalo|đơn vị|công ty|tổ chức|nguồn|trang|link|đường dẫn|chiến dịch|đồng ý|attribution|utm)/i

/** What the customer asked on a web form, as text for the assistant, with the person hidden. */
export function leadQuestion(lead: Pick<AdminLead, 'fullName' | 'organization' | 'message' | 'details'>): string {
  const own = new Set([lead.fullName, lead.organization, lead.message].filter(Boolean))
  const facts = lead.details.filter((d) => !NOT_THE_WISH.test(d.label) && !own.has(d.value) && !/^https?:/.test(d.value)).map((d) => `${d.label}: ${d.value}`)
  return maskCustomerText([lead.message, ...facts].filter(Boolean).join('\n').slice(0, 5000), [lead.fullName, lead.organization])
}
