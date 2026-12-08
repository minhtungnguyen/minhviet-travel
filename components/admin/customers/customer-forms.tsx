'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Building2, Pencil, UserPlus, X } from 'lucide-react'
import {
  addContactAction,
  createAccountAction,
  linkLeadToAccount,
  setContactAccountAction,
  updateAccountAction,
  updateContactAction,
  type AccountInput,
  type ContactInput,
  type CustomerActionResult,
} from '@/app/admin/khach-hang/actions'
import type { CrmAccount, CrmContact } from '@/lib/crm/customers'
import { cn } from '@/lib/utils'

const field = 'rounded-lg border border-border bg-white px-2.5 py-2 text-sm'
const label = 'flex flex-col gap-1 text-xs font-semibold text-foreground'
const btn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 disabled:opacity-50'

function useRun() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const run = (fn: () => Promise<CustomerActionResult>, onOk?: () => void) =>
    start(async () => {
      const r = await fn()
      setMessage({ ok: r.ok, text: r.message })
      if (r.ok) {
        onOk?.()
        router.refresh()
      }
    })
  return { pending, message, run }
}

const Msg = ({ m }: { m: { ok: boolean; text: string } | null }) => (m ? <span className={cn('text-xs', m.ok ? 'text-emerald-700' : 'text-red-700')}>{m.text}</span> : null)

/** Thêm / sửa công ty: tên, mã số thuế, địa chỉ, ghi chú. */
export function AccountForm({ account, linkLeadId, compact = false }: { account?: CrmAccount; linkLeadId?: string; compact?: boolean }) {
  const { pending, message, run } = useRun()
  const [open, setOpen] = useState(false)
  const initial: AccountInput = { name: account?.name ?? '', taxCode: account?.taxCode ?? '', address: account?.address ?? '', note: account?.note ?? '' }
  const [v, setV] = useState<AccountInput>(initial)
  if (!open) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setOpen(true)} className={cn(btn, account ? 'bg-white text-mv-journey-blue ring-mv-journey-blue/30' : 'bg-mv-journey-blue text-white ring-mv-journey-blue', compact && 'px-2.5')}>
          {account ? <Pencil className="size-3.5" /> : <Building2 className="size-3.5" />} {account ? 'Sửa công ty' : linkLeadId ? 'Tạo công ty mới' : 'Thêm công ty'}
        </button>
        <Msg m={message} />
      </span>
    )
  }
  return (
    <form
      className="basis-full space-y-3 rounded-xl border border-mv-journey-blue/30 bg-sky-50/40 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        run(() => (account ? updateAccountAction(account.id, v) : createAccountAction(v, linkLeadId)), () => {
          setOpen(false)
          if (!account) setV(initial)
        })
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Tên công ty *
          <input required value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={200} className={field} placeholder="VD: Công ty TNHH Mẫu ABC" />
        </label>
        <label className={label}>
          Mã số thuế
          <input value={v.taxCode} onChange={(e) => setV({ ...v, taxCode: e.target.value })} maxLength={20} inputMode="numeric" className={field} placeholder="10 số, chi nhánh thêm -001" />
        </label>
        <label className={cn(label, 'sm:col-span-2')}>
          Địa chỉ
          <input value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} maxLength={300} className={field} />
        </label>
        <label className={cn(label, 'sm:col-span-2')}>
          Ghi chú
          <textarea value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={2000} rows={2} className={field} placeholder="VD: đặt đoàn hội nghị cuối năm, thanh toán chuyển khoản" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending} className={cn(btn, 'bg-mv-journey-blue text-white ring-mv-journey-blue')}>
          {pending ? 'Đang lưu…' : 'Lưu'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={cn(btn, 'bg-white text-foreground ring-border')}>
          <X className="size-3.5" /> Hủy
        </button>
        <Msg m={message} />
      </div>
    </form>
  )
}

/** Thêm người liên hệ vào công ty, hoặc sửa một người. */
export function ContactForm({ accountId, contact }: { accountId?: string; contact?: CrmContact }) {
  const { pending, message, run } = useRun()
  const [open, setOpen] = useState(false)
  const initial: ContactInput = {
    fullName: contact?.fullName ?? '',
    phone: contact?.phone ?? '',
    email: contact?.email ?? '',
    jobTitle: contact?.jobTitle ?? '',
    isPrimary: contact?.isPrimary ?? false,
    note: contact?.note ?? '',
  }
  const [v, setV] = useState<ContactInput>(initial)
  if (!open) {
    return (
      <span className="inline-flex items-center gap-2">
        <button type="button" onClick={() => setOpen(true)} className={cn(btn, 'bg-white text-mv-journey-blue ring-mv-journey-blue/30', contact && 'px-2 py-1')}>
          {contact ? <Pencil className="size-3" /> : <UserPlus className="size-3.5" />} {contact ? 'Sửa' : 'Thêm người liên hệ'}
        </button>
        <Msg m={message} />
      </span>
    )
  }
  return (
    <form
      className="mt-2 basis-full space-y-3 rounded-lg border border-border bg-white p-3"
      onSubmit={(e) => {
        e.preventDefault()
        run(() => (contact ? updateContactAction(contact.id, v) : addContactAction(accountId ?? '', v)), () => {
          setOpen(false)
          if (!contact) setV(initial)
        })
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={label}>
          Họ tên *
          <input required value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} maxLength={160} className={field} />
        </label>
        <label className={label}>
          Chức vụ
          <input value={v.jobTitle} onChange={(e) => setV({ ...v, jobTitle: e.target.value })} maxLength={120} className={field} placeholder="VD: Kế toán, Trưởng phòng HCNS" />
        </label>
        <label className={label}>
          Số điện thoại
          <input value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} maxLength={40} inputMode="tel" className={field} />
        </label>
        <label className={label}>
          Email
          <input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} maxLength={254} className={field} />
        </label>
        <label className={cn(label, 'sm:col-span-2')}>
          Ghi chú
          <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={2000} className={field} />
        </label>
      </div>
      {(accountId || contact?.accountId) && (
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={v.isPrimary} onChange={(e) => setV({ ...v, isPrimary: e.target.checked })} className="size-4" /> Người liên hệ chính của công ty
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending} className={cn(btn, 'bg-mv-journey-blue text-white ring-mv-journey-blue')}>
          {pending ? 'Đang lưu…' : 'Lưu'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={cn(btn, 'bg-white text-foreground ring-border')}>
          <X className="size-3.5" /> Hủy
        </button>
        <Msg m={message} />
      </div>
    </form>
  )
}

/** Đưa khách cá nhân vào một công ty (hoặc tách ra). */
export function ContactCompanyPicker({ contactId, accountId, accounts }: { contactId: string; accountId: string; accounts: { id: string; name: string; taxCode: string }[] }) {
  const { pending, message, run } = useRun()
  if (accounts.length === 0) return null
  return (
    <label className="inline-flex flex-wrap items-center gap-2 text-xs font-semibold text-foreground">
      Thuộc công ty
      <select value={accountId} disabled={pending} onChange={(e) => run(() => setContactAccountAction(contactId, e.target.value || null))} className="rounded-lg border border-border bg-white px-2 py-1.5 text-xs font-semibold">
        <option value="">Khách cá nhân</option>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
            {a.taxCode ? ` (MST ${a.taxCode})` : ''}
          </option>
        ))}
      </select>
      <Msg m={message} />
    </label>
  )
}

/** On a request card: which company the customer belongs to; pick one or create it. */
export function LeadCompanyPicker({ leadId, accountId, accounts }: { leadId: string; accountId: string; accounts: { id: string; name: string; taxCode: string }[] }) {
  const { pending, message, run } = useRun()
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {accounts.length > 0 && (
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
          Công ty
          <select value={accountId} disabled={pending} onChange={(e) => run(() => linkLeadToAccount(leadId, e.target.value || null))} className="max-w-56 rounded-lg border border-border bg-white px-2 py-1.5 text-xs font-semibold">
            <option value="">Không thuộc công ty</option>
            {accountId && !accounts.some((a) => a.id === accountId) && <option value={accountId}>Công ty khác</option>}
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {!accountId && <AccountForm linkLeadId={leadId} compact />}
      <Msg m={message} />
    </span>
  )
}
