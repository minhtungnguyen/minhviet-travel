import Image from 'next/image'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { SCHEDULED_COMBO_CMS_KEY } from '@/lib/scheduled-combos/cms-content'
import { bookableDepartures, comboHref, comboPriceFrom, dayLabel, nightsOf, vnd } from '@/lib/scheduled-combos/derive'
import type { Combo } from '@/lib/scheduled-combos/schema'
import { Breadcrumbs, ctaPrimary, ctaSecondary } from '@/components/showroom/showroom-ui'
import { ScheduledComboCards, type ComboCard } from '@/components/scheduled-combos/scheduled-combo-cards'

/** Top of /combo while at least one combo with dates is published. */
export async function ScheduledComboHero({ label }: { label: string }) {
  const { hero } = await getCmsPageContent(SCHEDULED_COMBO_CMS_KEY)
  return (
    <section className="bg-[#e3f3fe]">
      <div className="container-mv grid items-center gap-10 pb-14 pt-36 lg:grid-cols-2 lg:pt-52">
        <div>
          <Breadcrumbs items={[{ label: 'Trang chủ', href: '/' }, { label }]} />
          <h1 className="text-balance font-display text-4xl font-extrabold leading-[1.1] text-mv-deep-navy sm:text-5xl">{hero.title}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-mv-slate">{hero.description}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#lich" className={ctaPrimary}>{hero.primary}</a>
            <a href="#theo-yeu-cau" className={ctaSecondary}>{hero.secondary}</a>
          </div>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem] ring-8 ring-white">
          <Image src={hero.image.src} alt={hero.image.alt} fill priority sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
        </div>
      </div>
    </section>
  )
}

/** The most common trip length; each date states its own on the combo page. */
const durationOf = (combo: Combo, today: string) => {
  const count = new Map<number, number>()
  for (const d of bookableDepartures(combo, today)) count.set(nightsOf(d), (count.get(nightsOf(d)) ?? 0) + 1)
  const [top] = [...count].sort((a, b) => b[1] - a[1])
  return top && `${top[0] + 1} ngày ${top[0]} đêm`
}

export async function ScheduledComboListing({ combos }: { combos: Combo[] }) {
  const { listing, components } = await getCmsPageContent(SCHEDULED_COMBO_CMS_KEY)
  const today = todayInVietnam()
  const cards: ComboCard[] = combos.map((combo) => {
    const from = comboPriceFrom(combo, today)
    const next = bookableDepartures(combo, today).find((d) => d.availability !== 'FULL')
    return {
      id: combo.id,
      href: comboHref(combo.slug),
      name: combo.name,
      summary: combo.summary,
      image: combo.gallery[0],
      from: combo.departureCity,
      components: combo.components,
      price: from && vnd(from.amount),
      priceClass: from?.classLabel,
      facts: [
        [listing.nextDate, next && dayLabel(next.departureDate)],
        [listing.duration, durationOf(combo, today)],
        [listing.stay, combo.components.includes('HOTEL') ? combo.priceClasses.map((c) => c.label).join(', ') : undefined],
      ].filter((f): f is [string, string] => Boolean(f[1])),
    }
  })
  return (
    <>
      <section id="lich" className="scroll-mt-28 bg-mv-ice-blue py-14">
        <div className="container-mv">
          <ScheduledComboCards cards={cards} text={listing} componentLabels={components} />
        </div>
      </section>
      <div id="theo-yeu-cau" className="scroll-mt-28 bg-white pt-14">
        <div className="container-mv">
          <h2 className="font-display text-3xl font-extrabold text-mv-deep-navy">{listing.onRequest}</h2>
          <p className="mt-2 text-mv-slate">{listing.onRequestText}</p>
        </div>
      </div>
    </>
  )
}
