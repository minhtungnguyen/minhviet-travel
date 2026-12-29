'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { SampleProgramCard } from '@/components/custom-tour/sample-program-card'
import {
  DAY_BUCKETS,
  inTab,
  PROGRAM_TABS,
  programFit,
  SAMPLE_PROGRAM_REGIONS,
  tabGroups,
  type ProgramCard,
  type ProgramTab,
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

/** Tabs (ai đi: gia đình, doanh nghiệp, cả hai) and filter chips (điểm đến, số ngày) over the programme grid. Only options that have programmes are shown. */
export function SampleProgramsBrowser({ programs, listing }: { programs: ProgramCard[]; listing: SampleProgramsContent['listing'] }) {
  const [tab, setTab] = useState<ProgramTab>('all')
  const [region, setRegion] = useState(ALL)
  const [days, setDays] = useState(ALL)

  const inThisTab = programs.filter((p) => inTab(tab, programFit(p.audiences)))
  const regionOptions = SAMPLE_PROGRAM_REGIONS.map((r) => ({ key: r, label: r, count: inThisTab.filter((p) => p.region === r).length })).filter((o) => o.count > 0)
  const dayOptions = DAY_BUCKETS.map((b) => ({ key: b.key, label: b.label, count: inThisTab.filter((p) => b.test(p.days)).length })).filter((o) => o.count > 0)

  const bucket = DAY_BUCKETS.find((b) => b.key === days)
  const matching = programs.filter((p) => (region === ALL || p.region === region) && (!bucket || bucket.test(p.days)))
  const groups = tabGroups(tab, matching, listing.tabs)

  return (
    <div>
      <div role="group" aria-label={listing.tabs.all} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {PROGRAM_TABS.map((key) => {
          const count = programs.filter((p) => inTab(key, programFit(p.audiences))).length
          if (count === 0) return null
          const active = tab === key
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setTab(key)
                setRegion(ALL)
                setDays(ALL)
              }}
              className={cn(
                'min-h-11 shrink-0 rounded-2xl px-5 font-display text-sm font-bold transition-colors sm:text-base',
                active ? 'bg-mv-deep-navy text-white shadow-soft' : 'bg-white text-mv-deep-navy ring-1 ring-mv-border-soft hover:bg-mv-ice-blue',
              )}
            >
              {listing.tabs[key]} <span className={cn('ml-1 text-xs font-semibold', active ? 'text-white/80' : 'text-mv-slate')}>{count}</span>
            </button>
          )
        })}
      </div>
      <div className="space-y-3 rounded-3xl bg-white/70 p-4 shadow-sm ring-1 ring-black/5 backdrop-blur sm:p-5">
        <ChipRow label={listing.regionLabel} allLabel={listing.allLabel} options={regionOptions} value={region} onChange={setRegion} />
        <ChipRow label={listing.daysLabel} allLabel={listing.allLabel} options={dayOptions} value={days} onChange={setDays} />
      </div>

      {groups.length === 0 ? (
        <p className="mt-10 rounded-3xl bg-mv-cream px-6 py-10 text-center text-mv-deep-navy">{listing.emptyText}</p>
      ) : (
        groups.map((group) => (
          <section key={group.title} className="mt-8">
            {group.title && <h2 className="mb-5 font-display text-xl font-bold text-mv-deep-navy sm:text-2xl">{group.title}</h2>}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((p) => (
                <SampleProgramCard key={p.slug} program={p} listing={listing} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  )
}
