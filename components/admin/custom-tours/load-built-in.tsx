'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { loadBuiltInProgramsAction } from '@/app/admin/tour-doan/actions'
import { MVButton } from '@/components/mv/mv-button'

/** Shown once, right after SQL 0078: the table is empty and the website still uses the built-in list. */
export function LoadBuiltIn({ count, canPublish }: { count: number; canPublish: boolean }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, startTransition] = useTransition()
  const load = () =>
    startTransition(async () => {
      const result = await loadBuiltInProgramsAction()
      if (result.ok) router.refresh()
      else setError(result.message)
    })
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="font-display text-2xl font-bold text-foreground">Tour đoàn thiết kế riêng</h1>
      <div className="space-y-4 rounded-xl border border-border bg-card p-5">
        <p className="text-sm text-foreground">
          Bảng chương trình đang trống. Khách vẫn xem {count} chương trình có sẵn bình thường. Bấm nút để đưa {count} chương trình đó vào đây, sau đó sửa và đăng từng chương trình.
        </p>
        {canPublish ? (
          <MVButton type="button" loading={busy} onClick={load}>Nạp {count} chương trình có sẵn</MVButton>
        ) : (
          <p className="text-sm text-muted-foreground">Nhờ người có quyền đăng bấm nút nạp giúp.</p>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </div>
  )
}
