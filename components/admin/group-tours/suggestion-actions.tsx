'use client'

import { useState, useTransition } from 'react'
import { Check, SkipForward } from 'lucide-react'
import { compareGroupAction } from '@/app/admin/tour-ghep/actions'

const BTN = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50'

/** Đồng ý / Bỏ qua for one suggested pair on the "Gợi ý gom nhóm" page. */
export function SuggestionActions({ id, otherId }: { id: string; otherId: string }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const run = (op: 'join' | 'skip') =>
    startTransition(async () => {
      setError(null)
      const result = await compareGroupAction({ op, id, otherId })
      if (!result.ok) setError(result.message)
    })
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={`${BTN} bg-emerald-600 text-white hover:bg-emerald-700`} disabled={pending} onClick={() => run('join')}>
        <Check className="h-4 w-4" /> Đồng ý
      </button>
      <button type="button" className={`${BTN} ring-1 ring-border hover:bg-muted`} disabled={pending} onClick={() => run('skip')}>
        <SkipForward className="h-4 w-4" /> Bỏ qua
      </button>
      {error && <span className="text-sm text-rose-700">{error}</span>}
    </div>
  )
}
