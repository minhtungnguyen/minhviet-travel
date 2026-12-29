'use client'

import { useEffect, useRef } from 'react'

/** Native modal: focus stays inside, Escape closes it (unless `busy`). */
export function ConfirmDialog({ title, busy, onClose, children, footer }: { title: string; busy: boolean; onClose: () => void; children: React.ReactNode; footer: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onClose()
      }}
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
      className="m-auto w-[calc(100vw-2rem)] max-w-md whitespace-normal rounded-2xl bg-card p-0 text-left text-foreground shadow-xl backdrop:bg-black/50"
    >
      <div className="space-y-3 p-5 text-sm">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        {children}
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:justify-end">{footer}</div>
    </dialog>
  )
}

export const DIALOG_BUTTON = 'inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-semibold disabled:opacity-50'
