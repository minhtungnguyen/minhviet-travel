'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { movePartnerAction, setPartnerFlagAction, type PartnerActionResult } from '@/app/admin/doi-tac/actions'
import { cn } from '@/lib/utils'

function Toggle({ on, label, disabled, onClick }: { on: boolean; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={onClick} className="flex items-center gap-1.5 text-xs text-muted-foreground disabled:opacity-50">
      <span className={cn('relative inline-flex h-5 w-9 items-center rounded-full transition-colors', on ? 'bg-emerald-500' : 'bg-border')}>
        <span className={cn('inline-block size-4 rounded-full bg-white shadow transition-transform', on ? 'translate-x-4' : 'translate-x-0.5')} />
      </span>
      {label}
    </button>
  )
}

export function PartnerRowControls({ id, isActive, showOnHome, first, last }: { id: string; isActive: boolean; showOnHome: boolean; first: boolean; last: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const run = (fn: () => Promise<PartnerActionResult>) =>
    start(async () => {
      const result = await fn()
      if (!result.ok) window.alert(result.message)
      router.refresh()
    })
  return (
    <div className="flex items-center gap-4">
      <Toggle on={showOnHome} label="Trang chủ" disabled={pending} onClick={() => run(() => setPartnerFlagAction(id, 'show_on_home', !showOnHome))} />
      <Toggle on={isActive} label="Hiện" disabled={pending} onClick={() => run(() => setPartnerFlagAction(id, 'is_active', !isActive))} />
      <div className="flex">
        <button type="button" aria-label="Đưa lên" disabled={pending || first} onClick={() => run(() => movePartnerAction(id, 'up'))} className="rounded-md p-1 text-muted-foreground hover:bg-secondary disabled:opacity-30">
          <ArrowUp className="size-4" />
        </button>
        <button type="button" aria-label="Đưa xuống" disabled={pending || last} onClick={() => run(() => movePartnerAction(id, 'down'))} className="rounded-md p-1 text-muted-foreground hover:bg-secondary disabled:opacity-30">
          <ArrowDown className="size-4" />
        </button>
      </div>
    </div>
  )
}
