'use client'

import { useEffect, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { CheckCircle2, X } from 'lucide-react'

type Notice = { text: string; href?: string; linkLabel?: string }

let current: Notice | null = null
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Shows one line at the bottom of the Admin. It lives in the shell, so it stays when the row that called it is gone. */
export function showAdminNotice(notice: Notice | null) {
  current = notice
  listeners.forEach((listener) => listener())
}

export function AdminNotice() {
  const notice = useSyncExternalStore(subscribe, () => current, () => null)
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => showAdminNotice(null), 10_000)
    return () => clearTimeout(timer)
  }, [notice])
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center">
      {notice && (
        <div className="pointer-events-auto flex max-w-lg items-center gap-3 rounded-xl bg-[#173f8a] py-2.5 pl-4 pr-2 text-sm text-white shadow-xl">
          <CheckCircle2 className="size-5 shrink-0 text-emerald-300" aria-hidden />
          <span>{notice.text}</span>
          {notice.href && (
            <Link href={notice.href} onClick={() => showAdminNotice(null)} className="whitespace-nowrap font-semibold underline underline-offset-2">
              {notice.linkLabel}
            </Link>
          )}
          <button type="button" onClick={() => showAdminNotice(null)} aria-label="Đóng thông báo" className="rounded-md p-1.5 hover:bg-white/15">
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}
