'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { setBannerActiveAction } from '@/app/admin/banner/actions'
import { cn } from '@/lib/utils'

/** On/off switch in the banner list: takes effect on the site right away. */
export function BannerRowActions({ id, isActive }: { id: string; isActive: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isActive}
      aria-label={isActive ? 'Tắt banner' : 'Bật banner'}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await setBannerActiveAction(id, !isActive)
          if (!result.ok) window.alert(result.message)
          router.refresh()
        })
      }
      className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors', isActive ? 'bg-emerald-500' : 'bg-border')}
    >
      {pending ? (
        <Loader2 className="mx-auto size-4 animate-spin text-white" />
      ) : (
        <span className={cn('inline-block size-5 rounded-full bg-white shadow transition-transform', isActive ? 'translate-x-5' : 'translate-x-0.5')} />
      )}
    </button>
  )
}
