import { fold } from '@/lib/leads/admin-leads'

/**
 * Hồ sơ khách hàng (CRM tháng 2, PR 2): pure helpers shared by
 * /admin/khach-hang, its server actions and the lead cards. Rows come from
 * crm_accounts / crm_contacts (migration 0042); RLS (policies/0027) already
 * limits them to what the viewer may see.
 */

export type CrmAccount = {
  id: string
  name: string
  taxCode: string
  address: string
  note: string
  createdAt: string
}

export type CrmContact = {
  id: string
  accountId: string
  fullName: string
  phone: string
  email: string
  jobTitle: string
  isPrimary: boolean
  note: string
  createdAt: string
}

/** One request (form_submissions row) as listed under a customer. */
export type CustomerLead = { id: string; contactId: string; accountId: string; submittedAt: string; service: string; stage: string; isSpam: boolean }

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))

export const rowToAccount = (r: Record<string, unknown>): CrmAccount => ({
  id: str(r.id),
  name: str(r.name),
  taxCode: str(r.tax_code),
  address: str(r.address),
  note: str(r.note),
  createdAt: str(r.created_at),
})

export const rowToContact = (r: Record<string, unknown>): CrmContact => ({
  id: str(r.id),
  accountId: str(r.account_id),
  fullName: str(r.full_name),
  phone: str(r.phone),
  email: str(r.email),
  jobTitle: str(r.job_title),
  isPrimary: r.is_primary === true,
  note: str(r.note),
  createdAt: str(r.created_at),
})

/** Same rule as normalize_tax_code() in migration 0042: keep digits and "-". */
export const normalizeTaxCode = (v: string) => v.toUpperCase().replace(/[^0-9-]/g, '')

/** Mã số thuế: 10 digits, or 10 + "-" + 3 for a branch ("0101234567-001"). Empty is allowed (MST not known yet). */
export const isValidTaxCode = (v: string) => v === '' || /^[0-9]{10}(-[0-9]{3})?$/.test(v)

/** "0101234567" → "0101 234 567" for reading; branches keep their suffix. */
export function formatTaxCode(v: string): string {
  const m = /^([0-9]{4})([0-9]{3})([0-9]{3})(-[0-9]{3})?$/.exec(v)
  return m ? `${m[1]} ${m[2]} ${m[3]}${m[4] ?? ''}` : v
}

export type CustomerTab = 'cong-ty' | 'ca-nhan'
export const parseCustomerTab = (v: unknown): CustomerTab => (v === 'ca-nhan' ? 'ca-nhan' : 'cong-ty')

export type AccountCard = CrmAccount & { contacts: CrmContact[]; leads: CustomerLead[] }
export type ContactCard = CrmContact & { leads: CustomerLead[] }

/**
 * Companies with their contacts (primary first, then by name) and requests,
 * plus people not under any company. Requests marked spam are left out;
 * a person whose only requests were spam is hidden.
 */
export function buildCustomerCards(accounts: CrmAccount[], contacts: CrmContact[], leads: CustomerLead[]): { companies: AccountCard[]; people: ContactCard[] } {
  const live = leads.filter((l) => !l.isSpam).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
  const leadsOfContact = new Map<string, CustomerLead[]>()
  const leadsOfAccount = new Map<string, CustomerLead[]>()
  for (const l of live) {
    if (l.contactId) leadsOfContact.set(l.contactId, [...(leadsOfContact.get(l.contactId) ?? []), l])
    if (l.accountId) leadsOfAccount.set(l.accountId, [...(leadsOfAccount.get(l.accountId) ?? []), l])
  }
  const spamOnly = new Set(leads.filter((l) => l.isSpam && l.contactId).map((l) => l.contactId))
  const byName = (a: CrmContact, b: CrmContact) => Number(b.isPrimary) - Number(a.isPrimary) || a.fullName.localeCompare(b.fullName, 'vi')
  const accountIds = new Set(accounts.map((a) => a.id))

  const companies = accounts
    .map((a) => {
      const own = contacts.filter((c) => c.accountId === a.id).sort(byName)
      const ids = new Set([...(leadsOfAccount.get(a.id) ?? []).map((l) => l.id)])
      const viaContacts = own.flatMap((c) => leadsOfContact.get(c.id) ?? []).filter((l) => !ids.has(l.id))
      const all = [...(leadsOfAccount.get(a.id) ?? []), ...viaContacts].sort((x, y) => y.submittedAt.localeCompare(x.submittedAt))
      return { ...a, contacts: own, leads: all }
    })
    .sort((x, y) => (y.leads[0]?.submittedAt ?? y.createdAt).localeCompare(x.leads[0]?.submittedAt ?? x.createdAt))

  const people = contacts
    .filter((c) => !c.accountId || !accountIds.has(c.accountId))
    .map((c) => ({ ...c, leads: leadsOfContact.get(c.id) ?? [] }))
    .filter((c) => c.leads.length > 0 || !spamOnly.has(c.id))
    .sort((x, y) => (y.leads[0]?.submittedAt ?? y.createdAt).localeCompare(x.leads[0]?.submittedAt ?? x.createdAt))

  return { companies, people }
}

export function matchesCustomer(text: string, query: string): boolean {
  const q = fold(query.trim())
  if (!q) return true
  const digits = q.replace(/\D/g, '')
  const hay = fold(text)
  return hay.includes(q) || (digits.length >= 3 && text.replace(/\D/g, '').includes(digits))
}

export const accountSearchText = (a: AccountCard) => [a.name, a.taxCode, a.address, ...a.contacts.flatMap((c) => [c.fullName, c.phone, c.email, c.jobTitle])].join(' ')
export const contactSearchText = (c: ContactCard) => [c.fullName, c.phone, c.email, c.jobTitle].join(' ')

/** "Khách quay lại" when a person has sent more than one (non-spam) request. */
export const visitCountLabel = (n: number) => (n > 1 ? `Khách quay lại · ${n} lần liên hệ` : '')
