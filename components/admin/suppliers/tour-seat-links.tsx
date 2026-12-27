'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Armchair } from 'lucide-react'
import { linkTourProgramAction, type SheetActionResult } from '@/app/admin/nha-cung-cap/nhac-lich/actions'
import { SeatBadge } from '@/components/admin/suppliers/seat-badge'
import { upcoming, type PriceSheet, type SheetProgram } from '@/lib/supplier-sheets/model'
import { doubtfulLink, linkedProgram, suggestPrograms, type TourSheetLink } from '@/lib/supplier-sheets/seats'
import { cn } from '@/lib/utils'

type Tour = { id: string; name: string; dates: string[] }
type Choice = { sheet: PriceSheet; program: SheetProgram }
const SHOWN = 6
const label = (p: SheetProgram) => [p.name, p.duration, p.remark].filter(Boolean).join(' · ').slice(0, 140)
const short = (date: string) => `${date.slice(8)}/${date.slice(5, 7)}`

function Row({ tour, link, sheets, today, canEdit, pending, onPick }: { tour: Tour; link?: TourSheetLink; sheets: PriceSheet[]; today: string; canEdit: boolean; pending: boolean; onPick: (c: Choice | null) => void }) {
  const [open, setOpen] = useState(false)
  const all: Choice[] = sheets.flatMap((sheet) => (sheet.programs ?? []).filter((p) => upcoming(p, today).length).map((program) => ({ sheet, program })))
  const program = link && linkedProgram(link, sheets.find((s) => s.id === link.priceSheetId)?.programs ?? [])
  const doubt = program && doubtfulLink(tour, program, today)
  const seats = program ? upcoming(program, today).filter((d) => d.seats) : []
  const suggestions = open ? suggestPrograms(tour, all.map((c) => c.program), today) : []
  const suggested = suggestions.flatMap((s) => all.filter((c) => c.program === s.program).map((c) => ({ ...c, sameDates: s.sameDates })))
  const groups = [...new Set(all.map((c) => c.program.tab ?? c.sheet.label ?? 'Bảng tổng hợp'))]
  const pick = (value: string) => {
    if (value === '') return
    onPick(all[Number(value)])
    setOpen(false)
  }

  return (
    <li className="py-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1 basis-64">
          <Link href={`/admin/tour-ghep/${tour.id}`} className="font-medium hover:text-primary hover:underline">{tour.name}</Link>
          <p className={cn('text-xs', link && !program ? 'text-red-700' : 'text-muted-foreground')}>
            {!link ? 'Chưa nối, web ghi theo tình trạng nhân viên đặt.' : program ? `Theo chương trình: ${label(program)}${program.tab ? ` (${program.tab})` : ''}` : `Không còn thấy "${link.programName}" trong bảng. Chọn lại chương trình.`}
          </p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <button type="button" disabled={pending} onClick={() => setOpen(!open)} className="min-h-8 rounded-md border border-border px-2 text-xs font-semibold hover:border-primary disabled:opacity-60">{open ? 'Đóng' : link ? 'Đổi' : 'Nối chương trình'}</button>
            {link && <button type="button" disabled={pending} onClick={() => onPick(null)} className="min-h-8 rounded-md border border-border px-2 text-xs hover:border-primary disabled:opacity-60">Bỏ nối</button>}
          </div>
        )}
      </div>
      {doubt && <p className="mt-1 rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900">{doubt}{canEdit ? ' Kiểm tra lại, bấm Đổi nếu sai.' : ''}</p>}
      {program && (seats.length ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {seats.slice(0, SHOWN).map((d) => <SeatBadge key={d.date} seats={d.seats!} date={short(d.date)} />)}
          {seats.length > SHOWN && <span className="text-xs text-muted-foreground">và {seats.length - SHOWN} ngày nữa</span>}
        </div>
      ) : <p className="mt-1 text-xs text-muted-foreground">Bảng không ghi số chỗ cho chương trình này.</p>)}
      {open && (
        <div className="mt-2 space-y-2 rounded-lg bg-muted/50 p-3">
          {suggested.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium">Có thể là:</p>
              {suggested.map((c) => (
                <button key={c.sheet.id + c.program.key} type="button" disabled={pending} onClick={() => pick(String(all.findIndex((a) => a.program === c.program)))} className="block w-full rounded-lg border border-border bg-background px-3 py-2 text-left text-xs hover:border-primary disabled:opacity-60">
                  <b>{label(c.program)}</b>{c.program.tab ? ` (${c.program.tab})` : ''} · {c.sameDates ? `trùng ${c.sameDates} ngày khởi hành` : 'chưa trùng ngày nào'}
                </button>
              ))}
            </div>
          )}
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Tất cả chương trình đang chạy ({all.length})</span>
            <select className="h-10 w-full rounded-lg border border-border bg-background px-2 text-sm" value="" disabled={pending} onChange={(e) => pick(e.target.value)}>
              <option value="">Chọn chương trình</option>
              {groups.map((g) => (
                <optgroup key={g} label={g}>
                  {all.map((c, i) => (c.program.tab ?? c.sheet.label ?? 'Bảng tổng hợp') === g && <option key={i} value={i}>{label(c.program)} (từ {short(upcoming(c.program, today)[0].date)})</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        </div>
      )}
    </li>
  )
}

/** Tour on the website ↔ programme in the supplier's table: linked once by a person, then the status follows every morning. */
export function TourSeatLinks({ supplierId, tours, sheets, links, today, canEdit }: { supplierId: string; tours: Tour[]; sheets: PriceSheet[]; links: TourSheetLink[]; today: string; canEdit: boolean }) {
  const router = useRouter()
  const [message, setMessage] = useState<SheetActionResult | null>(null)
  const [pending, start] = useTransition()
  const pick = (tourId: string, c: Choice | null) =>
    start(async () => {
      const result = await linkTourProgramAction(supplierId, tourId, c && { priceSheetId: c.sheet.id, programKey: c.program.key, programTab: c.program.tab })
      setMessage(result)
      if (result.ok) router.refresh()
    })
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-semibold"><Armchair className="size-4 text-primary" aria-hidden /> Số chỗ cho tour trên web</h2>
      <p className="mt-1 text-xs text-muted-foreground">Nối mỗi tour với một chương trình trong bảng, chỉ làm một lần. Sau đó web tự ghi Nhận khách, Sắp đầy hoặc Hết chỗ mỗi sáng. Con số chỉ nhân viên xem. Tình trạng nhân viên tự đặt trong tour luôn được ưu tiên.</p>
      {message && <p role="status" className={cn('mt-3 rounded-lg p-3 text-sm', message.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{message.message}</p>}
      {tours.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Chưa có tour ghép nào đang đăng gắn với nhà cung cấp này. <Link href="/admin/nha-cung-cap/gan-san-pham" className="font-medium text-primary hover:underline">Gắn tour</Link> trước rồi quay lại đây.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {tours.map((t) => <Row key={t.id} tour={t} link={links.find((l) => l.tourId === t.id)} sheets={sheets} today={today} canEdit={canEdit} pending={pending} onPick={(c) => pick(t.id, c)} />)}
        </ul>
      )}
    </section>
  )
}
