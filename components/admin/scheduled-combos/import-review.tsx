'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import { approveComboImportAction, discardComboImportAction } from '@/app/admin/combo/actions'
import { CARD, CHANGE_LABELS, fullDate, moment, PRIMARY, SECONDARY } from '@/components/admin/scheduled-combos/labels'
import { thousands } from '@/lib/scheduled-combos/derive'
import { defaultTicked } from '@/lib/scheduled-combos/diff'
import { CHANGE_KINDS, type ChangeKind, type ComboImport, type DepartureRow, type StaffCombo } from '@/lib/scheduled-combos/schema'

const flights = (r: DepartureRow) => `${[r.outboundCode, r.outboundTime].filter(Boolean).join(' ')} · ${[r.returnCode, r.returnTime].filter(Boolean).join(' ') || 'chưa có chuyến về'}`

/** "Giá chờ duyệt" (owner 22/12/2026): tick what goes on the website, then approve once. */
export function ImportReview({ combo, data, canApprove }: { combo: StaffCombo; data: ComboImport; canApprove: boolean }) {
  const router = useRouter()
  const [ticked, setTicked] = useState(() => new Set(defaultTicked(data.changes, data.summary)))
  const [filter, setFilter] = useState<ChangeKind | 'WARN' | 'ALL'>('ALL')
  const [message, setMessage] = useState<string>()
  const [pending, start] = useTransition()
  const open = data.status === 'PENDING'
  const shown = useMemo(() => data.changes.filter((c) => filter === 'ALL' || (filter === 'WARN' ? c.warnings.length > 0 : c.kinds.includes(filter))), [data.changes, filter])
  const back = `/admin/combo/${combo.id}`
  const count = (f: ChangeKind | 'WARN') => data.changes.filter((c) => (f === 'WARN' ? c.warnings.length > 0 : c.kinds.includes(f))).length

  const tick = (keys: string[], on: boolean) =>
    setTicked((old) => {
      const next = new Set(old)
      keys.forEach((k) => (on ? next.add(k) : next.delete(k)))
      return next
    })
  const run = (work: () => ReturnType<typeof approveComboImportAction>) =>
    start(async () => {
      const result = await work()
      if (!result.ok) return setMessage(result.message)
      router.push(back)
      router.refresh()
    })

  return (
    <div className="max-w-6xl space-y-5">
      <Link href={back} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" /> {combo.name}</Link>
      <div>
        <h1 className="font-display text-2xl font-bold">Duyệt giá và lịch</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {data.sourceName}, {data.fromSheet ? 'đọc lúc' : 'tải lên'} {moment(data.createdAt)}. Đọc được {data.summary.rowsRead} ngày từ {data.summary.sheets.map((s) => s.name).join(', ') || 'file'}. {data.changes.length} thay đổi, {data.summary.unchanged} ngày giữ nguyên.
        </p>
      </div>
      {open && data.fromSheet && <p className="rounded-lg bg-secondary px-4 py-3 text-sm">Số chỗ và giờ bay đã tự cập nhật. Danh sách này chỉ còn những thay đổi cần người quyết định. Dòng không tick coi như từ chối, hệ thống không hỏi lại khi giá trong bảng vẫn như vậy.</p>}
      {!open && <p className="rounded-lg bg-secondary px-4 py-3 text-sm">{data.status === 'APPLIED' ? `Đã duyệt ${data.appliedCount ?? 0} thay đổi${data.appliedAt ? ` lúc ${moment(data.appliedAt)}` : ''}.` : 'File này đã được bỏ, không thay đổi gì trên web.'}</p>}
      {data.summary.alerts.map((a) => (
        <p key={a} role="alert" className="flex gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-800"><AlertTriangle className="size-5 shrink-0" /> {a}</p>
      ))}

      <section className={CARD}>
        <div className="flex flex-wrap gap-2">
          {([['ALL', `Tất cả ${data.changes.length}`], ...CHANGE_KINDS.map((k) => [k, `${CHANGE_LABELS[k].label} ${count(k)}`]), ['WARN', `Cần xem kỹ ${count('WARN')}`]] as [typeof filter, string][])
            .filter(([k]) => k === 'ALL' || count(k) > 0)
            .map(([k, label]) => (
              <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={`rounded-full px-3 py-1 text-sm ${filter === k ? 'bg-primary font-semibold text-primary-foreground' : 'bg-secondary'}`}>{label}</button>
            ))}
        </div>
        {data.changes.length === 0 ? (
          <p className="text-sm">File khớp hoàn toàn với web. Duyệt để ghi nhận là số chỗ vừa được kiểm tra.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="w-10 px-2 py-2">
                    <input type="checkbox" aria-label="Chọn tất cả dòng đang xem" disabled={!open || !canApprove} checked={shown.length > 0 && shown.every((c) => ticked.has(c.key))} onChange={(e) => tick(shown.map((c) => c.key), e.target.checked)} />
                  </th>
                  {['Ngày', 'Chuyến bay', 'Thay đổi', ...combo.priceClasses.map((c) => c.label), 'Chỗ'].map((h) => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.key} className="border-t border-border align-top">
                    <td className="px-2 py-2"><input type="checkbox" aria-label={`Duyệt ngày ${fullDate(c.row.departureDate)} ${c.row.outboundCode}`} disabled={!open || !canApprove} checked={ticked.has(c.key)} onChange={(e) => tick([c.key], e.target.checked)} /></td>
                    <td className="whitespace-nowrap px-2 py-2">{fullDate(c.row.departureDate)}<br /><span className="text-muted-foreground">về {fullDate(c.row.returnDate)}</span></td>
                    <td className="px-2 py-2 text-muted-foreground">
                      {flights(c.row)}
                      {c.before && c.kinds.includes('TIME') && <span className="block line-through">{flights(c.before)}</span>}
                    </td>
                    <td className="px-2 py-2">
                      <span className="flex flex-wrap gap-1">{c.kinds.map((k) => <span key={k} className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${CHANGE_LABELS[k].className}`}>{CHANGE_LABELS[k].label}</span>)}</span>
                      {c.warnings.map((w) => <span key={w} className="mt-1 block text-xs text-red-700">{w}</span>)}
                      {c.kinds.includes('MISSING') && <span className="mt-1 block text-xs text-muted-foreground">Duyệt thì ngày này ẩn khỏi web</span>}
                    </td>
                    {combo.priceClasses.map((p) => (
                      <td key={p.key} className="px-2 py-2">
                        {combo.ageBands.map((b) => {
                          const now = c.row.prices[p.key]?.[b.key]
                          const old = c.before?.prices[p.key]?.[b.key]
                          if (now === undefined && old === undefined) return null
                          return (
                            <span key={b.key} className="block whitespace-nowrap">
                              <span className="text-xs text-muted-foreground">{b.label}: </span>
                              {c.before && old !== now && <s className="mr-1 text-muted-foreground">{old === undefined ? 'Liên hệ' : thousands(old)}</s>}
                              <span className={c.before && old !== now ? 'font-semibold' : ''}>{now === undefined ? 'Liên hệ' : thousands(now)}</span>
                            </span>
                          )
                        })}
                        {!c.row.prices[p.key] && !c.before?.prices[p.key] && <span className="text-muted-foreground">Liên hệ</span>}
                      </td>
                    ))}
                    <td className="whitespace-nowrap px-2 py-2">{c.before && c.before.seats !== c.row.seats && <s className="mr-1 text-muted-foreground">{c.before.seats ?? '?'}</s>}{c.row.seats ?? '?'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted-foreground">Giá tính bằng nghìn đồng cho 1 người.</p>
      </section>

      {data.summary.skipped.length > 0 && (
        <details className={CARD}>
          <summary className="cursor-pointer text-sm font-medium">{data.summary.skipped.length} dòng không đọc được</summary>
          <ul className="space-y-1 text-sm text-muted-foreground">{data.summary.skipped.map((s, i) => <li key={i}>{s.where}: {s.reason}</li>)}</ul>
        </details>
      )}

      {open && (
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3">
          {canApprove ? (
            <>
              <button type="button" disabled={pending || (ticked.size === 0 && data.changes.length > 0)} className={PRIMARY} onClick={() => run(() => approveComboImportAction(combo.id, data.id, [...ticked]))}>
                {pending ? 'Đang ghi…' : combo.status === 'PUBLISHED' ? `Duyệt ${ticked.size} thay đổi lên web` : `Duyệt ${ticked.size} thay đổi`}
              </button>
              <button type="button" disabled={pending} className={SECONDARY} onClick={() => run(() => discardComboImportAction(combo.id, data.id))}>{data.fromSheet ? 'Từ chối tất cả' : 'Bỏ file này'}</button>
            </>
          ) : (
            <p className="text-sm">Combo đang hiển thị trên web nên cần quản lý duyệt. Gửi link trang này cho quản lý.</p>
          )}
          {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
        </div>
      )}
    </div>
  )
}
