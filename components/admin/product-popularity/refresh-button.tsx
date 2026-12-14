'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { refreshProductTagsAction } from '@/app/admin/san-pham-quan-tam/actions'
import { cn } from '@/lib/utils'

export function RefreshTagsButton() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await refreshProductTagsAction()
            setMessage({ ok: r.ok, text: r.message })
            if (r.ok) router.refresh()
          })
        }
        className="inline-flex items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        <RefreshCw className={cn('size-4', pending && 'animate-spin')} /> Tính lại ngay
      </button>
      {message && <span className={cn('text-sm', message.ok ? 'text-emerald-700' : 'text-red-700')}>{message.text}</span>}
    </span>
  )
}
