'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { PhoneCall } from 'lucide-react'
import { addLeadPhoneAction } from '@/app/admin/leads/chat-actions'
import type { DuplicateHit } from '@/app/admin/leads/load'
import { DuplicateList } from '@/components/admin/leads/duplicate-list'
import type { SalesStage } from '@/lib/leads/admin-leads'

/** "Chưa có số" on a lead made from a chat: add the phone once the customer gives it. */
export function LeadAddPhone({ id, stageLabels }: { id: string; stageLabels: Record<SalesStage, string> }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [duplicates, setDuplicates] = useState<DuplicateHit[]>([])

  const save = (force: boolean) =>
    start(async () => {
      const r = await addLeadPhoneAction(id, phone, force)
      setMessage(r.message)
      setDuplicates(r.duplicates ?? [])
      if (r.ok) router.refresh()
    })

  if (!open) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Chưa có số điện thoại</span>
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 font-semibold text-mv-journey-blue hover:underline">
          <PhoneCall className="size-3.5" aria-hidden /> Bổ sung số
        </button>
      </span>
    )
  }
  return (
    <form
      className="w-full space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        save(false)
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          autoFocus
          required
          type="tel"
          inputMode="tel"
          aria-label="Số điện thoại của khách"
          placeholder="Số điện thoại của khách"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value)
            setDuplicates([])
            setMessage('')
          }}
          maxLength={30}
          className="w-56 rounded-lg border border-border bg-white px-2.5 py-2 text-sm"
        />
        <button type="submit" disabled={pending} className="rounded-lg bg-mv-journey-blue px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {pending ? 'Đang lưu…' : 'Lưu số'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm font-semibold text-foreground ring-1 ring-border">
          Hủy
        </button>
        {message && duplicates.length === 0 && <span className="text-sm text-red-700">{message}</span>}
      </div>
      {duplicates.length > 0 && (
        <DuplicateList duplicates={duplicates} stageLabels={stageLabels}>
          <button type="button" disabled={pending} onClick={() => save(true)} className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-amber-900 ring-1 ring-amber-600/40 disabled:opacity-50">
            Vẫn lưu số này
          </button>
          <span className="text-xs">Lưu xong, nếu xem được khách cũ thì anh/chị có thể bấm gộp hai yêu cầu.</span>
        </DuplicateList>
      )}
    </form>
  )
}
