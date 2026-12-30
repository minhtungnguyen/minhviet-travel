'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Send } from 'lucide-react'
import { linkSupplierGroupAction, type SheetActionResult } from '@/app/admin/nha-cung-cap/nhac-lich/actions'
import { formatVnDate } from '@/lib/suppliers/documents/model'
import type { PriceSheet } from '@/lib/supplier-sheets/model'
import type { RunningOut } from '@/lib/supplier-sheets/reminders'
import { cn } from '@/lib/utils'

const CARD = 'rounded-2xl border border-border bg-card p-4 sm:p-5'
const moment = (iso: string) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })

export function DaysLeft({ days }: { days: number }) {
  return (
    <span className={cn('whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold', days <= 15 ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900')}>
      {days < 0 ? 'Đã hết lịch' : days === 0 ? 'Hôm nay' : `Còn ${days} ngày`}
    </span>
  )
}

function List({ title, note, items }: { title: string; note: string; items: RunningOut[] }) {
  return (
    <section className={CARD}>
      <h2 className="font-semibold">{title} ({items.length})</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Không có chương trình nào sắp hết lịch.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {items.map((i) => (
            <li key={i.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
              <div className="min-w-0 flex-1 basis-60">
                <Link href={i.href} className="font-medium hover:text-primary hover:underline">{i.name}</Link>
                <p className="text-xs text-muted-foreground">{i.supplierName}</p>
              </div>
              {i.unchangedDays ? <span className="text-amber-800">{i.unchangedDays} ngày không đổi, cần hỏi lại giá</span> : <><span className="tabular-nums">Ngày cuối {formatVnDate(i.lastDate)}</span><DaysLeft days={i.daysLeft} /></>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Telegram group, programmes running out of dates, and every supplier sheet being watched. */
export function SupplierSheetsOverview({ groupTitle, canEdit, items, sheets }: { groupTitle?: string; canEdit: boolean; items: RunningOut[]; sheets: (Omit<PriceSheet, 'programs'> & { supplierName: string; programCount?: number })[] }) {
  const [result, setResult] = useState<SheetActionResult | null>(null)
  const [pending, start] = useTransition()
  return (
    <div className="space-y-5">
      <section className={CARD}>
        <h2 className="flex items-center gap-2 font-semibold"><Send className="size-4 text-primary" aria-hidden /> Nhóm Telegram nhận tin</h2>
        <p className={cn('mt-1 text-sm', groupTitle ? 'text-emerald-700' : 'text-amber-800')}>
          {groupTitle ? `Đang gửi vào nhóm "${groupTitle}".` : 'Chưa nối nhóm nào, nên chưa gửi được tin. Tạo nhóm "Nhắc lịch nhà cung cấp" trong Telegram rồi bấm nút dưới đây.'}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">Tin có Com, nên chỉ mời người được xem giá vốn vào nhóm.</p>
        {canEdit && (
          <button type="button" disabled={pending} onClick={() => start(async () => setResult(await linkSupplierGroupAction()))} className="mt-3 h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
            {pending ? 'Đang chuẩn bị...' : groupTitle ? 'Đổi nhóm khác' : 'Nối nhóm Telegram'}
          </button>
        )}
        {result && <p role="status" className={cn('mt-3 text-sm', !result.ok && 'text-red-700')}>{result.message}</p>}
        {result?.ok && result.url && (
          <a href={result.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-10 items-center text-sm font-semibold text-primary hover:underline">Mở Telegram để chọn nhóm →</a>
        )}
      </section>

      <List title="Tour trên web sắp hết lịch" note="Tour ghép đang đăng. Tour chạy hàng ngày, hàng tuần không tính." items={items.filter((i) => i.source === 'WEB')} />
      <List title="Chương trình trong bảng nhà cung cấp sắp hết lịch" note="Kể cả chương trình chưa đăng lên web, và bảng giá tour hằng ngày sắp hết hạn hoặc lâu chưa đổi." items={items.filter((i) => i.source === 'SHEET')} />

      <section className={CARD}>
        <h2 className="font-semibold">Bảng đang theo dõi ({sheets.filter((s) => s.enabled).length})</h2>
        {sheets.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Chưa có bảng nào. Mở hồ sơ nhà cung cấp, dán link ở mục &quot;Bảng tổng hợp lịch và giá&quot;.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border">
            {sheets.map((s) => (
              <li key={s.id} className="py-2.5 text-sm">
                <Link href={`/admin/nha-cung-cap/${s.supplierId}`} className="font-medium hover:text-primary hover:underline">{[s.supplierName, s.label].filter(Boolean).join(' · ')}</Link>
                <p className={cn('text-xs', s.error ? 'text-red-700' : 'text-muted-foreground')}>
                  {!s.enabled ? 'Đang tạm dừng' : s.error ? `Lần đọc gần nhất bị lỗi: ${s.error}` : s.checkedAt ? `Đọc lúc ${moment(s.checkedAt)}, ${s.programCount ?? 0} chương trình` : 'Chưa đọc lần nào'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
