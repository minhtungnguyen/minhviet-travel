'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ExternalLink, Lock, Pencil, Plus, RefreshCw } from 'lucide-react'
import { readPriceSheetAction, savePriceSheetAction, type SheetActionResult } from '@/app/admin/nha-cung-cap/nhac-lich/actions'
import { AddRowDates } from '@/components/admin/suppliers/add-row-dates'
import { AutoRefresh } from '@/components/admin/ai-import/auto-refresh'
import { ProgramFile, RowStateBadge } from '@/components/admin/suppliers/program-file'
import { RouteGroup } from '@/components/admin/suppliers/route-group'
import { DailyTourTable } from '@/components/admin/suppliers/daily-tour-table'
import { SeatBadge } from '@/components/admin/suppliers/seat-badge'
import { DaysLeft } from '@/components/admin/suppliers/supplier-sheets-overview'
import { formatVnDate } from '@/lib/suppliers/documents/model'
import { categoryName, type SupplierCategory } from '@/lib/suppliers/groups'
import { costOf, daysBetween, lastDate, REMIND_DAYS_DEFAULT, REMIND_DAYS_LAST, running, sheetUrl, upcoming, type PriceSheet, type ProgramChange, type SheetChangeRow, type SheetDeparture, type SheetProgram } from '@/lib/supplier-sheets/model'
import { rowState, type FileImport } from '@/lib/supplier-sheets/file-imports'
import { addTargets } from '@/lib/supplier-sheets/add-dates'
import { isSpread, routeGroups } from '@/lib/supplier-sheets/groups'
import { linkRows, sameSheetRow, type TourSheetLink } from '@/lib/supplier-sheets/seats'
import type { DatesTarget } from '@/lib/supplier-sheets/store'
import { cn } from '@/lib/utils'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'
const SMALL = 'inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2 text-xs hover:border-primary disabled:opacity-60'
const money = (v?: number) => (v === undefined ? '—' : v.toLocaleString('vi-VN'))
const moment = (iso: string) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })

type Draft = { id: string | null; categoryKey: string; label: string; link: string; enabled: boolean; remindDays: string; tabs: string[]; skippedTabs: string[] }

/** Dates that share one price and Com stand on one line. */
function priceLines(list: SheetDeparture[]) {
  const groups = new Map<string, { first: SheetDeparture; dates: string[] }>()
  for (const d of list) {
    const key = `${d.price}|${d.com}|${d.comNote}|${d.line}|${d.check}`
    const group = groups.get(key) ?? { first: d, dates: [] }
    group.dates.push(d.date)
    groups.set(key, group)
  }
  return [...groups.values()]
}

const shortDates = (dates: string[]) => {
  const months = new Map<string, string[]>()
  for (const d of dates) months.set(d.slice(0, 7), [...(months.get(d.slice(0, 7)) ?? []), d.slice(8)])
  return [...months].map(([m, days]) => `${days.join(', ')}/${m.slice(5)}`).join('; ')
}

/** What AI Import already did with the files of this table. null = this person may not send files. */
export type ProgramImports = { files: FileImport[]; links: TourSheetLink[]; /** Tours that can take dates; empty when this person may not change tours. */ tours: DatesTarget[] } | null

function Program({ p, today, sheet, imports }: { p: SheetProgram; today: string; sheet: PriceSheet; imports: ProgramImports }) {
  const { remindDays } = sheet
  const dates = upcoming(p, today)
  const last = lastDate(p)
  const left = last ? daysBetween(today, last) : undefined
  const following = (imports?.links ?? []).filter((l) => l.priceSheetId === sheet.id && linkRows(l).some((r) => sameSheetRow(r, { programKey: p.key, programTab: p.tab })))
  // A row whose dates already went into a tour needs no second one.
  const targets = imports && !following.length ? addTargets(p, sheet.id, imports.tours, imports.links, sheet.programs ?? [], today) : []
  const state = imports && rowState(p, imports.files, following.length > 0, today)
  return (
    <details className="group border-t border-border py-2.5">
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="min-w-0 flex-1 basis-64 font-medium">
          {p.name} {p.duration && <span className="font-normal text-muted-foreground">{p.duration}</span>}
          {p.remark && <span className="block text-xs font-normal text-muted-foreground">{p.remark}</span>}
        </span>
        <span className="text-xs text-muted-foreground">{dates.length ? `${dates.length} ngày, đến ${formatVnDate(last)}` : 'Chưa có ngày sắp tới'}</span>
        {dates.length > 0 && left !== undefined && left <= remindDays && <DaysLeft days={left} />}
        {p.stopped && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">Họ đã dừng bán</span>}
        {p.doubts && (dates.length > 0 || sheet.sourceType === 'DOC') && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">Cần xem lại</span>}
        {state && <RowStateBadge state={state} />}
      </summary>
      <div className="mt-2 space-y-2 text-sm">
        {dates.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr><th className="py-1 pr-1.5 sm:pr-3 font-medium">Ngày khởi hành</th><th className="px-1.5 sm:px-3 text-right font-medium">Giá bán lẻ</th><th className="px-1.5 sm:px-3 text-right font-medium">Com</th><th className="pl-1.5 sm:pl-3 text-right font-medium">Giá vốn</th></tr>
              </thead>
              <tbody>
                {priceLines(dates).map(({ first, dates: days }) => (
                  <tr key={days[0]} className="border-t border-border/60 align-top tabular-nums">
                    <td className="py-1.5 pr-1.5 sm:pr-3">
                      {shortDates(days)}
                      {first.check && <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">Cần xem lại</span>}
                      {first.line && <span className="mt-0.5 block max-w-md font-normal whitespace-pre-line text-muted-foreground">Họ viết: {first.line}</span>}
                    </td>
                    <td className="px-1.5 sm:px-3 py-1.5 text-right">{first.price === undefined ? <span className="font-semibold text-amber-700">Chưa có giá</span> : money(first.price)}</td>
                    <td className="px-1.5 sm:px-3 py-1.5 text-right">{first.com === undefined && first.comNote ? first.comNote : money(first.com)}{first.com !== undefined && first.comNote && <span className="block text-xs text-muted-foreground">{first.comNote}</span>}</td>
                    <td className="py-1.5 pl-1.5 sm:pl-3 text-right font-semibold">{money(costOf(first))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {dates.some((d) => d.seats) && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Số chỗ:</span>
            {dates.map((d) => d.seats && <SeatBadge key={d.date} seats={d.seats} date={`${d.date.slice(8)}/${d.date.slice(5, 7)}`} />)}
          </div>
        )}
        {p.transport && <p className="text-xs text-muted-foreground">{p.transport}</p>}
        {p.note && <p className="text-xs text-muted-foreground">Ghi chú của họ: {p.note}</p>}
        {p.doubts?.map((d) => <p key={d} className="rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-900">Cần xem lại: {d}</p>)}
        {p.links.length > 0 && (
          <div className="space-y-2">
            {p.links.map((l, i) => (
              <ProgramFile key={l} supplierId={sheet.supplierId} target={{ priceSheetId: sheet.id, programKey: p.key, programTab: p.tab, link: l }} label={`File chương trình${p.links.length > 1 ? ` ${i + 1}` : ''}`} job={imports?.files.find((f) => f.link === l)} canImport={imports !== null} />
            ))}
          </div>
        )}
        {imports && <AddRowDates supplierId={sheet.supplierId} priceSheetId={sheet.id} program={p} targets={targets} today={today} />}
      </div>
    </details>
  )
}

/** Rows of one programme stand together, whatever date or month the supplier split them by. */
function Programs({ programs, today, ...rest }: { programs: SheetProgram[]; today: string; sheet: PriceSheet; imports: ProgramImports }) {
  return routeGroups(programs, today).map((g) => (isSpread(g, today) ? <RouteGroup key={g.key} group={g} today={today} {...rest} /> : <Program key={g.key} p={g.whole} today={today} {...rest} />))
}

function changeText(c: ProgramChange) {
  if (c.kind === 'GONE') return 'không còn trong bảng'
  const parts = [
    c.kind === 'NEW' && 'chương trình mới',
    ...(c.lines ?? []),
    c.added.length && `thêm ${c.added.length} ngày (${shortDates(c.added.map((d) => d.date))})`,
    c.removed.length && `bỏ ${c.removed.length} ngày (${shortDates(c.removed)})`,
    ...c.prices.map((v) => `giá ${money(v.from)} → ${money(v.to)} (${shortDates(v.dates)})`),
    ...c.coms.map((v) => `Com ${money(v.from)} → ${money(v.to)} (${shortDates(v.dates)})`),
    c.newLinks.length && c.kind !== 'NEW' && (c.lines ? 'link chương trình mới' : 'file chương trình mới'),
    c.transport && 'đổi phương tiện hoặc giờ đi',
    c.note && `ghi chú: ${c.note}`,
  ]
  return parts.filter(Boolean).join('; ')
}

/**
 * "Bảng tổng hợp lịch và giá": the supplier's own Google Sheet, read every
 * morning. Holds cost prices, so only people with group_tour.cost.read get it.
 */
export function SupplierPriceSheets({ supplierId, serviceTypes, sheets, history, categories, today, canEdit, imports = null }: { supplierId: string; serviceTypes: string[]; sheets: PriceSheet[]; history: SheetChangeRow[]; categories: SupplierCategory[]; today: string; canEdit: boolean; imports?: ProgramImports }) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [message, setMessage] = useState<SheetActionResult | null>(null)
  const [pending, start] = useTransition()

  const run = (work: () => Promise<SheetActionResult>, close = false) =>
    start(async () => {
      const result = await work()
      setMessage(result)
      if (result.ok && close) setDraft(null)
      if (result.ok) router.refresh()
    })
  const edit = (s?: PriceSheet) => {
    setMessage(null)
    setDraft({ id: s?.id ?? null, categoryKey: s?.categoryKey ?? serviceTypes[0] ?? '', label: s?.label ?? '', link: s ? sheetUrl(s.sheetId, s.sourceType) : '', enabled: s?.enabled ?? true, remindDays: String(s?.remindDays ?? REMIND_DAYS_DEFAULT), tabs: s?.tabs ?? [], skippedTabs: s?.skippedTabs ?? [] })
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      {imports?.files.some((f) => f.status === 'queued' || f.status === 'processing') && <AutoRefresh seconds={8} />}
      <div className="flex flex-wrap items-center gap-2">
        <Lock className="h-4 w-4 text-slate-700" aria-hidden />
        <h2 className="font-semibold">Bảng tổng hợp lịch và giá</h2>
        {canEdit && !draft && (
          <button type="button" onClick={() => edit()} disabled={!serviceTypes.length} className={cn(SMALL, 'ml-auto font-semibold')}><Plus className="size-3.5" aria-hidden /> Thêm link bảng</button>
        )}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Chỉ người được xem giá vốn thấy mục này. Hệ thống đọc bảng lúc 7 giờ sáng mỗi ngày, có thay đổi thì báo nhóm Telegram. Giá vốn = giá bán lẻ trừ Com, hoặc giá đại lý khi bảng ghi sẵn.
      </p>
      {canEdit && !serviceTypes.length && <p className="mt-2 text-sm text-amber-800">Chọn nhóm cho nhà cung cấp trước, rồi mới thêm link được.</p>}
      {message && <p role="status" className={cn('mt-3 rounded-lg p-3 text-sm', message.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{message.message}</p>}

      {draft && (
        <form className="mt-3 grid gap-4 rounded-xl border-2 border-primary/30 p-4 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); run(() => savePriceSheetAction(supplierId, draft.id, draft), true) }}>
          <label className="block space-y-1 text-sm sm:col-span-3">
            <span className="font-medium">Link bảng tổng hợp *</span>
            <input required type="url" className={INPUT} value={draft.link} placeholder="https://docs.google.com/..." onChange={(e) => setDraft({ ...draft, link: e.target.value })} />
            <span className="block text-xs text-muted-foreground">Google Sheet, Google Tài liệu (danh sách chữ) hoặc Excel trên SharePoint, mở được bằng link mà không cần đăng nhập. File nhiều tab chỉ cần một link, không cần link từng tab.</span>
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Mảng dịch vụ</span>
            <select className={INPUT} value={draft.categoryKey} onChange={(e) => setDraft({ ...draft, categoryKey: e.target.value })}>
              {serviceTypes.map((key) => <option key={key} value={key}>{categoryName(categories, key)}</option>)}
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Tên gợi nhớ</span>
            <input className={INPUT} maxLength={120} value={draft.label} placeholder="vd Tour khởi hành Hải Phòng" onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Nhắc trước (ngày)</span>
            <input type="number" min={REMIND_DAYS_LAST + 1} max={180} className={INPUT} value={draft.remindDays} onChange={(e) => setDraft({ ...draft, remindDays: e.target.value })} />
            <span className="block text-xs text-muted-foreground">Trước ngày khởi hành cuối. Nhắc thêm một lần khi còn {REMIND_DAYS_LAST} ngày.</span>
          </label>
          {draft.tabs.length > 1 && (
            <fieldset className="text-sm sm:col-span-3">
              <legend className="font-medium">Tab cần theo dõi</legend>
              <p className="text-xs text-muted-foreground">Bỏ chọn tab cũ hoặc tab mình không bán. Tab mới họ thêm sau này tự được theo dõi.</p>
              <div className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                {draft.tabs.map((t) => (
                  <label key={t} className="flex min-h-8 items-center gap-2">
                    <input type="checkbox" checked={!draft.skippedTabs.includes(t)} onChange={(e) => setDraft({ ...draft, skippedTabs: e.target.checked ? draft.skippedTabs.filter((x) => x !== t) : [...draft.skippedTabs, t] })} /> {t}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <label className="flex items-center gap-2 text-sm sm:col-span-3"><input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} /> Đang theo dõi</label>
          <div className="flex gap-2 sm:col-span-3">
            <button type="submit" disabled={pending} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{pending ? 'Đang lưu và đọc bảng...' : 'Lưu và đọc thử'}</button>
            <button type="button" onClick={() => setDraft(null)} className="h-10 rounded-lg border border-border px-4 text-sm">Hủy</button>
          </div>
        </form>
      )}

      {sheets.length === 0 && !draft && <p className="mt-3 text-sm text-muted-foreground">Chưa có link bảng nào.</p>}
      {sheets.map((s) => {
        const programs = [...(s.programs ?? [])].sort((a, b) => Number(!running(a, today)) - Number(!running(b, today)) || (s.sourceType === 'DOC' ? Number(!a.doubts) - Number(!b.doubts) : 0))
        const groups = s.tabs.filter((t) => programs.some((p) => p.tab === t))
        const unread = programs.find((p) => p.daily)?.daily?.table.unreadTabs ?? []
        const news = history.filter((h) => h.priceSheetId === s.id)
        return (
          <div key={s.id} className="mt-4 rounded-xl border border-border p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="min-w-0 flex-1 basis-48 text-sm font-semibold">{s.label || categoryName(categories, s.categoryKey)}</h3>
              <a href={sheetUrl(s.sheetId, s.sourceType)} target="_blank" rel="noreferrer noopener" className={SMALL}><ExternalLink className="size-3.5" aria-hidden /> Mở bảng</a>
              {canEdit && <button type="button" disabled={pending} onClick={() => run(() => readPriceSheetAction(supplierId, s.id))} className={SMALL}><RefreshCw className={cn('size-3.5', pending && 'animate-spin')} aria-hidden /> Đọc ngay</button>}
              {canEdit && <button type="button" onClick={() => edit(s)} className={SMALL}><Pencil className="size-3.5" aria-hidden /> Sửa</button>}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {s.enabled ? `Nhắc trước ${s.remindDays} ngày` : 'Đang tạm dừng'} · {s.checkedAt ? `Đọc gần nhất ${moment(s.checkedAt)}` : 'Chưa đọc lần nào'}
              {s.changedAt && ` · Bảng đổi gần nhất ${moment(s.changedAt)}`}
            </p>
            {s.error && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">{s.error}</p>}
            {unread.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Chưa đọc (giá theo số khách hoặc không có cột giá đại lý): {unread.join(', ')}</p>}
            {news.length > 0 && (
              <details className="mt-3 rounded-lg bg-muted/50 p-3 text-sm">
                <summary className="cursor-pointer font-medium">Thay đổi gần đây ({news.length} lần)</summary>
                {news.map((h) => (
                  <div key={h.id} className="mt-2">
                    <p className="text-xs font-semibold text-muted-foreground">{moment(h.foundAt)}{!h.notifiedAt && ' · chưa gửi Telegram'}</p>
                    <ul className="list-disc space-y-0.5 pl-5">{h.changes.map((c) => <li key={c.key}><b>{c.name}</b>: {changeText(c)}</li>)}</ul>
                  </div>
                ))}
              </details>
            )}
            {groups.length > 1
              ? groups.map((tab) => {
                  const mine = programs.filter((p) => p.tab === tab)
                  return (
                    <details key={tab} className="mt-3 rounded-lg border border-border px-3 py-2">
                      <summary className="cursor-pointer text-sm font-semibold">{tab} <span className="font-normal text-muted-foreground">{mine[0].daily ? `(${mine.length} tour hằng ngày)` : `(${routeGroups(mine.filter((p) => running(p, today)), today).length} chương trình đang chạy)`}{mine[0].daily?.table.validTo && mine[0].daily.table.validTo < today && <span className="ml-1.5 whitespace-nowrap text-xs font-semibold text-red-700">Giá hết hạn</span>}</span></summary>
                      <div className="mt-2">{mine[0].daily ? <DailyTourTable programs={mine} today={today} /> : <Programs programs={mine} today={today} sheet={s} imports={imports} />}</div>
                    </details>
                  )
                })
              : programs.length > 0 && <div className="mt-3">{programs[0].daily ? <DailyTourTable programs={programs} today={today} /> : <Programs programs={programs} today={today} sheet={s} imports={imports} />}</div>}
          </div>
        )
      })}
    </section>
  )
}
