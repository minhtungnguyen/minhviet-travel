import { describe, expect, it } from 'vitest'
import { buildCustomerCards, formatTaxCode, isValidTaxCode, matchesCustomer, normalizeTaxCode, parseCustomerTab, rowToContact, visitCountLabel, type CrmAccount, type CrmContact, type CustomerLead } from '@/lib/crm/customers'
import { rowToAdminLead, visitsByContact } from '@/lib/leads/admin-leads'

const acc = (id: string, name: string, createdAt = '2026-12-01T00:00:00Z'): CrmAccount => ({ id, name, taxCode: '', address: '', note: '', createdAt })
const con = (id: string, fullName: string, over: Partial<CrmContact> = {}): CrmContact => ({ id, accountId: '', fullName, phone: '', email: '', jobTitle: '', isPrimary: false, note: '', createdAt: '2026-12-01T00:00:00Z', ...over })
const lead = (id: string, over: Partial<CustomerLead> = {}): CustomerLead => ({ id, contactId: '', accountId: '', submittedAt: '2026-12-05T00:00:00Z', service: '', stage: 'new', isSpam: false, ...over })

describe('mã số thuế', () => {
  it('normalises and validates', () => {
    expect(normalizeTaxCode(' 0101 234 567 ')).toBe('0101234567')
    expect(normalizeTaxCode('0101234567-001')).toBe('0101234567-001')
    expect(isValidTaxCode('0101234567')).toBe(true)
    expect(isValidTaxCode('0101234567-001')).toBe(true)
    expect(isValidTaxCode('')).toBe(true)
    expect(isValidTaxCode('12345')).toBe(false)
    expect(isValidTaxCode('0101234567-01')).toBe(false)
    expect(formatTaxCode('0101234567')).toBe('0101 234 567')
    expect(formatTaxCode('0101234567-001')).toBe('0101 234 567-001')
  })
})

describe('customer cards', () => {
  it('groups contacts under companies, primary first, and requests by person or company', () => {
    const accounts = [acc('A', 'Công ty Mẫu ABC')]
    const contacts = [con('c1', 'Bình', { accountId: 'A' }), con('c2', 'An', { accountId: 'A', isPrimary: true }), con('c3', 'Khách Lẻ')]
    const leads = [
      lead('l1', { contactId: 'c1', submittedAt: '2026-12-01T00:00:00Z' }),
      lead('l2', { contactId: 'c2', accountId: 'A', submittedAt: '2026-12-03T00:00:00Z' }),
      lead('l3', { contactId: 'c3' }),
      lead('l4', { contactId: 'c3', submittedAt: '2026-12-06T00:00:00Z' }),
      lead('l5', { contactId: 'c3', isSpam: true }),
    ]
    const { companies, people } = buildCustomerCards(accounts, contacts, leads)
    expect(companies[0].contacts.map((c) => c.fullName)).toEqual(['An', 'Bình'])
    expect(companies[0].leads.map((l) => l.id)).toEqual(['l2', 'l1'])
    expect(people.map((p) => p.id)).toEqual(['c3'])
    expect(people[0].leads.map((l) => l.id)).toEqual(['l4', 'l3'])
  })

  it('hides a person whose only requests were spam', () => {
    const { people } = buildCustomerCards([], [con('c9', 'Rác')], [lead('x', { contactId: 'c9', isSpam: true })])
    expect(people).toEqual([])
  })

  it('searches without accents and by phone digits', () => {
    expect(matchesCustomer('Công ty Hải Phòng 0901 234 567', 'hai phong')).toBe(true)
    expect(matchesCustomer('Công ty Hải Phòng 0901 234 567', '234567')).toBe(true)
    expect(matchesCustomer('Công ty Hải Phòng', 'ha noi')).toBe(false)
  })

  it('labels returning customers and parses tabs', () => {
    expect(visitCountLabel(1)).toBe('')
    expect(visitCountLabel(3)).toBe('Khách quay lại · 3 lần liên hệ')
    expect(parseCustomerTab('ca-nhan')).toBe('ca-nhan')
    expect(parseCustomerTab('x')).toBe('cong-ty')
    expect(rowToContact({ id: 'c', full_name: 'A', is_primary: true }).isPrimary).toBe(true)
  })

  it('counts visits per person on the request list (spam and merged left out)', () => {
    const base = { submitted_at: '2026-12-05T00:00:00Z', full_name: 'X', phone: '', email: '', status: 'NEW', sales_stage: 'new', payload: {} }
    const leads = [
      rowToAdminLead({ ...base, id: '1', contact_id: 'c1' }),
      rowToAdminLead({ ...base, id: '2', contact_id: 'c1' }),
      rowToAdminLead({ ...base, id: '3', contact_id: 'c1', status: 'SPAM' }),
      rowToAdminLead({ ...base, id: '4', contact_id: 'c1', duplicate_of: '1' }),
    ]
    expect(visitsByContact(leads)).toEqual({ c1: 2 })
  })
})
