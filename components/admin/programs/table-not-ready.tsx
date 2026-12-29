'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { MVButton } from '@/components/mv/mv-button'
import type { ProgramActionResult } from '@/lib/programs/action-result'

/** Shown once, right after its SQL: the table is empty and the website still uses the old list. */
export function LoadPrograms({ heading, count, canPublish, action }: { heading: string; count: number; canPublish: boolean; action: () => Promise<ProgramActionResult> }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, startTransition] = useTransition()
  const load = () =>
    startTransition(async () => {
      const result = await action()
      if (result.ok) router.refresh()
      else setError(result.message)
    })
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="font-display text-2xl font-bold text-foreground">{heading}</h1>
      <div className="space-y-4 rounded-xl border border-border bg-card p-5">
        <p className="text-sm text-foreground">
          Bảng chương trình đang trống. Khách vẫn xem {count} chương trình có sẵn bình thường. Bấm nút để đưa {count} chương trình đó vào đây, sau đó sửa và đăng từng chương trình.
        </p>
        {canPublish ? (
          <MVButton type="button" loading={busy} onClick={load}>Nạp {count} chương trình</MVButton>
        ) : (
          <p className="text-sm text-muted-foreground">Nhờ người có quyền đăng bấm nút nạp giúp.</p>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </div>
  )
}

/** Shown while the website runs on the old list because the SQL has not been run on this database. */
export function ProgramsTableMissing({ heading, sql }: { heading: string; sql: string }) {
  return (
    <div className="max-w-2xl space-y-3">
      <h1 className="font-display text-2xl font-bold text-foreground">{heading}</h1>
      <p role="alert" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Máy chủ chưa chạy {sql} (bảng chương trình mẫu), nên chưa sửa được ở đây. Khách vẫn xem trang chương trình mẫu bình thường. Chạy xong SQL thì tải lại trang này.
      </p>
    </div>
  )
}
