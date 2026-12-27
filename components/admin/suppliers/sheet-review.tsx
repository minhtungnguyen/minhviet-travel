'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ClipboardCheck } from 'lucide-react'
import { approveCostsAction, decideReviewAction, type SheetActionResult } from '@/app/admin/nha-cung-cap/nhac-lich/actions'
import { formatVnd } from '@/lib/group-tours/derive'
import { formatVnDate } from '@/lib/suppliers/documents/model'
import { pricesFor, type CostRow, type Prices, type Review, type ReviewRow } from '@/lib/supplier-sheets/review'
import { cn } from '@/lib/utils'

export type TourReview = Review & { costs: CostRow[]; id: string; name: string; supplierId: string; supplierName: string; programName: string; checkedAt?: string }

const KIND = {
  NEW: { label: 'Ngày mới', style: 'bg-emerald-100 text-emerald-900' },
  PRICE: { label: 'Lệch giá', style: 'bg-amber-100 text-amber-900' },
  GONE: { label: 'Họ đã bỏ', style: 'bg-red-100 text-red-800' },
} as const
const moment = (iso: string) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
const WHO = [['adult', 'Người lớn'], ['child', 'Trẻ em'], ['infant', 'Em bé']] as const

function PriceInput({ label, value, disabled, onChange }: { label: string; value?: number; disabled: boolean; onChange: (v?: number) => void }) {
  return (
    <label className="block w-[6.5rem] text-xs text-muted-foreground">
      {label}
      <input
        inputMode="numeric"
        disabled={disabled}
        value={value === undefined ? '' : value.toLocaleString('vi-VN')}
        placeholder="Chưa có"
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 10)
          onChange(digits ? Number(digits) : undefined)
        }}
        className="mt-0.5 h-9 w-full rounded-lg border border-border bg-background px-2 text-right text-sm tabular-nums text-foreground disabled:opacity-60"
      />
    </label>
  )
}

function TourCard({ tour, canApprove, onDone }: { tour: TourReview; canApprove: boolean; onDone: (r: SheetActionResult) => void }) {
  // Dates that would leave the website, prices far off and mere rounding are never ticked beforehand.
  const [picked, setPicked] = useState(() => new Set(tour.rows.filter((r) => r.kind !== 'GONE' && !r.far && !r.near).map((r) => r.date)))
  const [edited, setEdited] = useState<Record<string, Prices>>({})
  const [pending, start] = useTransition()
  const pricesOf = (r: ReviewRow) => edited[r.date] ?? r.suggested
  const chosen = tour.rows.filter((r) => picked.has(r.date))
  const facts = ({ date, kind, web, sheet }: ReviewRow) => ({ date, kind, web, sheet })
  const toggle = (date: string) => setPicked((old) => {
    const next = new Set(old)
    if (!next.delete(date)) next.add(date)
    return next
  })
  const decide = (approve: boolean) =>
    start(async () => onDone(await decideReviewAction(tour.id, approve ? { approve: chosen.map((r) => ({ ...facts(r), prices: pricesOf(r) })), keep: [] } : { approve: [], keep: chosen.map(facts) })))

  return (
    <li className="py-4">
      <Link href={`/admin/tour-ghep/${tour.id}`} className="font-medium hover:text-primary hover:underline">{tour.name}</Link>
      <p className="text-xs text-muted-foreground">
        {tour.supplierName}, theo chương trình &quot;{tour.programName}&quot;{tour.checkedAt ? `, đọc bảng lúc ${moment(tour.checkedAt)}` : ''}
      </p>
      {tour.doubt && (
        <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {tour.doubt} <Link href={`/admin/nha-cung-cap/${tour.supplierId}`} className="font-semibold underline">Mở hồ sơ để kiểm tra</Link>
        </p>
      )}
      {tour.rows.length > 0 && (
        <>
          <ul className="mt-3 divide-y divide-border rounded-lg border border-border">
            {tour.rows.map((r) => (
              <li key={r.date} className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 text-sm', picked.has(r.date) && 'bg-muted/40')}>
                <label className="flex min-h-9 w-52 items-center gap-2 font-medium tabular-nums">
                  <input type="checkbox" className="size-4" disabled={!canApprove || pending} checked={picked.has(r.date)} onChange={() => toggle(r.date)} />
                  {formatVnDate(r.date)}
                  <span className={cn('whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold', KIND[r.kind].style)}>{KIND[r.kind].label}</span>
                </label>
                <p className="w-44 text-xs tabular-nums text-muted-foreground">
                  Web: {r.kind === 'NEW' ? 'chưa có ngày này' : r.web ? formatVnd(r.web) : 'chưa có giá'}
                  <br />
                  Bảng: {r.sheet ? <b className="text-foreground">{formatVnd(r.sheet)}</b> : 'không còn ngày này'}
                </p>
                {r.kind === 'GONE' ? (
                  <p className="min-w-0 flex-1 basis-56 text-xs text-red-800">Duyệt là ngừng bán ngày này trên web. Kiểm tra khách đã đặt trước.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {WHO.map(([who, label]) => (
                      <PriceInput
                        key={who}
                        label={label}
                        value={pricesOf(r)[who]}
                        disabled={!canApprove || pending}
                        onChange={(v) => setEdited((old) => ({ ...old, [r.date]: who === 'adult' ? (v ? pricesFor(v, r.ref) : { ...pricesOf(r), adult: undefined }) : { ...pricesOf(r), [who]: v } }))}
                      />
                    ))}
                  </div>
                )}
                {r.cost !== undefined && pricesOf(r).adult !== undefined && (
                  <p className="basis-full text-xs tabular-nums text-muted-foreground">Vốn người lớn {formatVnd(r.cost)}, lãi gộp {formatVnd(pricesOf(r).adult! - r.cost)}. Duyệt là ghi luôn giá vốn, trừ ngày kế toán đã nhập.</p>
                )}
                {r.near && <p className="basis-full text-xs text-muted-foreground">Chênh rất nhỏ, có thể đã làm tròn giá bán. Bấm &quot;Giữ như web&quot; nếu đúng ý.</p>}
                {r.far && <p className="basis-full text-xs font-medium text-red-800">Lệch hơn 20% so với giá đang bán, xem kỹ trước khi duyệt.</p>}
              </li>
            ))}
          </ul>
          {tour.unpriced > 0 && <p className="mt-2 text-xs text-muted-foreground">Còn {tour.unpriced} ngày mới nhà cung cấp chưa ghi giá, chờ họ ghi rồi mới hiện ở đây.</p>}
          {canApprove && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={pending || !chosen.length} onClick={() => decide(true)} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                {pending ? 'Đang lưu...' : `Duyệt lên web (${chosen.length} ngày)`}
              </button>
              <button type="button" disabled={pending || !chosen.length} onClick={() => decide(false)} className="h-10 rounded-lg border border-border px-4 text-sm font-semibold hover:border-primary disabled:opacity-60">
                Giữ như web ({chosen.length} ngày)
              </button>
            </div>
          )}
        </>
      )}
      <Costs tour={tour} canApprove={canApprove} onDone={onDone} />
    </li>
  )
}

/** Adult cost of dates already on the website. Internal, never shown to customers. */
function Costs({ tour, canApprove, onDone }: { tour: TourReview; canApprove: boolean; onDone: (r: SheetActionResult) => void }) {
  const [pending, start] = useTransition()
  if (!tour.costs.length) return null
  const ready = tour.costs.filter((c) => !c.byHand)
  return (
    <div className="mt-4 rounded-lg border border-dashed border-red-300 p-3">
      <p className="text-sm font-medium">Giá vốn người lớn theo bảng</p>
      <p className="text-xs text-muted-foreground">Giá trong bảng trừ Com. Nội bộ, không hiện ra web. Vốn trẻ em, em bé, phòng đơn để trống cho kế toán nhập.</p>
      <ul className="mt-2 divide-y divide-border text-sm tabular-nums">
        {tour.costs.map((c) => (
          <li key={c.date} className="flex flex-wrap gap-x-4 gap-y-0.5 py-1.5">
            <span className="w-24">{formatVnDate(c.date)}</span>
            <span>Vốn <b>{formatVnd(c.cost)}</b> <span className="text-xs text-muted-foreground">(Com {formatVnd(c.com)})</span></span>
            {c.web !== undefined && <span className={cn('text-xs leading-5', c.web < c.cost ? 'font-semibold text-red-800' : 'text-muted-foreground')}>Lãi gộp theo giá web {formatVnd(c.web - c.cost)}</span>}
            {c.current !== undefined && <span className="text-xs leading-5 text-amber-900">{c.byHand ? `Kế toán đang ghi ${formatVnd(c.current)}, giữ nguyên` : `Đang ghi ${formatVnd(c.current)}`}</span>}
          </li>
        ))}
      </ul>
      {canApprove && ready.length > 0 && (
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => onDone(await approveCostsAction(tour.id, ready.map(({ date, cost }) => ({ date, cost })))))}
          className="mt-2 h-10 rounded-lg border border-border px-4 text-sm font-semibold hover:border-primary disabled:opacity-60"
        >
          {pending ? 'Đang lưu...' : `Ghi giá vốn (${ready.length} ngày)`}
        </button>
      )}
    </div>
  )
}

/** New dates and other prices in the suppliers' tables, prepared for one click. Nothing changes on the website before that. */
export function SheetReview({ tours, linkedCount, canApprove }: { tours: TourReview[]; linkedCount: number; canApprove: boolean }) {
  const router = useRouter()
  const [result, setResult] = useState<SheetActionResult | null>(null)
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-semibold"><ClipboardCheck className="size-4 text-primary" aria-hidden /> Chờ duyệt lên web ({tours.length})</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        So bảng nhà cung cấp với tour đang bán. Giá trẻ em và em bé tính theo tỷ lệ đang dùng của tour, sửa được trước khi duyệt. &quot;Giữ như web&quot; là không hỏi lại, trừ khi họ đổi giá khác.
      </p>
      {!canApprove && <p className="mt-2 text-xs text-amber-900">Bạn xem được. Duyệt cần cả quyền sửa giá vốn và quyền đăng tour.</p>}
      {result && <p role="status" className={cn('mt-3 rounded-lg p-3 text-sm', result.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{result.message}</p>}
      {tours.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{linkedCount ? `Cả ${linkedCount} tour đã nối đều khớp với bảng.` : 'Chưa có tour nào nối với bảng. Mở hồ sơ nhà cung cấp, mục "Số chỗ cho tour trên web" để nối.'}</p>
      ) : (
        <ul className="mt-1 divide-y divide-border">
          {tours.map((t) => (
            <TourCard key={t.id + JSON.stringify(t.rows)} tour={t} canApprove={canApprove} onDone={(r) => { setResult(r); if (r.ok) router.refresh() }} />
          ))}
        </ul>
      )}
    </section>
  )
}
