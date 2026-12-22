'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { readComboSheetNowAction, saveComboSheetAction } from '@/app/admin/combo/actions'
import { CARD, INPUT, moment, PRIMARY, SECONDARY } from '@/components/admin/scheduled-combos/labels'
import type { PriceSync } from '@/lib/scheduled-combos/sheet-sync'
import type { SheetSettings } from '@/lib/scheduled-combos/sheet-sync-store'

const PRICE_CHOICES: { value: PriceSync; label: string; hint: string }[] = [
  { value: 'NEW_ONLY', label: 'Tự lên giá ngày mới', hint: 'Ngày chưa có giá thì tự lên. Giá đang bán mà đổi thì chờ duyệt.' },
  { value: 'NONE', label: 'Mọi giá đều chờ duyệt', hint: 'Chỉ số chỗ và giờ bay tự cập nhật.' },
  { value: 'ALL', label: 'Tự lên tất cả giá', hint: 'Kể cả giá đang bán. Giá đổi trên 30% hoặc bất thường vẫn chờ duyệt.' },
]

/** The supplier's Google Sheet: which one, what may go up by itself, and how the last reading went. */
export function SheetPanel({ comboId, settings, waitingId, canEdit, canRead }: { comboId: string; settings: SheetSettings; waitingId?: string; canEdit: boolean; canRead: boolean }) {
  const router = useRouter()
  const [link, setLink] = useState(settings.sheetId ? `https://docs.google.com/spreadsheets/d/${settings.sheetId}/edit` : '')
  const [sheetSync, setSheetSync] = useState(settings.sheetSync)
  const [priceSync, setPriceSync] = useState(settings.priceSync)
  const [message, setMessage] = useState<{ ok: boolean; text: string }>()
  const [pending, start] = useTransition()
  const r = settings.result

  const run = (work: () => ReturnType<typeof saveComboSheetAction>, done: string) =>
    start(async () => {
      const result = await work()
      setMessage(result.ok ? { ok: true, text: done } : { ok: false, text: result.message })
      router.refresh()
    })

  return (
    <section className={CARD}>
      <div>
        <h2 className="font-display text-lg font-bold">Tự đọc Google Sheet của nhà cung cấp</h2>
        <p className="text-sm text-muted-foreground">
          Mỗi 30 phút hệ thống đọc bảng một lần, chỉ đọc chứ không ghi. Số chỗ, giờ bay và ngày mới tự cập nhật. Ngày không còn trong bảng được ghi là hết chỗ.
        </p>
      </div>

      {settings.error && (
        <p role="alert" className="flex gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="size-5 shrink-0" />
          <span><b>Lần đọc gần nhất bị dừng:</b> {settings.error} Web giữ nguyên giá và lịch cũ. Nếu bảng thật sự đã đổi như vậy, tải file lên ở khung bên dưới và duyệt bằng tay.</span>
        </p>
      )}
      <p className="text-sm">
        Đọc thành công lần cuối: <b>{settings.checkedAt ? moment(settings.checkedAt) : 'chưa lần nào'}</b>
        {r && ` · ${r.rows} ngày trong bảng · đổi số chỗ ${r.seats + r.gone} · ngày mới ${r.newDates} · giá tự lên ${r.newPrices}`}
      </p>
      {waitingId && <Link href={`/admin/combo/${comboId}/nhap/${waitingId}`} className="inline-flex rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-900 hover:underline">Có thay đổi đang chờ duyệt, bấm để xem</Link>}

      <fieldset disabled={!canEdit || pending} className="space-y-4">
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Link Google Sheet (bật chia sẻ &quot;Bất kỳ ai có đường liên kết đều xem được&quot;)</span>
          <input type="url" className={INPUT} value={link} placeholder="https://docs.google.com/spreadsheets/d/…" onChange={(e) => setLink(e.target.value)} />
        </label>
        <div role="radiogroup" aria-label="Cách đưa giá lên web" className="grid gap-2 sm:grid-cols-3">
          {PRICE_CHOICES.map((c) => (
            <label key={c.value} className={`flex cursor-pointer gap-2 rounded-lg border p-3 text-sm ${priceSync === c.value ? 'border-primary bg-primary/5' : 'border-border'}`}>
              <input type="radio" name="priceSync" className="mt-1" checked={priceSync === c.value} onChange={() => setPriceSync(c.value)} />
              <span><b className="block">{c.label}</b><span className="text-muted-foreground">{c.hint}</span></span>
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={sheetSync} onChange={(e) => setSheetSync(e.target.checked)} /> Bật tự đọc cho combo này
        </label>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        {canEdit && <button type="button" className={PRIMARY} disabled={pending} onClick={() => run(() => saveComboSheetAction(comboId, { link, sheetSync, priceSync }), sheetSync ? 'Đã lưu và đọc bảng xong.' : 'Đã lưu.')}>{pending ? 'Đang xử lý…' : 'Lưu cài đặt đọc bảng'}</button>}
        {canRead && settings.sheetSync && <button type="button" className={SECONDARY} disabled={pending} onClick={() => run(() => readComboSheetNowAction(comboId), 'Đã đọc xong.')}><RefreshCw className="size-4" /> Đọc ngay</button>}
        {message && <p role={message.ok ? 'status' : 'alert'} className={`text-sm ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.text}</p>}
      </div>
    </section>
  )
}
