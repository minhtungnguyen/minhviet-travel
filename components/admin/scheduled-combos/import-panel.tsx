'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FileSpreadsheet } from 'lucide-react'
import { CARD, moment, PRIMARY } from '@/components/admin/scheduled-combos/labels'
import type { ComboImport } from '@/lib/scheduled-combos/schema'

const STATUS = { PENDING: 'Chờ duyệt', APPLIED: 'Đã duyệt', DISCARDED: 'Đã bỏ' }

/** Upload the supplier's file. The file is only compared; a person approves on the next screen. */
export function ImportPanel({ comboId, imports, canUpload, seatsCheckedAt }: { comboId: string; imports: Omit<ComboImport, 'changes'>[]; canUpload: boolean; seatsCheckedAt?: string }) {
  const router = useRouter()
  const [file, setFile] = useState<File>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const upload = async () => {
    if (!file) return
    setBusy(true)
    setError(undefined)
    try {
      const data = new FormData()
      data.set('comboId', comboId)
      data.set('file', file)
      const res = await fetch('/api/v1/combos/imports', { method: 'POST', body: data })
      const body = await res.json().catch(() => null)
      if (!res.ok) throw new Error(body?.error?.message ?? (res.status === 413 ? 'File quá lớn.' : 'Không đọc được file.'))
      router.push(`/admin/combo/${comboId}/nhap/${body.data.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không gửi được file.')
      setBusy(false)
    }
  }

  return (
    <section className={CARD}>
      <div>
        <h2 className="font-display text-lg font-bold">Tải file lên bằng tay và lịch sử cập nhật</h2>
        <p className="text-sm text-muted-foreground">
          Tải file Excel về từ Google Sheet của nhà cung cấp rồi chọn ở đây. Hệ thống chỉ so sánh, web không đổi cho tới khi có người duyệt.
          {' '}Số chỗ được kiểm tra lần cuối: {seatsCheckedAt ? moment(seatsCheckedAt) : 'chưa lần nào'}.
        </p>
      </div>
      {canUpload && (
        <div className="flex flex-wrap items-center gap-3">
          <input type="file" accept=".xlsx" aria-label="File Excel của nhà cung cấp" className="max-w-full text-sm" onChange={(e) => setFile(e.target.files?.[0])} />
          <button type="button" className={PRIMARY} disabled={!file || busy} onClick={upload}><FileSpreadsheet className="size-4" /> {busy ? 'Đang đọc file…' : 'So sánh với web'}</button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {imports.length > 0 && (
        <ul className="divide-y divide-border text-sm">
          {imports.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <Link href={`/admin/combo/${comboId}/nhap/${i.id}`} className="font-medium text-primary hover:underline">{i.sourceName}</Link>
              <span className="text-muted-foreground">{moment(i.createdAt)} · {STATUS[i.status]}{i.status === 'APPLIED' ? ` ${i.appliedCount ?? 0} thay đổi` : ''}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
