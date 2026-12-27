'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import type { ComboComponent } from '@/lib/scheduled-combos/schema'
import type { ScheduledComboContent } from '@/lib/scheduled-combos/cms-content'

export type ComboCard = {
  id: string
  href: string
  name: string
  summary: string
  image?: { src: string; alt: string }
  from?: string
  components: ComboComponent[]
  price?: string
  priceClass?: string
  facts: [string, string][]
}

const unique = <T,>(values: T[]) => [...new Set(values)]
const chip = (on: boolean) => `rounded-full border px-4 py-2.5 text-sm font-semibold transition ${on ? 'border-mv-royal bg-mv-royal text-white' : 'border-[#c5d9ec] bg-white text-mv-deep-navy hover:border-mv-journey-blue'}`

/** Cards with two filters. A filter with a single choice is not shown. */
export function ScheduledComboCards({ cards, text, componentLabels }: { cards: ComboCard[]; text: ScheduledComboContent['listing']; componentLabels: ScheduledComboContent['components'] }) {
  const [type, setType] = useState<string>()
  const [from, setFrom] = useState<string>()
  const typeOf = (c: ComboCard) => c.components.map((x) => componentLabels[x]).join(' + ')
  const types = unique(cards.map(typeOf))
  const cities = unique(cards.flatMap((c) => c.from ?? []))
  const shown = cards.filter((c) => (!type || typeOf(c) === type) && (!from || c.from === from))

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-3xl font-extrabold text-mv-deep-navy">{text.title}</h2>
        {types.length > 1 && (
          <div role="group" aria-label={text.title} className="flex flex-wrap gap-2">
            {[undefined, ...types].map((t) => <button key={t ?? 'all'} type="button" aria-pressed={type === t} className={chip(type === t)} onClick={() => setType(t)}>{t ?? text.all}</button>)}
          </div>
        )}
      </div>
      {cities.length > 1 && (
        <div role="group" aria-label={text.fromLabel} className="mt-5 flex flex-wrap items-center gap-2">
          <strong className="mr-1 text-[15px] text-mv-deep-navy">{text.fromLabel}</strong>
          {[undefined, ...cities].map((c) => <button key={c ?? 'all'} type="button" aria-pressed={from === c} className={chip(from === c)} onClick={() => setFrom(c)}>{c ?? text.all}</button>)}
        </div>
      )}

      {shown.length === 0 && <p className="mt-6 text-mv-slate">{text.empty}</p>}
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((c) => (
          <article key={c.id} className="flex flex-col overflow-hidden rounded-3xl border border-mv-border-soft bg-white">
            {c.image && (
              <div className="relative h-52">
                <Image src={c.image.src} alt={c.image.alt} fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" />
              </div>
            )}
            <div className="flex grow flex-col gap-3 p-5">
              <ul className="flex flex-wrap gap-1.5">
                {c.components.map((x) => <li key={x} className="rounded-full bg-mv-mist-blue px-3 py-1 text-[13px] font-semibold text-mv-royal-deep">{componentLabels[x]}</li>)}
              </ul>
              <h3 className="font-display text-xl font-bold leading-snug text-mv-deep-navy"><Link href={c.href} className="hover:text-mv-journey-blue">{c.name}</Link></h3>
              {c.summary && <p className="text-sm leading-normal text-mv-slate">{c.summary}</p>}
              <dl>
                {c.facts.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 border-b border-[#eaf0f7] py-2 text-sm">
                    <dt className="shrink-0 text-mv-slate">{k}</dt>
                    <dd className="text-right font-semibold text-mv-deep-navy">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-1">
                <p>
                  <span className="block text-[13px] text-mv-slate">{text.adultFrom}</span>
                  <span className="block font-display text-[26px] font-extrabold leading-tight text-mv-offer-red">{c.price ?? text.askPrice}</span>
                </p>
                <Link href={c.href} aria-label={`${text.choose}: ${c.name}`} className="rounded-2xl bg-mv-ticket-orange px-5 py-3 text-[15px] font-semibold text-white hover:bg-[#d4570a]">{text.choose}</Link>
              </div>
              {c.price && <p className="text-[13px] text-mv-slate">{[text.perPerson, c.priceClass].filter(Boolean).join(', ')}.</p>}
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
