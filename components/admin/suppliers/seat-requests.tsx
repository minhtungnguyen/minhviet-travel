'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Copy } from 'lucide-react'
import { addSeatRequestAction, answerSeatsAction, seatNoReplyAction, type SeatActionResult } from '@/app/admin/nha-cung-cap/hoi-cho/actions'
import { formatDate, formatVnd } from '@/lib/group-tours/derive'
import { askMessage, guestsText, type SeatRequest } from '@/lib/seat-requests/model'
import type { AskTour } from '@/lib/seat-requests/store'
import { cn } from '@/lib/utils'

export type SeatRequestView = SeatRequest & { late: boolean; /** Names this person may see; the rest is counted. */ names: string[]; expired: boolean }

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'
const BUTTON = 'inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-sm font-semibold hover:border-primary disabled:opacity-60'
const moment = (iso: string) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
const digits = (text: string, max: number) => text.replace(/\D/g, '').slice(0, max)

function AnswerForm({ request, status, canCom, pending, onSave, onCancel }: { request: SeatRequestView; status: 'OPEN' | 'FULL'; canCom: boolean; pending: boolean; onSave: (input: { status: 'OPEN' | 'FULL'; seatsLeft?: number; com?: number }) => void; onCancel: () => void }) {
  const [seats, setSeats] = useState(request.seatsLeft ? String(request.seatsLeft) : '')
  const [com, setCom] = useState('')
  const open = status === 'OPEN'
  return (
    <form className="mt-3 space-y-3 rounded-xl border-2 border-primary/30 p-4" onSubmit={(e) => { e.preventDefault(); onSave({ status, ...(open && seats && { seatsLeft: Number(seats) }), ...(open && com && { com: Number(com) }) }) }}>
      <p className="text-sm font-semibold">Ghi kết quả ngày {formatDate(request.date).dmy}: {open ? 'còn chỗ' : 'hết chỗ'}</p>
      {open && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Số chỗ họ báo</span>
            <input inputMode="numeric" className={INPUT} value={seats} placeholder="Để trống nếu họ không nói" onChange={(e) => setSeats(digits(e.target.value, 4))} />
          </label>
          {canCom && (
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Com mỗi khách (đồng)</span>
              <input inputMode="numeric" className={INPUT} value={com ? Number(com).toLocaleString('vi-VN') : ''} placeholder="Để trống" onChange={(e) => setCom(digits(e.target.value, 9))} />
              <span className="block text-xs text-muted-foreground">{com ? `Giá vốn = giá bán trừ ${formatVnd(Number(com))}` : 'Họ báo sau thì nhập. Chưa có Com thì chưa có giá vốn, chưa tính được lãi.'}</span>
            </label>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">{open ? 'Web hiện "Nhận khách" trong 24 giờ rồi tự về "Liên hệ để biết chỗ".' : 'Web hiện "Hết chỗ" cho ngày này, khách không chọn được nữa.'}</p>
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{pending ? 'Đang lưu...' : 'Lưu kết quả'}</button>
        <button type="button" onClick={onCancel} className="h-10 rounded-lg border border-border px-4 text-sm">Hủy</button>
      </div>
    </form>
  )
}

function Request({ r, canCom, pending, act }: { r: SeatRequestView; canCom: boolean; pending: boolean; act: (work: () => Promise<SeatActionResult>, done?: () => void) => void }) {
  const [form, setForm] = useState<'OPEN' | 'FULL' | null>(null)
  const [copied, setCopied] = useState(false)
  const waiting = r.status === 'WAITING'
  const text = askMessage(r)
  const more = r.customers.length - r.names.length
  const who = [...r.names, more > 0 && (r.names.length ? `${more} khách khác` : `${more} khách hỏi`)].filter(Boolean).join(', ')
  const guests = guestsText(r.customers)
  return (
    <li className="py-4 text-sm">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <p className="font-semibold">
            <Link href={`/admin/tour-ghep/${r.tourId}`} className="hover:text-primary hover:underline">{r.tourName}</Link>
            {r.tourCode && <span className="ml-2 text-xs font-normal text-muted-foreground">{r.tourCode}</span>}
          </p>
          <p className="mt-0.5">Khởi hành <b className="tabular-nums">{formatDate(r.date).dmy}</b> · {r.supplierName}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{[who || 'Nhân viên thêm', guests, `${waiting ? 'hỏi lúc' : 'trả lời lúc'} ${moment(waiting ? r.createdAt : (r.answeredAt ?? r.createdAt))}`].filter(Boolean).join(' · ')}</p>
          {waiting && r.late && <p className="mt-1.5 inline-block rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">Quá 4 giờ làm việc chưa có kết quả</p>}
          {waiting && r.askedAt && <p className="mt-1 text-xs text-amber-800">Đã hỏi lúc {moment(r.askedAt)}, họ chưa trả lời</p>}
          {!waiting && (
            <p className="mt-1.5">
              <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', r.status === 'FULL' ? 'bg-red-100 text-red-800' : r.expired ? 'bg-muted text-muted-foreground' : 'bg-emerald-100 text-emerald-900')}>
                {r.status === 'FULL' ? 'Hết chỗ' : `Còn chỗ${r.seatsLeft ? ` (${r.seatsLeft})` : ''}`}
              </span>{' '}
              {r.status === 'OPEN' && r.validUntil && <span className="text-xs text-muted-foreground">{r.expired ? 'đã quá 24 giờ, web về "Liên hệ để biết chỗ"' : `đến ${moment(r.validUntil)}`}</span>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {waiting ? (
            <>
              <button type="button" className={BUTTON} onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false))}><Copy className="size-4" aria-hidden /> {copied ? 'Đã chép' : 'Chép tin nhắn hỏi'}</button>
              <button type="button" disabled={pending} className={BUTTON} onClick={() => setForm('OPEN')}>Còn chỗ</button>
              <button type="button" disabled={pending} className={BUTTON} onClick={() => setForm('FULL')}>Hết chỗ</button>
              <button type="button" disabled={pending} className={BUTTON} onClick={() => act(() => seatNoReplyAction(r.id))}>Chưa trả lời</button>
            </>
          ) : (
            <>
              <button type="button" disabled={pending} className={BUTTON} onClick={() => setForm(form ? null : 'OPEN')}>Ghi lại</button>
              <button type="button" disabled={pending} className={BUTTON} onClick={() => act(() => addSeatRequestAction(r.tourId, r.date))}>Hỏi lại</button>
            </>
          )}
        </div>
      </div>
      {waiting && !form && <p className="mt-3 rounded-lg border-l-4 border-border bg-muted/50 px-3 py-2 text-muted-foreground">{text}</p>}
      {form && !waiting && (
        <div className="mt-3 flex gap-2">
          {(['OPEN', 'FULL'] as const).map((s) => <button key={s} type="button" aria-pressed={form === s} onClick={() => setForm(s)} className={cn(BUTTON, form === s && 'border-primary bg-primary/10')}>{s === 'OPEN' ? 'Còn chỗ' : 'Hết chỗ'}</button>)}
        </div>
      )}
      {form && <AnswerForm key={form} request={r} status={form} canCom={canCom} pending={pending} onCancel={() => setForm(null)} onSave={(input) => act(() => answerSeatsAction(r.id, input), () => setForm(null))} />}
    </li>
  )
}

function AddForm({ tours, today, pending, act }: { tours: AskTour[]; today: string; pending: boolean; act: (work: () => Promise<SeatActionResult>, done?: () => void) => void }) {
  const [tourId, setTourId] = useState('')
  const [date, setDate] = useState('')
  const tour = tours.find((t) => t.id === tourId)
  return (
    <details className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <summary className="cursor-pointer font-semibold">Thêm việc hỏi chỗ</summary>
      <p className="mt-1 text-xs text-muted-foreground">Dùng khi khách hỏi qua điện thoại hoặc Zalo. Chỉ có tour đang đăng của nhà cung cấp đã bật &quot;Phải hỏi nhà cung cấp mới biết số chỗ&quot;.</p>
      {tours.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Chưa có tour nào như vậy.</p>
      ) : (
        <form className="mt-3 grid items-end gap-3 sm:grid-cols-[2fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); act(() => addSeatRequestAction(tourId, date), () => setDate('')) }}>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Tour</span>
            <select required className={INPUT} value={tourId} onChange={(e) => { setTourId(e.target.value); setDate('') }}>
              <option value="">Chọn tour</option>
              {tours.map((t) => <option key={t.id} value={t.id}>{t.name} · {t.supplierName}</option>)}
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Ngày khởi hành</span>
            {tour?.recurring ? (
              <input required type="date" min={today} className={INPUT} value={date} onChange={(e) => setDate(e.target.value)} />
            ) : (
              <select required className={INPUT} value={date} disabled={!tour} onChange={(e) => setDate(e.target.value)}>
                <option value="">Chọn ngày</option>
                {tour?.dates.map((d) => <option key={d} value={d}>{formatDate(d).dmy}</option>)}
              </select>
            )}
          </label>
          <button type="submit" disabled={pending} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">Thêm</button>
        </form>
      )}
    </details>
  )
}

export function SeatRequests({ waiting, answered, tours, today, canCom, groupTitle }: { waiting: SeatRequestView[]; answered: SeatRequestView[]; tours: AskTour[]; today: string; canCom: boolean; groupTitle?: string }) {
  const router = useRouter()
  const [result, setResult] = useState<SeatActionResult | null>(null)
  const [pending, start] = useTransition()
  const act = (work: () => Promise<SeatActionResult>, done?: () => void) =>
    start(async () => {
      const r = await work()
      setResult(r)
      if (r.ok) {
        done?.()
        router.refresh()
      }
    })
  const list = (rows: SeatRequestView[]) => <ul className="mt-2 divide-y divide-border">{rows.map((r) => <Request key={`${r.id}${r.status}`} r={r} canCom={canCom} pending={pending} act={act} />)}</ul>
  return (
    <div className="space-y-6">
      {result && <p role="status" className={cn('rounded-lg p-3 text-sm', result.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{result.message}</p>}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">Đang chờ hỏi</h2>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">{waiting.length} việc</span>
          <span className="text-xs text-muted-foreground sm:ml-auto">{groupTitle ? `Báo vào nhóm Telegram "${groupTitle}" khi khách vừa hỏi` : 'Chưa nối nhóm Nhắc lịch nhà cung cấp, đang báo tạm vào nhóm bán hàng'}</span>
        </div>
        {waiting.length ? list(waiting) : <p className="mt-3 text-sm text-muted-foreground">Không có ngày nào đang chờ hỏi.</p>}
      </section>
      <AddForm tours={tours} today={today} pending={pending} act={act} />
      {answered.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <h2 className="font-semibold">Đã có kết quả</h2>
          {list(answered)}
        </section>
      )}
    </div>
  )
}
