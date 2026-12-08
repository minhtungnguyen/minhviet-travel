import Link from 'next/link'
import { Building2, Mail, MapPin, Phone, Search, Star, UserRound } from 'lucide-react'
import { AccountForm, ContactCompanyPicker, ContactForm } from '@/components/admin/customers/customer-forms'
import { accountSearchText, buildCustomerCards, contactSearchText, formatTaxCode, matchesCustomer, visitCountLabel, type CrmAccount, type CrmContact, type CustomerLead, type CustomerTab } from '@/lib/crm/customers'
import { formatLeadTime, isSalesStage, SALES_STAGE_LABEL, type SalesStage } from '@/lib/leads/admin-leads'
import { cn } from '@/lib/utils'

type Props = {
  ready: boolean
  accounts: CrmAccount[]
  contacts: CrmContact[]
  leads: CustomerLead[]
  truncated: boolean
  tab: CustomerTab
  q: string
  labels?: Record<SalesStage, string>
}

const stageLabel = (s: string, labels: Record<SalesStage, string>) => (isSalesStage(s) ? labels[s] : s)
const leadsHref = (text: string) => `/admin/leads?giai_doan=all&q=${encodeURIComponent(text)}`

function LeadList({ leads, labels, search }: { leads: CustomerLead[]; labels: Record<SalesStage, string>; search: string }) {
  if (leads.length === 0) return <p className="text-xs text-muted-foreground">Chưa có yêu cầu tư vấn nào.</p>
  return (
    <ul className="space-y-1 text-xs">
      {leads.slice(0, 5).map((l) => (
        <li key={l.id} className="flex flex-wrap gap-x-2">
          <span className="text-muted-foreground">{formatLeadTime(l.submittedAt)}</span>
          <span className="font-semibold text-foreground">{l.service || 'Yêu cầu tư vấn'}</span>
          <span className="rounded-full bg-secondary px-2 font-medium">{stageLabel(l.stage, labels)}</span>
        </li>
      ))}
      {search && (
        <li>
          <Link href={leadsHref(search)} className="font-semibold text-mv-journey-blue hover:underline">
            Xem {leads.length > 5 ? `cả ${leads.length} yêu cầu` : 'trong Yêu cầu tư vấn'} →
          </Link>
        </li>
      )}
    </ul>
  )
}

function ContactLine({ c }: { c: CrmContact }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="font-semibold text-foreground">{c.fullName}</span>
      {c.isPrimary && (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
          <Star className="size-3" aria-hidden /> Liên hệ chính
        </span>
      )}
      {c.jobTitle && <span className="text-xs text-muted-foreground">{c.jobTitle}</span>}
      {c.phone && (
        <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1 text-mv-journey-blue hover:underline">
          <Phone className="size-3.5" aria-hidden /> {c.phone}
        </a>
      )}
      {c.email && (
        <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 text-mv-journey-blue hover:underline">
          <Mail className="size-3.5" aria-hidden /> {c.email}
        </a>
      )}
    </div>
  )
}

/** Admin → Hồ sơ khách hàng (render only; data + permission check in app/admin/khach-hang/page.tsx). */
export function CustomersView({ ready, accounts, contacts, leads, truncated, tab, q, labels = SALES_STAGE_LABEL }: Props) {
  const { companies, people } = buildCustomerCards(accounts, contacts, leads)
  const shownCompanies = companies.filter((a) => matchesCustomer(accountSearchText(a), q))
  const shownPeople = people.filter((c) => matchesCustomer(contactSearchText(c), q))
  const options = accounts.map((a) => ({ id: a.id, name: a.name, taxCode: a.taxCode }))
  const tabHref = (t: CustomerTab) => `/admin/khach-hang?tab=${t}${q ? `&q=${encodeURIComponent(q)}` : ''}`

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Hồ sơ khách hàng</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Mỗi người gửi yêu cầu có một hồ sơ. Khách quay lại (cùng số điện thoại hoặc email) tự gắn vào hồ sơ cũ, nên thấy được lịch sử các lần hỏi. Khách doanh nghiệp lưu theo công ty: mã số thuế, địa chỉ và nhiều người liên hệ. Nhân viên kinh doanh chỉ thấy khách mình phụ trách.
        </p>
      </div>

      {!ready && <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">Hồ sơ khách hàng chưa được bật trên cơ sở dữ liệu. Báo đội kỹ thuật chạy bước cập nhật CRM tháng 2 (PR 2).</p>}

      {ready && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <AccountForm />
          </div>

          <nav className="flex flex-wrap gap-2">
            {(
              [
                ['cong-ty', `Công ty (${companies.length})`],
                ['ca-nhan', `Khách cá nhân (${people.length})`],
              ] as [CustomerTab, string][]
            ).map(([t, text]) => (
              <Link key={t} href={tabHref(t)} className={cn('rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1', t === tab ? 'bg-mv-journey-blue text-white ring-mv-journey-blue' : 'bg-card text-foreground ring-border hover:bg-secondary')}>
                {text}
              </Link>
            ))}
          </nav>

          <form method="get" className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="tab" value={tab} />
            <label className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input name="q" defaultValue={q} placeholder="Tìm tên, MST, SĐT, email…" className="w-80 max-w-full rounded-lg border border-border bg-white py-2 pr-3 pl-9 text-sm" />
            </label>
            <button type="submit" className="rounded-lg bg-secondary px-3.5 py-2 text-sm font-semibold text-foreground ring-1 ring-border hover:bg-secondary/70">
              Tìm
            </button>
            {q && (
              <Link href={`/admin/khach-hang?tab=${tab}`} className="text-sm text-mv-journey-blue hover:underline">
                Bỏ tìm
              </Link>
            )}
          </form>

          {truncated && <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">Đang hiện 2.000 hồ sơ mới nhất.</p>}

          {tab === 'cong-ty' && (
            <ul className="space-y-3">
              {shownCompanies.length === 0 && <li className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Chưa có công ty nào. Bấm &quot;Thêm công ty&quot; hoặc gắn công ty ngay trên yêu cầu tư vấn.</li>}
              {shownCompanies.map((a) => (
                <li key={a.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-2 text-base font-bold text-foreground">
                        <Building2 className="size-4 text-mv-journey-blue" aria-hidden /> {a.name}
                      </p>
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>MST: {a.taxCode ? <span className="font-semibold text-foreground">{formatTaxCode(a.taxCode)}</span> : 'chưa có'}</span>
                        {a.address && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3" aria-hidden /> {a.address}
                          </span>
                        )}
                        <span>{a.leads.length} yêu cầu tư vấn</span>
                      </p>
                      {a.note && <p className="mt-1 text-sm text-foreground/80">{a.note}</p>}
                    </div>
                    <AccountForm account={a} />
                  </div>
                  <div className="mt-3 space-y-2 rounded-lg bg-secondary/40 p-3">
                    <p className="text-xs font-bold text-foreground">Người liên hệ ({a.contacts.length})</p>
                    {a.contacts.map((c) => (
                      <div key={c.id} className="flex flex-wrap items-center gap-2">
                        <ContactLine c={c} />
                        <ContactForm contact={c} />
                      </div>
                    ))}
                    <ContactForm accountId={a.id} />
                  </div>
                  <div className="mt-3">
                    <p className="mb-1 text-xs font-bold text-foreground">Lịch sử yêu cầu</p>
                    <LeadList leads={a.leads} labels={labels} search={a.contacts[0]?.phone || a.contacts[0]?.email || ''} />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {tab === 'ca-nhan' && (
            <ul className="space-y-3">
              {shownPeople.length === 0 && <li className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Chưa có khách cá nhân nào.</li>}
              {shownPeople.map((c) => (
                <li key={c.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <UserRound className="size-4 text-mv-journey-blue" aria-hidden />
                    <ContactLine c={c} />
                    {visitCountLabel(c.leads.length) && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-800">{visitCountLabel(c.leads.length)}</span>}
                  </div>
                  {c.note && <p className="mt-1 text-sm text-foreground/80">{c.note}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <ContactCompanyPicker contactId={c.id} accountId={c.accountId} accounts={options} />
                    <ContactForm contact={c} />
                  </div>
                  <div className="mt-3">
                    <LeadList leads={c.leads} labels={labels} search={c.phone || c.email} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
