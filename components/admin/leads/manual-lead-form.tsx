'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, UserPlus } from 'lucide-react'
import { createManualLeadAction, type ManualLeadInput } from '@/app/admin/leads/actions'
import type { DuplicateHit, LeadAssignee } from '@/app/admin/leads/load'
import { formatLeadTime, isSalesStage, MANUAL_CHANNELS, SALES_STAGE_LABEL, type ManualChannel } from '@/lib/leads/admin-leads'

type Props = { canAssign: boolean; assignees: LeadAssignee[]; me: string }

const EMPTY: ManualLeadInput = { fullName: '', phone: '', email: '', organization: '', intent: 'individual', channel: 'zalo', service: '', message: '', nextAction: '', nextActionDueIso: null }

/** "Tạo khách từ chat cá nhân": khách nhắn Zalo/Facebook cá nhân của nhân viên → đưa vào hệ thống, có ghi nguồn. */
export function ManualLeadForm({ canAssign, assignees, me }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const [v, setV] = useState<ManualLeadInput>({ ...EMPTY, assignTo: me })
  const [due, setDue] = useState('')
  const [message, setMessage] = useState('')
  const [duplicates, setDuplicates] = useState<DuplicateHit[]>([])
  const set = (patch: Partial<ManualLeadInput>) => {
    setV((old) => ({ ...old, ...patch }))
    setDuplicates([])
  }

  const submit = (force: boolean) =>
    start(async () => {
      const result = await createManualLeadAction({ ...v, nextActionDueIso: due ? new Date(due).toISOString() : null }, force)
      setMessage(result.message)
      setDuplicates(result.duplicates ?? [])
      if (result.ok) {
        setV({ ...EMPTY, assignTo: me })
        setDue('')
        setOpen(false)
        router.refresh()
      }
    })

  const field = 'rounded-lg border border-border bg-white px-2.5 py-2 text-sm'
  const label = 'flex flex-col gap-1 text-xs font-semibold text-foreground'
  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:opacity-90">
          <UserPlus className="size-4" aria-hidden /> Tạo khách từ chat cá nhân
        </button>
        {message && <span className="text-sm text-emerald-700">{message}</span>}
      </div>
    )
  }
  return (
    <form
      className="space-y-3 rounded-xl border border-emerald-600/30 bg-emerald-50/40 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        submit(false)
      }}
    >
      <p className="text-sm font-semibold text-foreground">Tạo khách từ chat cá nhân</p>
      <p className="text-xs text-muted-foreground">Dùng khi khách nhắn Zalo/Facebook cá nhân hoặc gọi thẳng cho bạn. Hệ thống ghi nguồn là “kênh - tên bạn”, và báo nếu số điện thoại/email đã có.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={label}>
          Kênh khách liên hệ
          <select value={v.channel} onChange={(e) => set({ channel: e.target.value as ManualChannel })} className={field}>
            {MANUAL_CHANNELS.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Tên khách *
          <input required value={v.fullName} onChange={(e) => set({ fullName: e.target.value })} maxLength={120} placeholder="Tên Zalo cũng được" className={field} />
        </label>
        <label className={label}>
          Số điện thoại *
          <input required value={v.phone} onChange={(e) => set({ phone: e.target.value })} maxLength={30} inputMode="tel" className={field} />
        </label>
        <label className={label}>
          Email
          <input type="email" value={v.email} onChange={(e) => set({ email: e.target.value })} maxLength={160} className={field} />
        </label>
        <label className={label}>
          Loại khách
          <select value={v.intent} onChange={(e) => set({ intent: e.target.value as ManualLeadInput['intent'] })} className={field}>
            <option value="individual">Khách lẻ & gia đình</option>
            <option value="corporate">Doanh nghiệp & đoàn thể</option>
          </select>
        </label>
        <label className={label}>
          Đơn vị / công ty
          <input value={v.organization} onChange={(e) => set({ organization: e.target.value })} maxLength={160} className={field} />
        </label>
        <label className={label}>
          Nhu cầu
          <input value={v.service} onChange={(e) => set({ service: e.target.value })} maxLength={120} placeholder="VD: Tour Sapa 3 ngày" className={field} />
        </label>
        <label className={label}>
          Hẹn liên hệ lại
          <input value={v.nextAction} onChange={(e) => set({ nextAction: e.target.value })} maxLength={300} placeholder="VD: Gửi báo giá" className={field} />
        </label>
        <label className={label}>
          Hạn
          <input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className={field} />
        </label>
        {canAssign && assignees.length > 0 && (
          <label className={label}>
            Người phụ trách
            <select value={v.assignTo} onChange={(e) => set({ assignTo: e.target.value })} className={field}>
              {assignees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id === me ? `${a.name} (tôi)` : a.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={`${label} sm:col-span-3`}>
          Nội dung trao đổi
          <textarea value={v.message} onChange={(e) => set({ message: e.target.value })} maxLength={4000} rows={3} placeholder="Tóm tắt khách hỏi gì trong chat" className={field} />
        </label>
      </div>

      {duplicates.length > 0 && (
        <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4" aria-hidden /> Số điện thoại hoặc email này đã có trong hệ thống:
          </p>
          <ul className="mt-1 list-disc pl-5">
            {duplicates.map((d) => (
              <li key={d.id}>
                Khách gửi lúc {formatLeadTime(d.submittedAt)} (trùng {d.match === 'phone' ? 'SĐT' : 'email'}) · {isSalesStage(d.stage) ? SALES_STAGE_LABEL[d.stage] : d.stage} · {d.assigneeName ? `do ${d.assigneeName} phụ trách` : 'chưa giao'}
                {!d.canOpen && ' · bạn không xem được khách này, hãy báo người phụ trách hoặc CEO'}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs">Nên mở khách cũ và ghi tiếp vào lịch sử chăm sóc. Chỉ bấm “Vẫn tạo mới” nếu đây thật sự là một yêu cầu khác.</p>
          <button type="button" disabled={pending} onClick={() => submit(true)} className="mt-2 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-600/40 disabled:opacity-50">
            Vẫn tạo mới
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending} className="rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {pending ? 'Đang kiểm tra…' : 'Tạo khách'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3.5 py-2 text-sm font-semibold text-foreground ring-1 ring-border">
          Đóng
        </button>
        {message && duplicates.length === 0 && <span className="text-sm text-red-700">{message}</span>}
      </div>
    </form>
  )
}
