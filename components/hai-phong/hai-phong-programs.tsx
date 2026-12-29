'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { SampleProgramCard } from '@/components/custom-tour/sample-program-card'
import type { ProgramCard, SampleProgramsContent } from '@/lib/custom-tour/sample-programs-content'
import { cn } from '@/lib/utils'

const ALL = 0

/** Sample tours of /kham-pha-hai-phong: length buttons, the first cards, then "xem thêm" in place. */
export function HaiPhongPrograms({
  programs,
  listing,
  allLabel,
  initialCount,
  moreLabel,
  library,
}: {
  programs: ProgramCard[]
  listing: Pick<SampleProgramsContent['listing'], 'cardCta' | 'priceNote' | 'priceFromLabel' | 'priceUnit'>
  allLabel: string
  initialCount: number
  moreLabel: string
  library: { label: string; href: string }
}) {
  const [days, setDays] = useState(ALL)
  const [open, setOpen] = useState(false)

  const lengths = [...new Map(programs.map((p) => [p.days, p.duration])).entries()]
  const matching = days === ALL ? programs : programs.filter((p) => p.days === days)
  const shown = open ? matching : matching.slice(0, initialCount)
  const rest = matching.length - shown.length

  return (
    <>
      {lengths.length > 1 && (
        <div role="group" aria-label="Lọc tour theo số ngày" className="-mx-4 mt-8 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
          {[[ALL, allLabel] as const, ...lengths].map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={days === key}
              onClick={() => {
                setDays(key)
                setOpen(false)
              }}
              className={cn(
                'min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors',
                days === key
                  ? 'border-mv-journey-blue bg-mv-journey-blue text-white'
                  : 'border-mv-border-soft bg-white text-mv-deep-navy hover:border-mv-journey-blue hover:text-mv-journey-blue',
              )}
            >
              {label} <span className="ml-1 text-xs opacity-80">{key === ALL ? programs.length : programs.filter((p) => p.days === key).length}</span>
            </button>
          ))}
        </div>
      )}
      <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => (
          <li key={p.slug}>
            <SampleProgramCard program={p} listing={listing} showRegion={false} />
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
        {rest > 0 && (
          <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center rounded-full bg-mv-journey-blue px-6 text-sm font-semibold text-white hover:bg-mv-deep-navy">
            {moreLabel.replace('{n}', String(rest))}
          </button>
        )}
        <Link href={library.href} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-mv-journey-blue hover:underline">
          {library.label}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </>
  )
}
