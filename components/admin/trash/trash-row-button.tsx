'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2 } from 'lucide-react'
import { showAdminNotice } from '@/components/admin/admin-notice'
import { ConfirmDialog, DIALOG_BUTTON } from '@/components/admin/trash/confirm-dialog'
import { trashHref, type TrashKind } from '@/lib/trash/kinds'
import { cn } from '@/lib/utils'

/**
 * Delete button of an Admin list row: asks once, then moves the item to the
 * shared trash. `action` is the module's own delete action, which checks the
 * right and refreshes the website. Show it only to people who may delete.
 */
export function TrashRowButton({
  kind,
  id,
  name,
  noun,
  live,
  action,
  className,
}: {
  kind: TrashKind
  id: string
  name: string
  /** "bài viết", "tour"... */
  noun: string
  /** Customers see it now. */
  live: boolean
  action: (id: string) => Promise<{ ok: boolean; message?: string }>
  className?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  const close = () => {
    setOpen(false)
    setError('')
  }
  const remove = () =>
    start(async () => {
      setError('')
      const result = await action(id).catch(() => ({ ok: false, message: 'Mất kết nối. Tải lại trang để xem mục đã được xóa chưa.' }))
      if (!result.ok) return setError(result.message ?? 'Chưa xóa được.')
      setOpen(false)
      showAdminNotice({ text: 'Đã chuyển vào Thùng rác.', href: trashHref(kind), linkLabel: 'Mở Thùng rác' })
      router.refresh()
    })

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Xóa ${name}`}
        title="Xóa, chuyển vào Thùng rác"
        className={cn('relative z-10 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-red-50 hover:text-red-700', className)}
      >
        <Trash2 className="size-4" />
      </button>
      {open && (
        <ConfirmDialog
          title={`Xóa ${noun} này?`}
          busy={pending}
          onClose={close}
          footer={
            <>
              <button type="button" onClick={close} disabled={pending} className={cn(DIALOG_BUTTON, 'border border-border hover:bg-secondary')}>
                Giữ lại
              </button>
              <button type="button" onClick={remove} disabled={pending} className={cn(DIALOG_BUTTON, 'bg-red-700 text-white')}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />} Chuyển vào Thùng rác
              </button>
            </>
          }
        >
          <p className="line-clamp-3 font-semibold">{name}</p>
          {live && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Khách đang thấy {noun} này trên web. Xóa là mất khỏi web ngay.</p>}
          <p className="text-muted-foreground">Mục sẽ nằm trong Thùng rác và khôi phục được.</p>
          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-destructive">
              {error}
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  )
}
