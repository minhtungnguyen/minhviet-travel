'use client'

import Link from 'next/link'
import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, Loader2, Plane, RefreshCw } from 'lucide-react'
import { compareFilesAction, type FileReading } from '@/app/admin/nha-cung-cap/[id]/compare-files-action'
import { addRowDatesAction, type SheetActionResult } from '@/app/admin/nha-cung-cap/nhac-lich/actions'
import { ProgramFile, RowStateBadge } from '@/components/admin/suppliers/program-file'
import { SeatBadge } from '@/components/admin/suppliers/seat-badge'
import type { ProgramImports } from '@/components/admin/suppliers/supplier-price-sheets'
import { driveFileOf } from '@/lib/google-sheets/drive-link'
import { addTargets } from '@/lib/supplier-sheets/add-dates'
import type { Flight } from '@/lib/supplier-sheets/file-facts'
import { flightGroups, groupDates, judgeDates, type DateVerdict, type GroupDate, type RouteGroup as Group } from '@/lib/supplier-sheets/groups'
import { costOf, upcoming, type PriceSheet } from '@/lib/supplier-sheets/model'
import { rowState } from '@/lib/supplier-sheets/file-imports'
import { linkRows, sameSheetRow } from '@/lib/supplier-sheets/seats'
import { cn } from '@/lib/utils'

const SMALL = 'inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2 text-xs hover:border-primary disabled:opacity-60'
const AT_ONCE = 3
const short = (date: string) => `${date.slice(8)}/${date.slice(5, 7)}`
const money = (v?: number) => (v === undefined ? '—' : `${v.toLocaleString('vi-VN')}đ`)
const flightText = (list: Flight[]) => list.map((f) => `${f.code} ${f.time}`).join(', ')

const VERDICT: Record<DateVerdict['state'], { text: string; className: string }> = {
  ON_TOUR: { text: 'Đã có trong tour', className: 'bg-emerald-100 text-emerald-900' },
  SAME: { text: 'Cùng chuyến bay với tour', className: 'bg-emerald-50 text-emerald-800' },
  OTHER: { text: 'Khác chuyến bay với tour', className: 'bg-amber-100 text-amber-900' },
  CLASH: { text: 'File tự mâu thuẫn', className: 'bg-red-100 text-red-800' },
  UNKNOWN: { text: 'Chưa so được', className: 'bg-muted text-muted-foreground' },
  NO_PRICE: { text: 'Chưa có giá', className: 'bg-amber-100 text-amber-900' },
}

/**
 * The rows of one programme as one block: every date with its price, seats and
 * flights, read out of the supplier's files when the block opens. Dates go into
 * our tour with a tick each, all at once.
 */
export function RouteGroup({ group, today, sheet, imports }: { group: Group; today: string; sheet: PriceSheet; imports: ProgramImports }) {
  const router = useRouter()
  const { rows, whole } = group
  const targets = imports ? addTargets(whole, sheet.id, imports.tours, imports.links, sheet.programs ?? [], today) : []
  const refs = rows.map((r) => ({ programKey: r.key, programTab: r.tab }))
  const followed = targets.find((t) => imports?.links.some((l) => l.tourId === t.tour.id && l.priceSheetId === sheet.id && linkRows(l).some((r) => refs.some((x) => sameSheetRow(r, x)))))
  const [tourId, setTourId] = useState<string>()
  const target = targets.find((t) => t.tour.id === (tourId ?? followed?.tour.id ?? (targets.length === 1 ? targets[0].tour.id : '')))

  const links = [...new Set(rows.filter((r) => upcoming(r, today).length).flatMap((r) => r.links))]
  const readable = links.filter(driveFileOf)
  const [files, setFiles] = useState<Record<string, FileReading>>({})
  const [reading, setReading] = useState(false)
  const [failed, setFailed] = useState('')
  const asked = useRef(false)
  const read = async (again: boolean) => {
    asked.current = true
    setReading(true)
    setFailed('')
    for (let i = 0; i < readable.length; i += AT_ONCE) {
      const result = await compareFilesAction(sheet.supplierId, { priceSheetId: sheet.id, links: readable.slice(i, i + AT_ONCE), again }).catch(() => ({ ok: false as const, message: 'Mất kết nối khi đọc file. Bấm "Đọc lại các file".' }))
      if (!result.ok) {
        setFailed(result.message)
        break
      }
      setFiles((now) => ({ ...now, ...Object.fromEntries(result.files.map((f) => [f.link, f])) }))
    }
    setReading(false)
  }

  const dates = groupDates(group, Object.fromEntries(Object.entries(files).map(([link, f]) => [link, f.facts])), today)
  const verdicts = judgeDates(dates, target?.tour.dates ?? [])
  const ways = flightGroups(dates)
  const byHand = (state?: DateVerdict['state']) => state !== 'ON_TOUR' && state !== 'NO_PRICE'
  // What the person ticked or unticked; the rest follows the comparison.
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const ticked = dates.filter((d) => {
    const state = verdicts.get(d.id)?.state
    return byHand(state) && (touched[d.id] ?? state === 'SAME')
  })
  const toggle = (d: GroupDate, on: boolean) => setTouched((now) => ({ ...now, [d.id]: on, ...(on ? Object.fromEntries(dates.filter((x) => x.id !== d.id && x.departure.date === d.departure.date).map((x) => [x.id, false])) : {}) }))

  const [result, setResult] = useState<SheetActionResult | null>(null)
  const [pending, start] = useTransition()
  const link = target && imports?.links.find((l) => l.tourId === target.tour.id)
  /** Rows to follow: a ticked date, or a date the tour already sells and nobody follows yet. */
  const chosen = rows.filter((row) => ticked.some((d) => d.row === row) || (dates.some((d) => d.row === row && verdicts.get(d.id)?.state === 'ON_TOUR') && !(link && linkRows(link).some((r) => sameSheetRow(r, { programKey: row.key, programTab: row.tab })))))
  const add = () =>
    start(async () => {
      if (!target) return
      const r = await addRowDatesAction(sheet.supplierId, target.tour.id, {
        priceSheetId: sheet.id,
        rows: chosen.map((row) => ({
          programKey: row.key,
          programTab: row.tab,
          seen: upcoming(row, today).map(({ date, price }) => ({ date, price })),
          skip: dates.filter((d) => d.row === row && !ticked.includes(d) && verdicts.get(d.id)?.state !== 'ON_TOUR').map((d) => d.departure.date),
        })),
      }).catch((): SheetActionResult => ({ ok: false, message: 'Mất kết nối. Tải lại trang rồi thử lại.' }))
      setResult(r)
      if (r.ok) {
        setTouched({})
        router.refresh()
      }
    })

  const onTour = followed ? dates.filter((d) => followed.tour.dates.includes(d.departure.date)).length : 0
  const state = imports && rowState(whole, imports.files, false, today)
  const done = Object.keys(files).length
  const oneRemark = rows.every((r) => r.remark === whole.remark)
  const notes = [...new Set(rows.flatMap((r) => (r.note ? [r.note] : [])))]
  return (
    <details className="group border-t border-border py-2.5" onToggle={(e) => { if (e.currentTarget.open && !asked.current && readable.length) void read(false) }}>
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="min-w-0 flex-1 basis-64 font-medium">
          {whole.name} {whole.duration && <span className="font-normal text-muted-foreground">{whole.duration}</span>}
          {whole.section && <span className="block text-xs font-normal text-muted-foreground">{whole.section}</span>}
          {oneRemark && whole.remark && <span className="block text-xs font-normal text-muted-foreground">{whole.remark}</span>}
        </span>
        <span className="text-xs text-muted-foreground">{dates.length} ngày: {dates.slice(0, 6).map((d) => short(d.departure.date)).join(', ')}{dates.length > 6 && '...'}</span>
        {rows.length > 1 && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-900">Gộp {rows.length} dòng</span>}
        {onTour > 0 && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-900">{onTour}/{dates.length} ngày đã có trong tour</span>}
        {state && !onTour && <RowStateBadge state={state} />}
      </summary>
      <div className="mt-3 space-y-3 text-sm">
        {(readable.length > 0 || ways.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 p-3 text-xs sm:text-sm">
            <p className="min-w-0 flex-1 basis-56" role="status">
              {reading ? <><Loader2 className="mr-1 inline size-3.5 animate-spin" aria-hidden /> Đang mở {readable.length} file để so chuyến bay ({done}/{readable.length})...</>
                : ways.length > 1 ? <><b>{ways.length} lịch bay khác nhau:</b> {ways.map((g) => g.map((d) => short(d.departure.date)).join(' + ')).join('; ')}.</>
                : ways.length === 1 ? <><b>{ways[0].length === dates.length ? 'Tất cả các ngày cùng một lịch bay.' : `Cùng một lịch bay: ${ways[0].map((d) => short(d.departure.date)).join(', ')}.`}</b></>
                : done ? 'Chưa thấy số hiệu chuyến bay trong các file.' : 'Chưa so các file.'}
              {failed && <span className="block text-red-800">{failed}</span>}
            </p>
            {readable.length > 0 && <button type="button" disabled={reading} onClick={() => read(true)} className={cn(SMALL, 'bg-background')}><RefreshCw className="size-3.5" aria-hidden /> Đọc lại các file</button>}
          </div>
        )}

        {targets.length > 0 && (
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Thêm ngày vào tour nào?</span>
            <select className="h-10 w-full rounded-lg border border-border bg-background px-2 text-sm" value={target?.tour.id ?? ''} onChange={(e) => { setTourId(e.target.value); setTouched({}); setResult(null) }}>
              <option value="">Chọn tour</option>
              {targets.map(({ tour }) => <option key={tour.id} value={tour.id}>{tour.name}{tour.status === 'DRAFT' ? ' (nháp)' : ''}</option>)}
            </select>
          </label>
        )}

        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
          {dates.map((d) => {
            const verdict = verdicts.get(d.id)!
            const { facts, departure, row } = d
            const label = target && (verdict.state !== 'UNKNOWN' || !reading) ? VERDICT[verdict.state] : facts?.clash ? VERDICT.CLASH : null
            const other = facts?.prices.length && departure.price !== undefined && !facts.prices.includes(departure.price) ? facts.prices : null
            const error = d.link && files[d.link]?.error
            const cost = costOf(departure)
            return (
              <li key={d.id} className={cn('p-3', ticked.includes(d) && 'bg-primary/5')}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 tabular-nums">
                  <label className={cn('flex min-h-8 items-center gap-2 font-semibold', target && byHand(verdict.state) && 'cursor-pointer')}>
                    {target && <input type="checkbox" className="size-4" disabled={!byHand(verdict.state) || pending} checked={verdict.state === 'ON_TOUR' || ticked.includes(d)} onChange={(e) => toggle(d, e.target.checked)} />}
                    {short(departure.date)}
                  </label>
                  <b>{departure.price === undefined ? 'Chưa có giá' : money(departure.price)}</b>
                  <span className="text-xs text-muted-foreground">Com {departure.com === undefined ? departure.comNote ?? '—' : money(departure.com)}, vốn {money(cost)}</span>
                  {departure.seats && <SeatBadge seats={departure.seats} />}
                  {label && <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium sm:ml-auto', label.className)}>{label.text}</span>}
                </div>
                <div className="mt-1 space-y-1 text-xs text-muted-foreground">
                  {facts && facts.flights.length > 0 && !facts.clash && <p><Plane className="mr-1 inline size-3.5" aria-hidden />{flightText(facts.flights)}</p>}
                  {facts?.clash && (
                    <p className="text-red-800"><AlertTriangle className="mr-1 inline size-3.5" aria-hidden />Bảng giờ bay ghi {flightText(facts.clash.table)}, nhưng lịch trình ghi {flightText(facts.clash.text)}. Hỏi lại nhà cung cấp trước khi bán.</p>
                  )}
                  {verdict.planDays.length > 0 && <p>Lịch trình khác tour ở: {verdict.planDays.map((n) => `ngày ${n} (${facts?.plan[n - 1] ?? 'không có'})`).join('; ')}.</p>}
                  {other && <p>File ghi giá {other.map(money).join(', ')}, khác giá trong bảng.</p>}
                  {facts?.unnamed && <p>File không ghi ngày {short(departure.date)}.</p>}
                  {!d.link && !reading && done > 0 && row.links.length > 1 && <p>Dòng này có {row.links.length} file, chưa rõ file nào của ngày này.</p>}
                  {row.links.length === 0 && <p>Dòng này chưa có file chương trình.</p>}
                  {error && <p className="text-red-800">{error}</p>}
                  {!oneRemark && row.remark && <p>{row.remark}</p>}
                  {row.transport && <p>{row.transport}</p>}
                </div>
              </li>
            )
          })}
        </ul>
        {dates.some((d) => d.departure.seats?.total && d.departure.seats.left === undefined) && <p className="text-xs text-muted-foreground">Số chỗ là cỡ đoàn của từng ngày, họ không ghi còn bao nhiêu. Mỗi ngày là một đoàn riêng nên không cộng lại.</p>}
        {notes.map((n) => <p key={n} className="text-xs text-muted-foreground">Ghi chú của họ: {n}</p>)}

        {target && (
          <div className="space-y-2">
            <button type="button" disabled={pending || reading || !chosen.length} onClick={add} className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {pending ? 'Đang thêm...' : ticked.length ? `Thêm ${ticked.length} ngày${target.tour.status === 'PUBLISHED' ? ', lên web ngay' : ' vào bản nháp'}` : chosen.length ? 'Theo thêm các dòng này' : 'Chọn ngày cần thêm'}
            </button>
            <p className="text-xs text-muted-foreground">
              {`Hệ thống chỉ chọn sẵn ngày cùng chuyến bay với tour. Giá trẻ em tính theo tỷ lệ của tour. Không gọi AI, không tốn phí. `}
              <Link href={`/admin/tour-ghep/${target.tour.id}`} target="_blank" className="font-medium text-primary hover:underline">Mở tour để so</Link>
            </p>
          </div>
        )}
        {result && !pending && <p role="status" className={cn('rounded-lg p-3 text-sm', result.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{result.message}</p>}

        {links.length > 0 && (
          <details className="rounded-lg border border-border px-3 py-2">
            <summary className="cursor-pointer text-xs font-medium sm:text-sm">{links.length} file chương trình{imports ? ', đưa vào AI Import' : ''}</summary>
            <div className="mt-2 space-y-2">
              {imports && !target && <p className="text-xs text-muted-foreground">Chưa có tour cho hành trình này: chỉ cần đưa một file vào AI Import, các ngày còn lại thêm bằng ô chọn ở trên.</p>}
              {rows.flatMap((row) =>
                row.links.filter((l) => links.includes(l)).map((l, i) => {
                  const mine = dates.filter((d) => d.link === l && d.row === row).map((d) => short(d.departure.date))
                  return <ProgramFile key={`${row.key}|${l}`} supplierId={sheet.supplierId} target={{ priceSheetId: sheet.id, programKey: row.key, programTab: row.tab, link: l }} label={`File ${mine.length ? mine.join(', ') : `${upcoming(row, today).map((d) => short(d.date)).join(', ')} (${i + 1})`}`} job={imports?.files.find((f) => f.link === l)} canImport={imports !== null} />
                }),
              )}
            </div>
          </details>
        )}
      </div>
    </details>
  )
}
