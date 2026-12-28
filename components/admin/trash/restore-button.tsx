'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, RotateCcw } from 'lucide-react'
import { restoreFromTrashAction, type RestoreActionResult } from '@/app/admin/thung-rac/actions'
import { showAdminNotice } from '@/components/admin/admin-notice'
import { ConfirmDialog, DIALOG_BUTTON } from '@/components/admin/trash/confirm-dialog'
import type { TrashKind } from '@/lib/trash/kinds'
import { cn } from '@/lib/utils'

/** Restores at once; a dialog only opens when it could not, or to ask for a new address or name. */
export function RestoreButton({ kind, id, name, noun }: { kind: TrashKind; id: string; name: string; noun: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [result, setResult] = useState<Extract<RestoreActionResult, { ok: false }> | null>(null)
  const [value, setValue] = useState('')
  const taken = result?.taken

  const restore = (newValue: string | null) =>
    start(async () => {
      showAdminNotice(null)
      const next = await restoreFromTrashAction(kind, id, newValue).catch((): RestoreActionResult => ({ ok: false, message: 'Mất kết nối. Tải lại trang rồi thử lại.' }))
      if (next.ok) {
        setResult(null)
        showAdminNotice({ text: next.message, href: next.editHref, linkLabel: 'Mở để xem lại' })
        return router.refresh()
      }
      if (next.taken) setValue(next.taken.suggestion)
      setResult(next)
    })
  const close = () => setResult(null)

  return (
    <>
      <button
        type="button"
        onClick={() => restore(null)}
        disabled={pending}
        aria-label={`Khôi phục ${name}`}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground hover:border-primary hover:text-primary disabled:opacity-50"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />} Khôi phục
      </button>
      {result && (
        <ConfirmDialog
          title={`Chưa khôi phục được ${noun}`}
          busy={pending}
          onClose={close}
          footer={
            <>
              <button type="button" onClick={close} disabled={pending} className={cn(DIALOG_BUTTON, 'border border-border hover:bg-secondary')}>
                Đóng
              </button>
              {taken && (
                <button type="button" onClick={() => restore(value)} disabled={pending || !value.trim()} className={cn(DIALOG_BUTTON, 'bg-primary text-primary-foreground')}>
                  {pending && <Loader2 className="size-4 animate-spin" />} Khôi phục
                </button>
              )}
            </>
          }
        >
          <p className="line-clamp-3 font-semibold">{name}</p>
          <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">
            {result.message}
          </p>
          {taken && (
            <label className="block">
              <span className="font-medium">{taken.label} mới</span>
              <input value={value} onChange={(e) => setValue(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm" />
            </label>
          )}
        </ConfirmDialog>
      )}
    </>
  )
}
