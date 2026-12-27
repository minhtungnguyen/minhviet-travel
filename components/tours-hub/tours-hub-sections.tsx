import Link from 'next/link'
import { ArrowRight, CalendarCheck2, CalendarDays, Check, ChevronRight, Globe2, MapPinned, Users } from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { SectionHeading } from '@/components/homepage/section-heading'
import { TourCard } from '@/components/group-tours/tour-card'
import { MVButton } from '@/components/mv/mv-button'
import type { TourCardModel } from '@/lib/group-tours/derive'
import type { ToursHubContent } from '@/lib/tours-hub/tours-hub-content'
import { cn } from '@/lib/utils'

/**
 * Sections of /tours (cổng chọn loại tour). Text and photos come from CMS
 * key `tours`; tour counts, next dates and the cards come from the tour
 * ghép data, never typed by hand.
 */

export interface MarketStats {
  count: number
  /** Ngày khởi hành gần nhất đã định dạng, vd "05/01/2027". */
  next?: string
  cards: TourCardModel[]
}

export function ToursHubHero({ hero }: { hero: ToursHubContent['hero'] }) {
  return (
    <section className="relative isolate overflow-hidden bg-mv-royal-deep">
      <Image src={hero.image.src} alt={hero.image.alt} fill priority sizes="100vw" className="-z-10 object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-mv-royal-deep/90 via-mv-royal-deep/60 to-mv-royal-deep/10" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-mv-royal-deep/70 via-transparent to-transparent" />
      <div className="container-mv py-16 sm:py-20 lg:py-28">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-white/80">
          <Link href="/" className="hover:text-white">
            Trang chủ
          </Link>
          <ChevronRight className="size-4" />
          <span className="font-semibold text-white">Tour</span>
        </nav>
        <p className="mt-6 inline-flex rounded-full bg-mv-gold/95 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-mv-royal-deep">
          {hero.eyebrow}
        </p>
        <h1 className="mt-5 max-w-3xl text-balance font-display text-4xl font-bold leading-tight text-white sm:text-5xl lg:text-6xl">
          {hero.title}
        </h1>
        <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-white/90 sm:text-lg">{hero.description}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <MVButton href={hero.primaryCta.href} size="lg" className="rounded-xl bg-mv-offer-red text-white hover:bg-[#b42318]">
            {hero.primaryCta.label} <ArrowRight className="size-5" />
          </MVButton>
          <MVButton
            href={hero.secondaryCta.href}
            size="lg"
            className="rounded-xl border-2 border-white bg-white/10 text-white backdrop-blur hover:bg-white hover:text-mv-royal-deep"
          >
            {hero.secondaryCta.label}
          </MVButton>
        </div>
      </div>
    </section>
  )
}

const THEMES = {
  international: {
    icon: Globe2,
    ring: 'ring-sky-200',
    badge: 'bg-mv-journey-blue text-white',
    accent: 'text-mv-journey-blue',
    button: 'bg-mv-journey-blue hover:bg-mv-royal text-white',
    tint: 'from-sky-50',
  },
  domestic: {
    icon: MapPinned,
    ring: 'ring-emerald-200',
    badge: 'bg-emerald-600 text-white',
    accent: 'text-emerald-700',
    button: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    tint: 'from-emerald-50',
  },
  custom: {
    icon: Users,
    ring: 'ring-orange-200',
    badge: 'bg-mv-gold text-mv-royal-deep',
    accent: 'text-orange-700',
    button: 'bg-mv-offer-red hover:bg-[#b42318] text-white',
    tint: 'from-orange-50',
  },
} as const

function GroupCard({
  kind,
  card,
  stats,
  labels,
  secondary,
}: {
  kind: keyof typeof THEMES
  card: ToursHubContent['groups']['international']
  stats?: MarketStats
  labels: Pick<ToursHubContent['groups'], 'tourCountLabel' | 'nextDepartureLabel'>
  secondary?: { label: string; href: string }
}) {
  const t = THEMES[kind]
  const Icon = t.icon
  return (
    <article className={cn('group flex flex-col overflow-hidden rounded-3xl bg-gradient-to-b to-white shadow-lg ring-1', t.tint, t.ring)}>
      <Link href={card.cta.href} className="relative block aspect-[16/10] overflow-hidden">
        <Image
          src={card.image.src}
          alt={card.image.alt}
          fill
          sizes="(min-width: 1024px) 33vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span className={cn('absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold shadow', t.badge)}>
          {kind === 'custom' ? <Users className="size-3.5" /> : <CalendarCheck2 className="size-3.5" />} {card.badge}
        </span>
      </Link>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-mv-royal-deep">
          <Icon className={cn('size-6', t.accent)} /> {card.title}
        </h3>
        <p className="mt-3 text-pretty leading-relaxed text-mv-slate">{card.description}</p>
        <ul className="mt-4 space-y-2">
          {card.points.map((p) => (
            <li key={p} className="flex items-start gap-2 text-sm text-mv-deep-navy">
              <Check className={cn('mt-0.5 size-4 shrink-0', t.accent)} /> {p}
            </li>
          ))}
        </ul>
        {stats && stats.count > 0 && (
          <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-mv-deep-navy ring-1 ring-mv-border-soft">
            <span>
              <span className={cn('text-lg', t.accent)}>{stats.count}</span> {labels.tourCountLabel}
            </span>
            {stats.next && (
              <span className="inline-flex items-center gap-1.5 text-mv-slate">
                <CalendarDays className="size-4 text-mv-gold-deep" /> {labels.nextDepartureLabel}: {stats.next}
              </span>
            )}
          </p>
        )}
        <div className="mt-auto flex flex-col gap-2 pt-6 sm:flex-row">
          <Link
            href={card.cta.href}
            className={cn('inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-md', t.button)}
          >
            {card.cta.label} <ArrowRight className="size-4" />
          </Link>
          {secondary && (
            <Link
              href={secondary.href}
              className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-mv-royal px-5 py-3 text-sm font-bold text-mv-royal hover:bg-mv-royal hover:text-white"
            >
              {secondary.label}
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}

export function ToursHubGroups({
  content,
  international,
  domestic,
}: {
  content: ToursHubContent['groups']
  international: MarketStats
  domestic: MarketStats
}) {
  return (
    <section id="loai-tour" className="section-py-lg scroll-mt-20 bg-white">
      <div className="container-mv">
        <SectionHeading eyebrow={content.eyebrow} title={content.title} description={content.description} align="center" />
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          <GroupCard kind="international" card={content.international} stats={international} labels={content} />
          <GroupCard kind="domestic" card={content.domestic} stats={domestic} labels={content} />
          <GroupCard kind="custom" card={content.custom} labels={content} secondary={content.custom.secondaryCta} />
        </div>
      </div>
    </section>
  )
}

export function ToursHubTopics({ content }: { content: ToursHubContent['topics'] }) {
  return (
    <section id="chu-de-tour-doan" className="section-py-lg scroll-mt-20 bg-gradient-to-b from-orange-50/70 to-mv-cream/40">
      <div className="container-mv">
        <SectionHeading eyebrow={content.eyebrow} title={content.title} description={content.description} />
        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
          {content.items.map((item) => {
            const inner = (
              <>
                <div className="relative aspect-[4/3] overflow-hidden">
                  <Image
                    src={item.image.src}
                    alt={item.image.alt}
                    fill
                    sizes="(min-width: 1024px) 33vw, 50vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-mv-royal-deep/85 via-mv-royal-deep/20 to-transparent" />
                  <h3 className="absolute inset-x-3 bottom-3 font-display text-base font-bold leading-snug text-white sm:inset-x-4 sm:bottom-4 sm:text-xl">
                    {item.title}
                  </h3>
                  {!item.href && (
                    <span className="absolute right-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-orange-700 shadow sm:right-3 sm:top-3 sm:text-xs">
                      {content.comingSoonLabel}
                    </span>
                  )}
                </div>
                <p className="flex flex-1 items-start justify-between gap-2 p-3 text-xs leading-relaxed text-mv-slate sm:p-4 sm:text-sm">
                  {item.description}
                  {item.href && <ArrowRight className="mt-0.5 size-4 shrink-0 text-orange-600" />}
                </p>
              </>
            )
            const cls = 'group flex flex-col overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-orange-100'
            return item.href ? (
              <Link key={item.title} href={item.href} className={cn(cls, 'hover:ring-orange-300')}>
                {inner}
              </Link>
            ) : (
              <div key={item.title} className={cls}>
                {inner}
              </div>
            )
          })}
        </div>
        {content.chipGroups.length > 0 && (
          <div className="mt-8 flex flex-col gap-3 rounded-2xl bg-white/80 p-4 ring-1 ring-orange-100 sm:p-5">
            {content.chipGroups.map((group) => (
              <div key={group.label} className="flex flex-wrap items-center gap-2">
                <span className="mr-1 w-full text-xs font-bold uppercase tracking-[0.14em] text-orange-700 sm:w-36">{group.label}</span>
                {group.links.map((l) => (
                  <Link
                    key={l.label}
                    href={l.href}
                    className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-3.5 py-1.5 text-sm font-semibold text-mv-deep-navy ring-1 ring-orange-200 hover:bg-orange-100"
                  >
                    {l.label} <ChevronRight className="size-3.5 text-orange-600" />
                  </Link>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function UpcomingRow({
  heading,
  href,
  viewAllLabel,
  cards,
  emptyText,
  icon: Icon,
}: {
  heading: string
  href: string
  viewAllLabel: string
  cards: TourCardModel[]
  emptyText: string
  icon: typeof Globe2
}) {
  return (
    <div className="mt-10 first:mt-8">
      <div className="flex items-center justify-between gap-4">
        <h3 className="flex items-center gap-2 font-display text-xl font-bold text-mv-royal-deep sm:text-2xl">
          <Icon className="size-6 text-mv-journey-blue" /> {heading}
        </h3>
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-mv-journey-blue hover:underline">
          {viewAllLabel} <ArrowRight className="size-4" />
        </Link>
      </div>
      {cards.length > 0 ? (
        <div className="-mx-4 mt-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
          {cards.map((tour) => (
            <TourCard key={tour.id} tour={tour} className="w-[82vw] max-w-sm shrink-0 snap-start sm:w-auto sm:max-w-none" />
          ))}
        </div>
      ) : (
        <p className="mt-4 rounded-2xl border border-dashed border-mv-border-soft bg-white px-5 py-6 text-sm text-mv-slate">{emptyText}</p>
      )}
    </div>
  )
}

export function ToursHubUpcoming({
  content,
  international,
  domestic,
  paths,
}: {
  content: ToursHubContent['upcoming']
  international: MarketStats
  domestic: MarketStats
  paths: { international: string; domestic: string }
}) {
  return (
    <section id="lich-khoi-hanh" className="section-py-lg scroll-mt-20 bg-gradient-to-b from-mv-ice-blue/70 to-white">
      <div className="container-mv">
        <SectionHeading eyebrow={content.eyebrow} title={content.title} description={content.description} />
        <UpcomingRow
          heading={content.internationalHeading}
          href={paths.international}
          viewAllLabel={content.viewAllLabel}
          cards={international.cards}
          emptyText={content.emptyText}
          icon={Globe2}
        />
        <UpcomingRow
          heading={content.domesticHeading}
          href={paths.domestic}
          viewAllLabel={content.viewAllLabel}
          cards={domestic.cards}
          emptyText={content.emptyText}
          icon={MapPinned}
        />
      </div>
    </section>
  )
}

export function ToursHubCompare({ content }: { content: ToursHubContent['compare'] }) {
  const colTone = ['text-mv-journey-blue', 'text-emerald-700', 'text-orange-700']
  return (
    <section className="section-py-lg bg-white">
      <div className="container-mv">
        <SectionHeading eyebrow={content.eyebrow} title={content.title} align="center" />
        {/* Desktop/tablet: table */}
        <div className="mt-8 hidden overflow-hidden rounded-2xl ring-1 ring-mv-border-soft md:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-mv-cream/70">
              <tr>
                <th className="w-44 px-5 py-4" />
                {content.columns.map((c, i) => (
                  <th key={c} className={cn('px-5 py-4 font-display text-base font-bold', colTone[i])}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {content.rows.map((row) => (
                <tr key={row.label} className="border-t border-mv-border-soft">
                  <th className="px-5 py-4 font-semibold text-mv-deep-navy">{row.label}</th>
                  {row.values.map((v, i) => (
                    <td key={i} className="px-5 py-4 text-mv-slate">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Phone: one card per tour type */}
        <div className="mt-8 grid gap-4 md:hidden">
          {content.columns.map((c, i) => (
            <div key={c} className="rounded-2xl bg-mv-cream/50 p-5 ring-1 ring-mv-border-soft">
              <p className={cn('font-display text-lg font-bold', colTone[i])}>{c}</p>
              <dl className="mt-3 space-y-2 text-sm">
                {content.rows.map((row) => (
                  <div key={row.label} className="flex gap-3">
                    <dt className="w-28 shrink-0 font-semibold text-mv-deep-navy">{row.label}</dt>
                    <dd className="text-mv-slate">{row.values[i]}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
