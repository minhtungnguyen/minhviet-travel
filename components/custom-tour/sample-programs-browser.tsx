'use client'

import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { SampleProgramCard } from '@/components/custom-tour/sample-program-card'
import {
  DAY_BUCKETS,
  SAMPLE_PROGRAM_AUDIENCES,
  SAMPLE_PROGRAM_REGIONS,
  type SampleProgram,
  type SampleProgramsContent,
} from '@/lib/custom-tour/sample-programs-content'

const ALL = '__all'

function ChipRow({
  label,
  allLabel,
  options,
  value,
  onChange,
}: {
  label: string
  allLabel: string
  options: { key: string; label: string; count: number }[]
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <span className="w-28 shrink-0 text-xs font-bold tracking-wide text-mv-slate uppercase">{label}</span>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {[{ key: ALL, label: allLabel, count: -1 }, ...options].map((o) => {
          const active = value === o.key
          return (
            <button
              key={o.key}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(o.key)}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors',
                active ? 'bg-mv-journey-blue text-white shadow-sm' : 'bg-white text-mv-deep-navy ring-1 ring-mv-border-soft hover:bg-mv-ice-blue',
              )}
            >
              {o.label}
              {o.count >= 0 && <span className={cn('ml-1.5 text-xs', active ? 'text-white/80' : 'text-mv-slate')}>{o.count}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Filter chips (điểm đến, số ngày, đối tượng) over the sample-program grid. Only options that have programs are shown. */
export function SampleProgramsBrowser({ programs, listing }: { programs: SampleProgram[]; listing: SampleProgramsContent['listing'] }) {
  const [region, setRegion] = useState(ALL)
  const [days, setDays] = useState(ALL)
  const [audience, setAudience] = useState(ALL)

  const regionOptions = SAMPLE_PROGRAM_REGIONS.map((r) => ({ key: r, label: r, count: programs.filter((p) => p.region === r).length })).filter((o) => o.count > 0)
  const dayOptions = DAY_BUCKETS.map((b) => ({ key: b.key, label: b.label, count: programs.filter((p) => b.test(p.days)).length })).filter((o) => o.count > 0)
  const audienceOptions = SAMPLE_PROGRAM_AUDIENCES.map((a) => ({ key: a, label: a, count: programs.filter((p) => p.audiences.includes(a)).length })).filter(
    (o) => o.count > 0,
  )

  const shown = useMemo(() => {
    const bucket = DAY_BUCKETS.find((b) => b.key === days)
    return programs.filter(
      (p) =>
        (region === ALL || p.region === region) &&
        (!bucket || bucket.test(p.days)) &&
        (audience === ALL || p.audiences.includes(audience as SampleProgram['audiences'][number])),
    )
  }, [programs, region, days, audience])

  return (
    <div>
      <div className="space-y-3 rounded-3xl bg-white/70 p-4 shadow-sm ring-1 ring-black/5 backdrop-blur sm:p-5">
        <ChipRow label={listing.regionLabel} allLabel={listing.allLabel} options={regionOptions} value={region} onChange={setRegion} />
        <ChipRow label={listing.daysLabel} allLabel={listing.allLabel} options={dayOptions} value={days} onChange={setDays} />
        <ChipRow label={listing.audienceLabel} allLabel={listing.allLabel} options={audienceOptions} value={audience} onChange={setAudience} />
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 rounded-3xl bg-mv-cream px-6 py-10 text-center text-mv-deep-navy">{listing.emptyText}</p>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => (
            <SampleProgramCard key={p.slug} program={p} priceNote={listing.priceNote} ctaLabel={listing.cardCta} />
          ))}
        </div>
      )}
    </div>
  )
}
