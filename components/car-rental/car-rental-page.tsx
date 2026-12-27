import type { Metadata } from 'next'
import { FaqSideRails } from '@/components/promo/faq-side-rails'
import Link from 'next/link'
import {
  ArrowRight,
  BatteryCharging,
  Briefcase,
  Building2,
  Bus,
  CalendarDays,
  Car,
  Check,
  ChevronRight,
  Gauge,
  Headset,
  Info,
  KeyRound,
  Luggage,
  MapPin,
  MessageCircle,
  PartyPopper,
  Phone,
  Plane,
  Route,
  ShieldCheck,
  Truck,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { SiteChrome } from '@/components/site/site-chrome'
import { Reveal } from '@/components/mv/reveal'
import { PromoSlot } from '@/components/promo/promo-slot'
import { CarTripProvider, PickButton, QUOTE_ANCHOR, ROUTES_ANCHOR } from '@/components/car-rental/car-trip-provider'
import { CarHeroSearch } from '@/components/car-rental/car-hero-search'
import { RouteBoard } from '@/components/car-rental/route-board'
import { CarQuoteForm } from '@/components/car-rental/car-quote-form'
import { ModeButton } from '@/components/car-rental/mode-button'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getSiteMenu } from '@/lib/site-menu/get-site-menu'
import { menuParentOf } from '@/lib/site-menu/menu-breadcrumb'
import type { CarMode, CarRentalContent } from '@/lib/car-rental/car-rental-content'
import { formatVnd, heroRouteStops, MODE_FALLBACK_LABEL, routePlaces } from '@/lib/car-rental/car-rental-utils'
import { isDialable, toTel } from '@/lib/site-info/site-info'
import { SITE_URL } from '@/constants/seo'
import { cn } from '@/lib/utils'
import { jsonLdText } from '@/lib/seo/json-ld-text'

/**
 * /car-rental (brief mục 23). Look: deep night-navy with Minh Việt's
 * amber-orange for buttons and route lines, a premium "on the road" mood;
 * the body sections stay bright. Every word, route, price and photo comes
 * from Admin → Nội dung trang → "Thuê xe".
 */

export const CAR_RENTAL_PATH = '/car-rental'
const PAGE_LABEL = 'Thuê xe'

const ICONS: Record<CarRentalContent['modes']['items'][number]['icon'], LucideIcon> = {
  users: Users,
  car: Car,
  bus: Bus,
  plane: Plane,
  key: KeyRound,
  briefcase: Briefcase,
  party: PartyPopper,
  building: Building2,
  route: Route,
  calendar: CalendarDays,
  shield: ShieldCheck,
  headset: Headset,
}

export async function carRentalMetadata(): Promise<Metadata> {
  const { seo } = await getCmsPageContent('car-rental')
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: CAR_RENTAL_PATH },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `${SITE_URL}${CAR_RENTAL_PATH}`,
      locale: 'vi_VN',
      type: 'website',
    },
  }
}

function Eyebrow({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <p className={cn('inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em]', dark ? 'text-amber-300' : 'text-amber-700')}>
      <span className="h-0.5 w-7 rounded-full bg-gradient-to-r from-amber-400 to-orange-500" />
      {children}
    </p>
  )
}

function Heading({ eyebrow, title, description, dark }: { eyebrow: string; title: string; description?: string; dark?: boolean }) {
  return (
    <Reveal className="mx-auto flex max-w-3xl flex-col items-center gap-3 text-center">
      <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
      <h2 className={cn('text-balance font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl', dark ? 'text-white' : 'text-mv-deep-navy')}>
        {title}
      </h2>
      {description && <p className={cn('max-w-2xl text-pretty text-base leading-relaxed', dark ? 'text-white/75' : 'text-mv-slate')}>{description}</p>}
    </Reveal>
  )
}

/** Smooth line (Catmull-Rom → cubic Bézier) that passes exactly through every point. */
function smoothPath(points: { x: number; y: number }[]): string {
  let d = `M${points[0].x} ${points[0].y}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }
    d += ` C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${p2.x} ${p2.y}`
  }
  return d
}

/** Animated route line along the bottom of the hero: one continuous trip from west to east, stops from the CMS route list. */
function RouteGraphic({ places }: { places: string[] }) {
  const stops = heroRouteStops(places)
  const n = Math.max(stops.length, 1)
  // Spread stops evenly, rising gently left → right like a journey towards the coast.
  const anchors = stops.map((_, i) => ({
    x: Math.round(150 + (n === 1 ? 0 : (i * 900) / (n - 1))),
    y: Math.round(112 - (n === 1 ? 0 : (i * 42) / (n - 1)) + (i % 2 === 1 ? 8 : 0)),
  }))
  const first = anchors[0] ?? { x: 150, y: 112 }
  const last = anchors[anchors.length - 1] ?? first
  const d = smoothPath([{ x: -40, y: first.y + 16 }, ...anchors, { x: 1240, y: last.y - 6 }])
  return (
    <svg viewBox="0 0 1200 160" aria-hidden className="h-full w-full" preserveAspectRatio="xMidYMax meet">
      <defs>
        <linearGradient id="car-route" x1="0" x2="1">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#f97316" />
        </linearGradient>
        <radialGradient id="car-glow">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={d} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="12" strokeLinecap="round" />
      <path d={d} fill="none" stroke="url(#car-route)" strokeWidth="2.5" strokeDasharray="10 12" strokeLinecap="round">
        <animate attributeName="stroke-dashoffset" from="220" to="0" dur="6s" repeatCount="indefinite" />
      </path>
      <circle r="14" fill="url(#car-glow)">
        <animateMotion dur="9s" repeatCount="indefinite" path={d} />
      </circle>
      <circle r="4.5" fill="#fff">
        <animateMotion dur="9s" repeatCount="indefinite" path={d} />
      </circle>
      {stops.map((place, i) => (
        <g key={place}>
          <circle cx={anchors[i].x} cy={anchors[i].y} r="6" fill="#071d3a" stroke="#fbbf24" strokeWidth="3" />
          <text
            x={anchors[i].x}
            y={anchors[i].y + 30}
            textAnchor="middle"
            fill="rgba(255,255,255,0.85)"
            stroke="#071d3a"
            strokeWidth="5"
            strokeLinejoin="round"
            paintOrder="stroke"
            fontSize="15"
            fontWeight="700"
            letterSpacing="0.5"
          >
            {place}
          </text>
        </g>
      ))}
    </svg>
  )
}

function VehicleArt({ seats }: { seats: number }) {
  const Icon = seats >= 16 ? Bus : seats >= 9 ? Truck : Car
  return (
    <div className="relative flex aspect-[16/9] items-end justify-between overflow-hidden bg-gradient-to-br from-mv-deep-navy via-[#0c2a55] to-mv-royal-deep p-5">
      <div aria-hidden className="absolute inset-x-0 bottom-6 h-px bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" />
      <div aria-hidden className="absolute -right-6 -top-10 size-40 rounded-full bg-amber-400/10 blur-2xl" />
      <p className="relative font-display leading-none text-white">
        <span className="text-6xl font-extrabold tracking-tight">{seats}</span>
        <span className="ml-1 text-lg font-bold text-amber-300">chỗ</span>
      </p>
      <Icon className="relative size-16 text-amber-300/90" strokeWidth={1.4} />
    </div>
  )
}

export async function CarRentalPage() {
  const [c, menu] = await Promise.all([getCmsPageContent('car-rental'), getSiteMenu()])
  const parent = menuParentOf(menu, CAR_RENTAL_PATH)
  const places = routePlaces(c.routeBoard.routes)
  const modeTitle = (mode: CarMode) => c.modes.items.find((m) => m.mode === mode)?.title ?? MODE_FALLBACK_LABEL[mode]
  const modeTabs = c.modes.items.map((m) => ({ mode: m.mode, title: m.title }))
  const vehicleTitles = c.vehicles.items.map((v) => v.title)
  const heroImage = c.hero.images[0]
  const phone = isDialable(c.contact.hotline) ? { display: c.contact.hotline, tel: toTel(c.contact.hotline) } : null
  const policies = c.policies.items.filter((p) => p.show)
  const visibleRoutes = c.routeBoard.routes.filter((r) => r.show)
  const defaultMode = modeTabs.some((m) => m.mode === 'bao') ? 'bao' : modeTabs[0]?.mode

  const faqJsonLd =
    c.faq.items.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: c.faq.items.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        }
      : null

  return (
    <SiteChrome contactOverride={{ hotline: c.contact.hotline, zaloHref: c.contact.zaloHref }}>
      {faqJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(faqJsonLd) }} />
      )}
      <CarTripProvider defaultMode={defaultMode}>
        {/* ───────── Hero ───────── */}
        <section className="relative overflow-hidden bg-mv-deep-navy text-white">
          {heroImage && (
            <Image src={heroImage.src} alt={heroImage.alt} fill priority sizes="100vw" className="object-cover opacity-35" />
          )}
          {heroImage?.credit && <PhotoCredit text={heroImage.credit} className="z-[1]" />}
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(37,169,224,0.25),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(245,158,11,0.18),transparent_50%)]" />
          <div
            aria-hidden
            className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,0.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.6)_1px,transparent_1px)] [background-size:48px_48px]"
          />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-1 h-[90px] opacity-90 sm:h-[130px] lg:h-[160px]">
            <RouteGraphic places={places} />
          </div>

          <div className="container-mv relative grid items-start gap-8 pb-28 pt-32 sm:pb-36 lg:grid-cols-[1fr_minmax(0,500px)] lg:gap-x-14 lg:gap-y-0 lg:pb-44 lg:pt-52">
            <div className="order-1 lg:order-none lg:col-start-1 lg:row-start-1 lg:pt-6">
              <nav aria-label="Breadcrumb" className="mb-5">
                <ol className="flex flex-wrap items-center gap-1.5 text-xs text-white/60">
                  <li>
                    <Link href="/" className="hover:text-amber-300">
                      Trang chủ
                    </Link>
                  </li>
                  {parent && (
                    <>
                      <ChevronRight className="size-3.5" aria-hidden />
                      <li>
                        <Link href={parent.href} className="hover:text-amber-300">
                          {parent.label}
                        </Link>
                      </li>
                    </>
                  )}
                  <ChevronRight className="size-3.5" aria-hidden />
                  <li className="font-medium text-white" aria-current="page">
                    {PAGE_LABEL}
                  </li>
                </ol>
              </nav>
              <Eyebrow dark>{c.hero.eyebrow}</Eyebrow>
              <h1 className="mt-4 text-balance font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.6rem]">
                {c.hero.title}
                {c.hero.accent && (
                  <span className="block bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 bg-clip-text text-transparent">{c.hero.accent}</span>
                )}
              </h1>
              <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-white/80 sm:text-lg">{c.hero.description}</p>
            </div>
            <div className="order-3 lg:order-none lg:col-start-1 lg:row-start-2">
              {c.hero.chips.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {c.hero.chips.map((chip) => (
                    <li key={chip} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur">
                      <Check className="size-3.5 text-amber-300" />
                      {chip}
                    </li>
                  ))}
                </ul>
              )}
              {phone && (
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href={`tel:${phone.tel}`}
                    data-contact="phone"
                    className="inline-flex items-center gap-3 rounded-2xl bg-white/10 py-2.5 pl-2.5 pr-5 ring-1 ring-white/20 backdrop-blur transition-colors hover:bg-white/15"
                  >
                    <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-mv-deep-navy">
                      <Phone className="size-5" />
                    </span>
                    <span className="leading-tight">
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-white/60">Hotline đặt xe</span>
                      <span className="font-display text-lg font-extrabold">{phone.display}</span>
                    </span>
                  </a>
                  <a
                    href={c.contact.zaloHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-contact="zalo"
                    className="inline-flex h-[60px] items-center gap-2 rounded-2xl bg-[#0068FF] px-5 text-sm font-bold text-white transition-opacity hover:opacity-90"
                  >
                    <MessageCircle className="size-5" />
                    Nhắn Zalo
                  </a>
                </div>
              )}
            </div>
            <div className="order-2 lg:order-none lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <CarHeroSearch
              title={c.hero.searchTitle}
              searchButton={c.hero.searchButton}
              quoteButton={c.hero.quoteButton}
              note={c.hero.searchNote}
              modes={modeTabs}
              places={places}
              vehicles={vehicleTitles}
            />
            </div>
          </div>
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-amber-400 via-orange-500 to-mv-sky-cyan" />
        </section>

        <PromoSlot placement="SERVICE_TOP" path={CAR_RENTAL_PATH} />

        {/* ───────── Modes ───────── */}
        <section className="section-py-lg bg-white">
          <div className="container-mv">
            <Heading eyebrow={c.modes.eyebrow} title={c.modes.title} description={c.modes.description || undefined} />
            <div className={cn('mt-12 grid gap-5 sm:grid-cols-2', c.modes.items.length >= 4 ? 'xl:grid-cols-4' : 'lg:grid-cols-3')}>
              {c.modes.items.map((m, i) => {
                const Icon = ICONS[m.icon]
                const featured = i < 2
                return (
                  <Reveal
                    key={m.mode}
                    as="article"
                    className={cn(
                      'group relative flex flex-col overflow-hidden rounded-3xl p-6 ring-1 transition-all hover:-translate-y-1',
                      featured
                        ? 'bg-gradient-to-br from-mv-deep-navy to-mv-royal-deep text-white ring-white/10 shadow-soft-lg'
                        : 'bg-white text-mv-deep-navy ring-mv-border-soft shadow-soft hover:ring-amber-300',
                    )}
                  >
                    {featured && <div aria-hidden className="absolute -right-10 -top-10 size-36 rounded-full bg-amber-400/15 blur-2xl" />}
                    <span className="relative grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-mv-deep-navy shadow-md">
                      <Icon className="size-6" />
                    </span>
                    <h3 className="relative mt-5 font-display text-2xl font-extrabold">{m.title}</h3>
                    <p className={cn('relative mt-1 text-sm font-semibold', featured ? 'text-amber-300' : 'text-amber-700')}>{m.tagline}</p>
                    <p className={cn('relative mt-3 text-sm leading-relaxed', featured ? 'text-white/80' : 'text-mv-slate')}>{m.description}</p>
                    {m.points.length > 0 && (
                      <ul className="relative mt-4 space-y-1.5 text-sm">
                        {m.points.map((p) => (
                          <li key={p} className="flex gap-2">
                            <Check className={cn('mt-0.5 size-4 shrink-0', featured ? 'text-amber-300' : 'text-orange-500')} />
                            {p}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="relative mt-auto flex flex-col gap-3 pt-6">
                      <span className={cn('self-start rounded-full px-3 py-1 text-xs font-bold', featured ? 'bg-white/10 text-white ring-1 ring-white/20' : 'bg-mv-ice-blue text-mv-deep-navy')}>
                        {m.priceBasis}
                      </span>
                      <ModeButton
                        mode={m.mode}
                        className={cn(
                          'inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold transition-colors',
                          featured ? 'bg-amber-400 text-mv-deep-navy hover:bg-amber-300' : 'bg-mv-deep-navy text-white hover:bg-mv-royal-deep',
                        )}
                      >
                        {m.ctaLabel}
                        <ArrowRight className="size-4" />
                      </ModeButton>
                    </div>
                  </Reveal>
                )
              })}
            </div>
          </div>
        </section>

        {/* ───────── Routes ───────── */}
        {visibleRoutes.length > 0 && (
          <section id={ROUTES_ANCHOR} className="section-py-lg scroll-mt-28 bg-gradient-to-b from-mv-ice-blue to-white">
            <div className="container-mv">
              <Heading eyebrow={c.routeBoard.eyebrow} title={c.routeBoard.title} description={c.routeBoard.description || undefined} />
              {c.routeBoard.areaNote && (
                <p className="mx-auto mt-5 flex max-w-3xl items-center justify-center gap-2 text-center text-sm font-semibold text-mv-deep-navy">
                  <Route className="size-4 shrink-0 text-orange-500" />
                  {c.routeBoard.areaNote}
                </p>
              )}
              {c.notice.show && (
                <p className="mx-auto mt-5 flex max-w-3xl items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  <span>{c.notice.text}</span>
                </p>
              )}
              <div className="mt-10">
                <RouteBoard board={c.routeBoard} labels={{ ghep: modeTitle('ghep'), bao: modeTitle('bao') }} places={places} />
              </div>
            </div>
          </section>
        )}

        {/* ───────── Vehicles ───────── */}
        <section className="section-py-lg bg-white">
          <div className="container-mv">
            <Heading eyebrow={c.vehicles.eyebrow} title={c.vehicles.title} description={c.vehicles.description || undefined} />
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {c.vehicles.items.map((v) => {
                const photo = v.images[0]
                const priced = !/liên hệ/i.test(v.priceBasis)
                return (
                  <Reveal key={v.id} as="article" className="group flex flex-col overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-mv-border-soft transition-all hover:-translate-y-1 hover:shadow-soft-lg hover:ring-amber-300">
                    {photo ? (
                      <div className="relative aspect-[16/9] overflow-hidden">
                        <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                        {photo.credit && <PhotoCredit text={photo.credit} />}
                      </div>
                    ) : (
                      <VehicleArt seats={v.seats} />
                    )}
                    <div className="flex flex-1 flex-col gap-3 p-5">
                      <div>
                        <h3 className="font-display text-xl font-extrabold text-mv-deep-navy">{v.title}</h3>
                        {v.examples && <p className="mt-1 text-xs leading-relaxed text-mv-slate">Mẫu xe tham khảo: {v.examples}</p>}
                      </div>
                      <ul className="space-y-1.5 text-sm text-mv-deep-navy">
                        <li className="flex gap-2">
                          <Users className="mt-0.5 size-4 shrink-0 text-orange-500" />
                          Tối đa {v.seats} chỗ
                        </li>
                        {v.luggage && (
                          <li className="flex gap-2">
                            <Luggage className="mt-0.5 size-4 shrink-0 text-orange-500" />
                            {v.luggage}
                          </li>
                        )}
                        <li className="flex gap-2">
                          <MapPin className="mt-0.5 size-4 shrink-0 text-orange-500" />
                          {v.serves}
                        </li>
                        {v.amenities.map((a) => (
                          <li key={a} className="flex gap-2">
                            <Check className="mt-0.5 size-4 shrink-0 text-orange-500" />
                            {a}
                          </li>
                        ))}
                      </ul>
                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-mv-border-soft pt-4">
                        <span className={cn('text-xs font-bold', priced ? 'text-orange-600' : 'text-mv-slate')}>{v.priceBasis}</span>
                        <PickButton
                          patch={{ mode: v.modes[0], vehicle: v.title, picked: '' }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-mv-deep-navy px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-gradient-to-r hover:from-amber-400 hover:to-orange-500 hover:text-mv-deep-navy"
                        >
                          Hỏi xe này
                          <ArrowRight className="size-3.5" />
                        </PickButton>
                      </div>
                    </div>
                  </Reveal>
                )
              })}
            </div>
          </div>
        </section>

        {/* ───────── Airport ───────── */}
        {c.airport.items.length > 0 && (
          <section id="dua-don-san-bay" className="section-py-lg relative scroll-mt-28 overflow-hidden bg-mv-deep-navy">
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(37,169,224,0.22),transparent_55%)]" />
            <div className="container-mv relative">
              <Heading eyebrow={c.airport.eyebrow} title={c.airport.title} description={c.airport.description || undefined} dark />
              <div className="mt-12 grid gap-5 md:grid-cols-3">
                {c.airport.items.map((a) => {
                  const price = a.priceConfirmed && a.price !== undefined ? formatVnd(a.price) : null
                  return (
                    <Reveal key={a.id} as="article" className="flex flex-col rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/15 backdrop-blur transition-colors hover:bg-white/[0.1] hover:ring-amber-400/60">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white/70">
                        <span>{a.from}</span>
                        <span className="relative h-px flex-1 bg-gradient-to-r from-amber-400 to-orange-500">
                          <Plane className="absolute left-1/2 top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 text-amber-300" />
                        </span>
                        <span>{a.to}</span>
                      </div>
                      <h3 className="mt-5 font-display text-xl font-extrabold text-white">{a.vehicle}</h3>
                      {a.examples && <p className="mt-1 text-xs text-white/60">Mẫu xe tham khảo: {a.examples}</p>}
                      {a.note && (
                        <p className="mt-3 flex items-start gap-2 text-sm text-white/80">
                          <Luggage className="mt-0.5 size-4 shrink-0 text-amber-300" />
                          {a.note}
                        </p>
                      )}
                      <div className="mt-auto pt-6">
                        {price ? (
                          <p className="font-display text-3xl font-extrabold text-amber-300">
                            {price}
                            <span className="ml-1 text-sm font-semibold text-white/70">/xe, {a.unit}</span>
                          </p>
                        ) : (
                          <p className="font-display text-xl font-extrabold text-white">{c.routeBoard.noPriceLabel}</p>
                        )}
                        <PickButton
                          patch={{
                            mode: 'san-bay',
                            from: a.from,
                            to: a.to,
                            vehicle: '',
                            picked: `${modeTitle('san-bay')} ${a.from} → ${a.to}, ${a.vehicle}${price ? ` (${price}/${a.unit})` : ''}`,
                          }}
                          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 text-sm font-extrabold text-mv-deep-navy transition-transform hover:-translate-y-0.5"
                        >
                          Đặt đưa đón
                          <ArrowRight className="size-4" />
                        </PickButton>
                      </div>
                    </Reveal>
                  )
                })}
              </div>
              <p className="mt-6 text-center text-xs text-white/60">{c.routeBoard.priceNote}</p>
            </div>
          </section>
        )}

        {/* ───────── Self-drive ───────── */}
        {c.selfDrive.show && (
          <section id="thue-xe-tu-lai" className="section-py-lg scroll-mt-28 bg-gradient-to-br from-cyan-50 via-white to-amber-50/60">
            <div className="container-mv">
              <Heading eyebrow={c.selfDrive.eyebrow} title={c.selfDrive.title} description={c.selfDrive.description || undefined} />
              <div className="mt-12 grid items-start gap-6 lg:grid-cols-[1fr_1.15fr]">
                {/* Visual */}
                <Reveal className="overflow-hidden rounded-3xl bg-white shadow-soft-lg ring-1 ring-mv-border-soft">
                  {c.selfDrive.images[0] ? (
                    <div className="relative aspect-[4/3]">
                      <Image src={c.selfDrive.images[0].src} alt={c.selfDrive.images[0].alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
                      {c.selfDrive.images[0].credit && <PhotoCredit text={c.selfDrive.images[0].credit} />}
                    </div>
                  ) : (
                    <div className="relative grid aspect-[4/3] place-items-center overflow-hidden bg-gradient-to-br from-mv-deep-navy via-[#0b3566] to-cyan-700">
                      <div aria-hidden className="absolute inset-x-0 bottom-10 h-px bg-gradient-to-r from-transparent via-cyan-300 to-transparent" />
                      <div className="relative text-center text-white">
                        <Zap className="mx-auto size-16 text-cyan-300" strokeWidth={1.4} />
                        <p className="mt-3 font-display text-3xl font-extrabold">{c.selfDrive.vehicleName}</p>
                        <p className="mt-1 text-sm text-white/70">{c.selfDrive.area}</p>
                      </div>
                    </div>
                  )}
                  <ul className={cn('grid divide-y divide-mv-border-soft sm:divide-x sm:divide-y-0', c.selfDrive.specs.length >= 3 ? 'sm:grid-cols-3' : c.selfDrive.specs.length === 2 ? 'sm:grid-cols-2' : '')}>
                    {c.selfDrive.specs.map((s, i) => {
                      const SpecIcon = [BatteryCharging, Gauge, Route][i % 3]
                      return (
                        <li key={s.label} className="flex items-center gap-3 p-4 sm:flex-col sm:items-start sm:gap-1.5">
                          <SpecIcon className="size-5 text-cyan-600" />
                          <div>
                            <p className="text-xs text-mv-slate">{s.label}</p>
                            <p className="font-display text-base font-extrabold text-mv-deep-navy">{s.value}</p>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </Reveal>

                {/* Rates */}
                <Reveal className="rounded-3xl bg-white p-6 shadow-soft-lg ring-1 ring-mv-border-soft sm:p-8">
                  <p className="flex items-center gap-2 text-sm font-semibold text-mv-deep-navy">
                    <MapPin className="size-4 text-orange-500" />
                    {c.selfDrive.area}
                  </p>
                  {c.selfDrive.dailyRates.length > 0 && (
                    <>
                      <h3 className="mt-5 text-xs font-extrabold uppercase tracking-[0.14em] text-amber-700">Thuê theo ngày</h3>
                      <div className="mt-3 grid gap-3 sm:grid-cols-3">
                        {c.selfDrive.dailyRates.map((r) => (
                          <div key={r.label} className="rounded-2xl bg-mv-ice-blue p-4 text-center ring-1 ring-mv-border-soft">
                            <p className="text-xs font-semibold text-mv-slate">{r.label}</p>
                            <p className="mt-1 font-display text-xl font-extrabold text-orange-600">{r.price !== undefined ? formatVnd(r.price) : c.routeBoard.noPriceLabel}</p>
                            <p className="text-xs text-mv-slate">{r.unit}</p>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                  {c.selfDrive.longRates.length > 0 && (
                    <>
                      <h3 className="mt-6 text-xs font-extrabold uppercase tracking-[0.14em] text-amber-700">Thuê theo tuần, tháng</h3>
                      <table className="mt-3 w-full text-sm">
                        <tbody>
                          {c.selfDrive.longRates.map((r) => (
                            <tr key={r.label} className="border-b border-mv-border-soft last:border-0">
                              <td className="py-2.5 font-semibold text-mv-deep-navy">{r.label}</td>
                              <td className="py-2.5 text-right font-display font-extrabold text-orange-600">{r.price !== undefined ? formatVnd(r.price) : c.routeBoard.noPriceLabel}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}
                  {c.selfDrive.delivery.length > 0 && (
                    <>
                      <h3 className="mt-6 text-xs font-extrabold uppercase tracking-[0.14em] text-amber-700">Giao nhận xe</h3>
                      <ul className="mt-3 space-y-2 text-sm">
                        {c.selfDrive.delivery.map((d) => (
                          <li key={d.label} className="flex items-start justify-between gap-3">
                            <span className="text-mv-deep-navy">{d.label}</span>
                            <span className="shrink-0 font-bold text-mv-deep-navy">{d.value}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  {c.selfDrive.terms && <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">{c.selfDrive.terms}</p>}
                  <PickButton
                    patch={{ mode: 'tu-lai', vehicle: c.selfDrive.vehicleName, picked: `${modeTitle('tu-lai')} ${c.selfDrive.vehicleName}` }}
                    className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3.5 text-sm font-extrabold text-mv-deep-navy transition-transform hover:-translate-y-0.5"
                  >
                    <KeyRound className="size-4" />
                    {c.selfDrive.ctaLabel}
                  </PickButton>
                </Reveal>
              </div>
            </div>
          </section>
        )}

        {/* ───────── Business ───────── */}
        <section className="section-py-lg bg-white">
          <div className="container-mv">
            <Heading eyebrow={c.business.eyebrow} title={c.business.title} description={c.business.description || undefined} />
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {c.business.items.map((b) => {
                const Icon = ICONS[b.icon]
                return (
                  <Reveal key={b.title} className="rounded-3xl bg-mv-cream p-6 ring-1 ring-amber-100 transition-all hover:-translate-y-1 hover:shadow-soft">
                    <span className="grid size-12 place-items-center rounded-2xl bg-mv-deep-navy text-amber-300">
                      <Icon className="size-6" />
                    </span>
                    <h3 className="mt-4 font-display text-lg font-extrabold leading-snug text-mv-deep-navy">{b.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-mv-slate">{b.description}</p>
                  </Reveal>
                )
              })}
            </div>
            <div className="mt-10 text-center">
              <PickButton
                patch={{ mode: 'bao', picked: '' }}
                className="inline-flex items-center gap-2 rounded-full bg-mv-deep-navy px-7 py-3.5 text-sm font-bold text-white transition-colors hover:bg-mv-royal-deep"
              >
                <Briefcase className="size-4 text-amber-300" />
                {c.business.ctaLabel}
              </PickButton>
            </div>
          </div>
        </section>

        {/* ───────── Process ───────── */}
        <section className="section-py-lg bg-mv-ice-blue">
          <div className="container-mv">
            <Heading eyebrow={c.process.eyebrow} title={c.process.title} />
            <ol className={cn('relative mt-12 grid gap-4 sm:grid-cols-2', c.process.steps.length >= 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4')}>
              <div aria-hidden className="absolute left-[10%] right-[10%] top-7 hidden h-0.5 border-t-2 border-dashed border-amber-400 lg:block" />
              {c.process.steps.map((s, i) => (
                <Reveal key={s.title} as="li" className="relative flex flex-col items-center text-center">
                  <span className="relative z-10 grid size-14 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 font-display text-xl font-extrabold text-mv-deep-navy shadow-md ring-4 ring-mv-ice-blue">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 font-display text-base font-extrabold text-mv-deep-navy">{s.title}</h3>
                  <p className="mt-1.5 max-w-[16rem] text-sm leading-relaxed text-mv-slate">{s.description}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* ───────── Policies (only agreed ones) ───────── */}
        {policies.length > 0 && (
          <section className="section-py-lg bg-white">
            <div className="container-mv max-w-4xl">
              <Heading eyebrow={c.policies.eyebrow} title={c.policies.title} description={c.policies.description || undefined} />
              <div className="mt-10 grid gap-4 sm:grid-cols-2">
                {policies.map((p) => (
                  <div key={p.title} className="rounded-2xl bg-white p-5 shadow-soft ring-1 ring-mv-border-soft">
                    <h3 className="font-display text-base font-extrabold text-mv-deep-navy">{p.title}</h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-mv-slate">{p.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ───────── FAQ ───────── */}
        {c.faq.items.length > 0 && (
          <section className="section-py-lg bg-white">
            <div className="container-mv max-w-3xl">
              <Heading eyebrow={c.faq.eyebrow} title={c.faq.title} />
              <FaqSideRails path="/car-rental" className="mt-10 flex flex-col gap-3">
                {c.faq.items.map((item, index) => (
                  <details key={item.question} open={index === 0} className="group rounded-2xl bg-white px-5 py-4 shadow-soft ring-1 ring-mv-border-soft open:ring-amber-300">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-mv-deep-navy [&::-webkit-details-marker]:hidden">
                      {item.question}
                      <ChevronRight className="size-4 shrink-0 text-orange-500 transition-transform group-open:rotate-90" />
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-mv-slate">{item.answer}</p>
                  </details>
                ))}
              </FaqSideRails>
            </div>
          </section>
        )}

        {/* ───────── Quote form ───────── */}
        <section id={QUOTE_ANCHOR} className="section-py-lg relative scroll-mt-28 overflow-hidden bg-gradient-to-br from-mv-deep-navy via-[#0b2a55] to-mv-royal-deep">
          <div aria-hidden className="absolute -left-20 top-10 size-72 rounded-full bg-amber-400/10 blur-3xl" />
          <div className="container-mv relative">
            <div className="mx-auto max-w-3xl">
              <Heading eyebrow={c.quote.eyebrow} title={c.quote.title} description={c.quote.description} dark />
              <div className="mt-10">
                <CarQuoteForm modes={modeTabs} vehicles={vehicleTitles} submitLabel={c.quote.submitLabel} nextSteps={c.quote.nextSteps} />
              </div>
            </div>
          </div>
        </section>
      </CarTripProvider>
    </SiteChrome>
  )
}

/** Author + licence line required by free-licence photos (CC BY / CC BY-SA). */
function PhotoCredit({ text, className }: { text: string; className?: string }) {
  return (
    <span className={cn('pointer-events-none absolute bottom-1.5 right-2 max-w-[92%] rounded bg-black/50 px-1.5 py-0.5 text-right text-[10px] leading-tight text-white/90', className)}>
      {text}
    </span>
  )
}
