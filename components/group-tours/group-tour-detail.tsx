import { getPublicProductTags } from '@/lib/product-tags/public'
import { groupTourProductType, productTagKey } from '@/lib/product-tags/product-ref'
import { PopularityNote } from '@/components/product-tags/popularity-badge'
import { absoluteShareImage } from '@/lib/media/optimized-image'
import Link from 'next/link'
import { describeGroupDiscount, effectiveKidPrices, kidPolicyLines } from '@/lib/group-tours/pricing'
import { Check, Clock3, Download, FileText, Gift, Hotel, MapPin, MessageCircle, Phone, PlaneTakeoff, Users, UtensilsCrossed, X } from 'lucide-react'
import { PhotoCountButton, PhotoGallery, PhotoTrigger } from '@/components/media/photo-gallery'
import { viewerPhotos } from '@/lib/media/viewer-photos'
import { sideTileClass } from '@/lib/media/mosaic'
import { mainMealsOf } from '@/lib/group-tours/meals'
import { TourGifts } from '@/components/group-tours/tour-gifts'
import { programPdfPath } from '@/lib/group-tours/program/paths'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { SiteChrome } from '@/components/site/site-chrome'
import { PageComments } from '@/components/comments/page-comments'
import { PageShare } from '@/components/comments/page-share'
import { DepartureCalendar, type CalendarDeparture } from '@/components/group-tours/departure-calendar'
import { RecurringDeparturePicker } from '@/components/group-tours/recurring-departure-picker'
import { mvTourCode, nameWithCode } from '@/lib/group-tours/tour-code'
import { GroupTourQuoteForm } from '@/components/group-tours/group-tour-quote-form'
import { TourCard, TRANSPORT_ICONS } from '@/components/group-tours/tour-card'
import { GROUP_TOUR_CMS_KEY } from '@/components/group-tours/group-tour-pages'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import {
  asksForSeats,
  durationLong,
  effectiveStatus,
  formatDate,
  addDays,
  formatMillions,
  formatVnd,
  GROUP_TOUR_PATHS,
  groupByMonth,
  hasDates,
  hotelLabel,
  nextDepartureDate,
  RECURRENCE_HORIZON_DAYS,
  recurrenceLabel,
  recurringDates,
  returnDateOf,
  tourPriceFrom,
  tripSpanDays,
  todayInVietnam,
  toCardModel,
  transportLabels,
  upcomingDepartures,
} from '@/lib/group-tours/derive'
import { buildComparison, sameRouteChoices, shoppingSummary, tipLines } from '@/lib/group-tours/compare'
import { TourCompareTable } from '@/components/group-tours/tour-compare-table'
import { PickupPicker } from '@/components/group-tours/pickup-picker'
import { cardPickupAreas, type GuestPrices } from '@/lib/group-tour-pickups/public'
import type { PublicGroupTour } from '@/lib/group-tours/repository'
import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import { SITE_URL } from '@/constants/seo'
import { jsonLdText } from '@/lib/seo/json-ld-text'

function ListBlock({ title, items, tone = 'plain' }: { title: string; items: string[]; tone?: 'yes' | 'no' | 'plain' }) {
  if (items.length === 0) return null
  return (
    <div className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
      <h3 className="font-display text-lg font-bold text-mv-deep-navy">{title}</h3>
      <ul className="mt-3 space-y-2 text-sm leading-relaxed text-foreground/85">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5">
            {tone === 'yes' ? (
              <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            ) : tone === 'no' ? (
              <X className="mt-0.5 size-4 shrink-0 text-mv-offer-red" />
            ) : (
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-mv-gold" />
            )}
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TourJsonLd({ tour, path, price, ask }: { tour: GroupTour; path: string; price?: number; ask: boolean }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'TouristTrip',
    name: tour.name,
    description: tour.summary,
    url: `${SITE_URL}${path}`,
    image: tour.gallery.map((g) => absoluteShareImage(g.src)),
    itinerary: tour.itinerary.map((d) => ({ '@type': 'TouristDestination', name: d.title })),
    provider: { '@type': 'TravelAgency', '@id': `${SITE_URL}/#organization`, name: 'Minh Việt Travel', url: SITE_URL },
    ...(price ? { offers: { '@type': 'Offer', price, priceCurrency: 'VND', ...(!ask && { availability: 'https://schema.org/InStock' }), url: `${SITE_URL}${path}` } } : {}),
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(data) }} />
}

export async function GroupTourDetail({ tour, all }: { tour: PublicGroupTour; all: PublicGroupTour[] }) {
  const [content, site, tags] = await Promise.all([getCmsPageContent(GROUP_TOUR_CMS_KEY[tour.market]), getSiteInfo(), getPublicProductTags()])
  const tagType = groupTourProductType(tour.market)
  const popularity = tags[productTagKey(tagType, tour.slug)]
  const today = todayInVietnam()
  const upcoming = upcomingDepartures(tour.departures, today)
  const rec = tour.recurrence
  const repeating = rec ? recurringDates(rec, today) : []
  const from = tourPriceFrom(upcoming, rec, tour.priceOptions)
  const next = nextDepartureDate(upcoming, rec, today)
  const path = `${GROUP_TOUR_PATHS[tour.market]}/${tour.slug}`
  const code = mvTourCode(tour)
  const hotel = hotelLabel(tour.hotelStarsMin, tour.hotelStarsMax)
  const months = groupByMonth(
    upcoming.map(
      (d): CalendarDeparture & { departureDate: string } => ({
        departureDate: d.departureDate,
        date: d.departureDate,
        returnDate: returnDateOf(d, tour.durationDays, tour.durationNights),
        priceAdult: d.priceAdult,
        // Giá trẻ em / em bé: ngày có giá riêng giữ nguyên, còn lại nhân % (làm tròn lên 1.000đ).
        priceChild: effectiveKidPrices(tour, d).child,
        priceChildNote: d.priceChildNote,
        priceInfant: effectiveKidPrices(tour, d).infant,
        priceInfantNote: d.priceInfantNote,
        singleSupplement: d.singleSupplement,
        status: effectiveStatus(d),
        ask: d.askSeats,
        note: d.note,
      }),
    ),
  )
  // The supplier shows no seats: the page asks for a question, never promises a seat.
  const ask = asksForSeats(tour, today)
  const { quote } = content
  const request = ask ? { ...quote.booking, ...quote.ask } : from ? quote.booking : undefined
  const pickups = tour.pickups ?? []
  const guestPrices = (d: { priceAdult?: number; priceChild?: number; priceChildNote?: string; priceInfant?: number; priceInfantNote?: string }): GuestPrices | undefined => {
    if (!d.priceAdult) return undefined
    const kids = effectiveKidPrices(tour, d)
    return { adult: d.priceAdult, child: kids.child, childNote: d.priceChildNote, infant: kids.infant, infantNote: d.priceInfantNote }
  }
  // Ordinary days of a repeating tour: its own price, or the only line of the price list.
  const pricedOptions = tour.priceOptions.filter((o) => o.priceAdult)
  const dailyPrices = rec && (guestPrices(rec) ?? (pricedOptions.length === 1 ? guestPrices({ ...rec, priceAdult: pricedOptions[0].priceAdult }) : undefined))
  const nextDated = upcoming.find((d) => d.departureDate === next)
  const choices = sameRouteChoices(tour, all, today)
  const comparison = choices.length > 1 ? buildComparison(choices, today) : null
  const shopping = shoppingSummary(tour)
  const tips = tipLines(tour)
  const related = all
    .filter((t) => t.id !== tour.id && !choices.some((c) => c.id === t.id))
    .map((t) => toCardModel(t, today, content.gifts, content.pickup, quote.ask.label))
    .sort((a, b) => Number(b.region === tour.region) - Number(a.region === tour.region) || Number(hasDates(b)) - Number(hasDates(a)))
    .slice(0, 3)
  const photos = viewerPhotos(tour.gallery, tour.name)
  const [cover, ...rest] = photos
  const mainMeals = mainMealsOf(tour)
  const gifts = tour.spec?.gifts ?? []
  const giftDays = new Set(gifts.map((g) => g.day).filter(Boolean))
  const facts = [
    { icon: Clock3, label: 'Thời gian', value: durationLong(tour.durationDays, tour.durationNights) },
    pickups.length
      ? { icon: MapPin, label: content.pickup.cardLabel, value: cardPickupAreas(tour).map((a) => a.name).join(', ') }
      : tour.departureCities.length
        ? { icon: MapPin, label: 'Khởi hành từ', value: tour.departureCities.join(', ') }
        : null,
    {
      icon: TRANSPORT_ICONS[tour.transportModes[0] ?? 'FLIGHT'] ?? PlaneTakeoff,
      label: 'Phương tiện',
      value: [tour.carrier, ...transportLabels(tour.transportModes)].filter(Boolean).join(' · '),
    },
    hotel ? { icon: Hotel, label: 'Lưu trú', value: hotel } : null,
    mainMeals !== undefined ? { icon: UtensilsCrossed, label: 'Ăn uống', value: `${mainMeals} ${content.gifts.mealsLabel}` } : null,
    tour.groupSizeNote ? { icon: Users, label: 'Đoàn', value: tour.groupSizeNote } : null,
  ].filter((f): f is NonNullable<typeof f> => f !== null)

  return (
    <SiteChrome>
      <TourJsonLd tour={tour} path={path} price={from} ask={ask} />
      <div className="bg-gradient-to-b from-mv-ice-blue to-mv-warm-white">
        <div className="container-mv pt-36 pb-8 lg:pt-56">
          <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
            <Link href="/" className="hover:text-mv-journey-blue">
              Trang chủ
            </Link>{' '}
            /{' '}
            <Link href={GROUP_TOUR_PATHS[tour.market]} className="hover:text-mv-journey-blue">
              {content.hero.eyebrow}
            </Link>{' '}
            / <span className="text-mv-deep-navy">{tour.name}</span>
          </nav>
          <h1 className="mt-3 font-display text-3xl leading-tight font-extrabold text-mv-deep-navy sm:text-4xl lg:text-5xl">{tour.name}</h1>
          {code && (
            <p className="mt-2 text-sm text-muted-foreground">
              Mã tour: <span className="font-bold text-mv-deep-navy">{code}</span>
            </p>
          )}
          {popularity && <PopularityNote tag={popularity} className="mt-3" />}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            {tour.route ? <p className="text-base text-foreground/75 sm:text-lg">{tour.route}</p> : <span />}
            <PageShare path={path} title={tour.name} text={tour.summary} align="end" />
          </div>

          {/* Gallery: every photo opens full screen, also the ones the layout has no room for */}
          {cover && (
            <PhotoGallery photos={photos} title={tour.name} cta={{ label: 'Xem lịch và giá', targetId: 'lich-khoi-hanh' }}>
              <div className="relative mt-6 grid h-[260px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-3xl sm:h-[420px] sm:gap-3">
                <PhotoTrigger index={0} label={cover.alt} className={`col-span-4 row-span-2 ${rest.length > 0 ? 'sm:col-span-2' : ''}`}>
                  <Image src={cover.src} alt={cover.alt} fill priority sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" />
                </PhotoTrigger>
                {rest.slice(0, 4).map((img, i) => (
                  <PhotoTrigger key={img.src} index={i + 1} label={img.alt} className={`hidden sm:block ${sideTileClass(i, Math.min(rest.length, 4))}`}>
                    <Image src={img.src} alt={img.alt} fill sizes="25vw" className="object-cover" />
                  </PhotoTrigger>
                ))}
                <PhotoCountButton />
              </div>
              {rest.length > 0 && (
                <div className="mt-2 flex gap-2 overflow-x-auto sm:hidden [scrollbar-width:none]">
                  {rest.map((img, i) => (
                    <PhotoTrigger key={img.src} index={i + 1} label={img.alt} className="h-20 w-28 shrink-0 rounded-xl">
                      <Image src={img.src} alt={img.alt} fill sizes="112px" className="object-cover" />
                    </PhotoTrigger>
                  ))}
                </div>
              )}
            </PhotoGallery>
          )}

          {/* Facts bar */}
          <ul className={`mt-5 grid grid-cols-2 gap-3 ${facts.length > 5 ? 'lg:grid-cols-3 xl:grid-cols-6' : 'lg:grid-cols-5'}`}>
            {facts.map((f) => (
              <li key={f.label} className="flex gap-3 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-black/5">
                <f.icon className="mt-0.5 size-5 shrink-0 text-mv-journey-blue" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold text-muted-foreground uppercase">{f.label}</span>
                  <span className="block text-sm font-semibold text-mv-deep-navy">{f.value}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="bg-mv-warm-white pb-14">
        <div className="container-mv grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0 space-y-8">
            <p className="text-base leading-relaxed text-foreground/85 sm:text-lg">{tour.summary}</p>

            {tour.highlights.length > 0 && (
              <div className="rounded-3xl bg-gradient-to-br from-mv-cream to-white p-6 ring-1 ring-mv-gold/30">
                <h2 className="font-display text-xl font-bold text-mv-deep-navy">Điểm nổi bật</h2>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {tour.highlights.map((h) => (
                    <li key={h} className="flex gap-2.5 text-sm leading-relaxed">
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-mv-gold" />
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {gifts.length > 0 && <TourGifts gifts={gifts} labels={content.gifts} />}

            <section id="lich-khoi-hanh" className="scroll-mt-28">
              <h2 className="font-display text-2xl font-bold text-mv-deep-navy">Lịch khởi hành và giá</h2>
              <p className="mt-1 mb-4 text-sm text-muted-foreground">{(request ?? quote).dateHint} Giá người lớn, chưa gồm các khoản ghi ở mục không bao gồm.</p>
              {rec && repeating.length > 0 && (
                <RecurringDeparturePicker
                  recurrence={rec}
                  label={recurrenceLabel(rec)}
                  quickDates={repeating.slice(0, 8)}
                  today={today}
                  maxDate={repeating[repeating.length - 1] ?? addDays(today, RECURRENCE_HORIZON_DAYS)}
                  specialDates={upcoming.map((d) => ({ date: d.departureDate, priced: Boolean(d.priceAdult), prices: guestPrices(d), ask: Boolean(d.askSeats), full: effectiveStatus(d) === 'FULL' }))}
                  prices={dailyPrices}
                  quote={quote}
                  ask={ask}
                  answers={tour.seatAnswers}
                  zaloHref={site.zaloChatUrl}
                  spanDays={tripSpanDays(tour.durationDays, tour.durationNights)}
                  fallbackFrom={tour.priceOptions.length > 0 ? from : undefined}
                />
              )}
              {months.length > 0 && rec && repeating.length > 0 && (
                <h3 className="mt-6 mb-3 font-display text-lg font-bold text-mv-deep-navy">Ngày lễ và ngày khởi hành riêng</h3>
              )}
              {(months.length > 0 || !(rec && repeating.length > 0)) && <DepartureCalendar months={months} quote={quote} zaloHref={site.zaloChatUrl} />}
              {tour.priceOptions.length > 0 && (
                <div className="mt-6 overflow-hidden rounded-3xl bg-white ring-1 ring-black/5">
                  <h3 className="bg-mv-cream px-5 py-3 font-display text-lg font-bold text-mv-deep-navy">Bảng giá theo lựa chọn</h3>
                  <ul className="divide-y divide-mv-border-soft">
                    {tour.priceOptions.map((o) => (
                      <li key={o.label} className="flex items-center justify-between gap-4 px-5 py-3">
                        <span className="min-w-0">
                          <span className="block font-semibold text-mv-deep-navy">{o.label}</span>
                          {o.note && <span className="block text-xs text-muted-foreground">{o.note}</span>}
                        </span>
                        <span className="shrink-0 font-display text-lg font-extrabold text-mv-offer-red tabular-nums">
                          {o.priceAdult ? formatVnd(o.priceAdult) : <span className="text-sm text-mv-deep-navy">Liên hệ báo giá</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="px-5 pb-4 text-xs text-muted-foreground">Giá mỗi người lớn.</p>
                </div>
              )}
              {tour.singleSupplementNote && <p className="mt-3 text-sm text-foreground/75">{tour.singleSupplementNote}</p>}
              {(tour.groupDiscounts?.length ?? 0) > 0 && (
                <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
                  <div className="font-display text-base font-bold text-emerald-900">Ưu đãi khi đi nhóm</div>
                  <ul className="mt-2 space-y-1 text-sm text-emerald-950">
                    {tour.groupDiscounts?.map((d, i) => (
                      <li key={i} className="flex gap-2">
                        <span aria-hidden>✓</span>
                        {describeGroupDiscount(d)}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-emerald-900/70">Mỗi booking áp dụng một mức ưu đãi có lợi nhất, không cộng dồn.</p>
                </div>
              )}
            </section>

            {pickups.length > 0 && (
              <PickupPicker
                pickups={pickups}
                text={content.pickup}
                next={next ? { date: next, prices: nextDated ? guestPrices(nextDated) : dailyPrices } : undefined}
                byOption={tour.priceOptions.length > 0}
              />
            )}

            {comparison && (
              <section id="so-sanh" className="scroll-mt-28">
                <h2 className="font-display text-2xl font-bold text-mv-deep-navy">Các lựa chọn cùng hành trình</h2>
                <p className="mt-1 mb-4 text-sm text-muted-foreground">
                  Cùng tuyến đi, khác nhau ở khách sạn, bữa ăn hoặc điểm tham quan nên giá khác nhau. Dòng nền vàng chỉ ra điểm khác biệt.
                </p>
                <TourCompareTable comparison={comparison} currentId={tour.id} place="tour_page" />
              </section>
            )}

            {tour.itinerary.length > 0 && (
              <section>
                <h2 className="font-display text-2xl font-bold text-mv-deep-navy">Lịch trình</h2>
                <ol className="relative mt-5 space-y-4 border-l-2 border-mv-ice-blue pl-6">
                  {tour.itinerary.map((day, i) => (
                    <li key={`${day.day}-${i}`} className="relative">
                      <span className="absolute top-4 -left-[37px] flex size-6 items-center justify-center rounded-full bg-mv-journey-blue text-[11px] font-bold text-white ring-4 ring-mv-warm-white">
                        {day.day}
                      </span>
                      <details open={i < 2} className="group rounded-2xl bg-white p-4 ring-1 ring-black/5">
                        <summary className="cursor-pointer list-none">
                          <span className="text-xs font-bold text-mv-journey-blue uppercase">Ngày {day.day}</span>
                          <span className="block font-display font-bold text-mv-deep-navy">{day.title}</span>
                          {day.meals && <span className="mt-0.5 block text-xs text-muted-foreground">Bữa ăn: {day.meals}</span>}
                          {giftDays.has(day.day) && (
                            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-mv-gold-light to-mv-gold px-2.5 py-0.5 text-[11px] font-bold text-mv-deep-navy">
                              <Gift className="size-3" /> {content.gifts.dayBadge}
                            </span>
                          )}
                        </summary>
                        {day.description && <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-foreground/85">{day.description}</p>}
                        {day.overnight && <p className="mt-2 text-xs font-semibold text-mv-deep-navy">Nghỉ đêm: {day.overnight}</p>}
                      </details>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {(tour.transportLegs.length > 0 || tour.transportNote || tour.hotelNote) && (
              <section className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
                <h2 className="font-display text-xl font-bold text-mv-deep-navy">Chuyến bay, di chuyển và khách sạn</h2>
                {tour.transportLegs.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {tour.transportLegs.map((leg, i) => (
                      <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-mv-ice-blue/60 px-4 py-3 text-sm">
                        {leg.code && <span className="rounded-md bg-white px-2 py-0.5 font-bold text-mv-royal">{leg.code}</span>}
                        <span className="font-semibold text-mv-deep-navy">
                          {leg.from} → {leg.to}
                        </span>
                        {(leg.departTime || leg.arriveTime) && (
                          <span className="tabular-nums text-foreground/75">
                            {leg.departTime} – {leg.arriveTime}
                          </span>
                        )}
                        {leg.note && <span className="text-xs text-muted-foreground">{leg.note}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {tour.transportNote && <p className="mt-3 text-sm text-foreground/80">{tour.transportNote}</p>}
                {tour.hotelNote && <p className="mt-2 text-sm text-foreground/80">{tour.hotelNote}</p>}
              </section>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              <ListBlock title="Giá bao gồm" items={tour.includes} tone="yes" />
              <ListBlock title="Không bao gồm" items={tour.excludes} tone="no" />
            </div>
            {(shopping.lines.length > 0 || tips.length > 0) && (
              <section className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
                <h2 className="flex flex-wrap items-center gap-2 font-display text-xl font-bold text-mv-deep-navy">
                  Mua sắm và tiền tip
                  {shopping.noShop && <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">No Shop</span>}
                  {!shopping.noShop && shopping.lines.length > 0 && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">Có mua sắm</span>
                  )}
                </h2>
                <div className="mt-4 grid gap-5 md:grid-cols-2">
                  {shopping.lines.length > 0 && (
                    <div>
                      <h3 className="text-sm font-bold text-mv-deep-navy">{shopping.noShop ? 'Mua sắm' : shopping.lines[0]}</h3>
                      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-foreground/85">
                        {(shopping.noShop ? shopping.lines : shopping.lines.slice(1)).map((l, i) => (
                          <li key={i} className="flex gap-2">
                            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-mv-gold" />
                            {l}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {tips.length > 0 && (
                    <div>
                      <h3 className="text-sm font-bold text-mv-deep-navy">Tiền tip hướng dẫn viên và lái xe</h3>
                      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-foreground/85">
                        {tips.map((l, i) => (
                          <li key={i} className="flex gap-2">
                            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-mv-gold" />
                            {l}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </section>
            )}
            <ListBlock title="Trẻ em" items={[...kidPolicyLines(tour), ...tour.childPolicy]} />
            <ListBlock title="Lưu ý" items={tour.notes} />
            <section id="chuong-trinh-giay-to" className="scroll-mt-28 rounded-3xl border border-border bg-white p-6 md:p-8">
              <h2 className="font-display text-xl font-bold text-mv-deep-navy">{content.program.sectionTitle}</h2>
              <div className="mt-4 flex flex-col gap-4 rounded-2xl bg-gradient-to-r from-mv-ice-blue to-mv-cream p-4 sm:flex-row sm:items-center">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-mv-royal text-white shadow-md">
                  <FileText className="size-7" />
                </span>
                <p className="flex-1 text-sm leading-relaxed text-foreground/85">{content.program.sectionText}</p>
                <a
                  href={programPdfPath(tour)}
                  download
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-mv-gold px-5 py-2.5 text-sm font-bold text-mv-deep-navy shadow-sm transition-colors hover:bg-mv-gold-light"
                >
                  <Download className="size-4" /> {content.program.downloadLabel}
                </a>
              </div>
              {(tour.visaInfo || tour.passportSample || (tour.downloadForms?.length ?? 0) > 0) && (
                <div className="mt-5 grid gap-6 md:grid-cols-[1fr_auto]">
                  <div className="space-y-4">
                    {tour.visaInfo && (
                      <ul className="space-y-2 text-sm leading-relaxed text-foreground/85">
                        {tour.visaInfo
                          .split('\n')
                          .map((line) => line.trim())
                          .filter(Boolean)
                          .map((line, i) => (
                            <li key={i} className="flex gap-2">
                              <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-mv-gold" />
                              {line}
                            </li>
                          ))}
                      </ul>
                    )}
                    {(tour.downloadForms?.length ?? 0) > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {tour.downloadForms?.map((f) => (
                          <a
                            key={f.url}
                            href={f.url}
                            download={f.fileName}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-full border border-mv-primary-blue/30 bg-mv-primary-blue/5 px-4 py-2 text-sm font-semibold text-mv-primary-blue hover:bg-mv-primary-blue/10"
                          >
                            <Download className="size-4" />
                            {f.label}
                            <span className="text-xs font-normal text-muted-foreground">{f.kind === 'FORM' ? 'Word, tải về điền' : f.mime === 'application/pdf' ? 'PDF' : 'Word'}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  {tour.passportSample && (
                    <figure className="w-full max-w-[260px]">
                      <Image src={tour.passportSample.src} alt={tour.passportSample.alt} width={520} height={390} className="rounded-xl border border-border object-contain" />
                      <figcaption className="mt-1 text-center text-xs text-muted-foreground">Mẫu chụp hộ chiếu</figcaption>
                    </figure>
                  )}
                </div>
              )}
            </section>
            <ListBlock title="Điều kiện hủy, đổi" items={tour.cancellationPolicy} />

            <PageComments path={path} title={tour.name} />
          </div>

          {/* Sticky price box */}
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-3xl bg-white p-6 shadow-xl ring-1 ring-black/5">
              {from ? (
                <>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">Giá từ</p>
                  <p className="font-display text-4xl font-extrabold text-mv-offer-red tabular-nums">{formatMillions(from)}</p>
                  <p className="text-xs text-muted-foreground">mỗi người lớn</p>
                </>
              ) : (
                <p className="font-display text-2xl font-extrabold text-mv-deep-navy">Liên hệ báo giá</p>
              )}
              {next && (
                <p className="mt-4 rounded-2xl bg-mv-ice-blue px-4 py-3 text-sm text-mv-royal">
                  Ngày gần nhất: <strong>{formatDate(next).dmy}</strong>
                  {rec && repeating.length > 0 ? (
                    <span className="block text-xs">{recurrenceLabel(rec)}</span>
                  ) : (
                    upcoming.length > 1 && <span className="block text-xs">và {upcoming.length - 1} ngày khác</span>
                  )}
                </p>
              )}
              {ask && <p className="mt-3 inline-flex rounded-full bg-mv-ice-blue px-3 py-1 text-xs font-bold text-mv-royal">{quote.ask.label}</p>}
              <a href="#lich-khoi-hanh" className="mt-4 block rounded-2xl bg-mv-journey-blue py-3 text-center font-semibold text-white hover:bg-mv-royal">
                Chọn ngày khởi hành
              </a>
              <a href="#bao-gia" className="mt-2 block rounded-2xl bg-mv-offer-red py-3 text-center font-semibold text-white hover:opacity-95">
                {(request ?? quote).title}
              </a>
              {request && <p className="mt-2 text-center text-xs leading-relaxed text-foreground/75">{request.buttonNote}</p>}
              <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                <a href={`tel:${site.hotline.tel}`} className="flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-semibold text-mv-deep-navy ring-1 ring-mv-border-soft">
                  <Phone className="size-4" /> {site.hotline.display}
                </a>
                <a
                  href={site.zaloChatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-semibold text-mv-deep-navy ring-1 ring-mv-border-soft"
                >
                  <MessageCircle className="size-4" /> Zalo
                </a>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{quote.note}</p>
            </div>
          </aside>
        </div>
      </div>

      {related.length > 0 && (
        <section className="bg-white py-12 lg:py-16">
          <div className="container-mv">
            <h2 className="font-display text-2xl font-bold text-mv-deep-navy sm:text-3xl">Tour khác bạn có thể thích</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((t) => (
                <TourCard key={t.id} tour={t} popularity={tags[productTagKey(tagType, t.slug)]} />
              ))}
            </div>
          </div>
        </section>
      )}

      <GroupTourQuoteForm
        market={tour.market}
        title={(request ?? quote).title}
        text={ask ? undefined : quote.text}
        tourName={nameWithCode(tour.name, code)}
        booking={request}
        askSeats={ask}
        pickups={pickups}
      />
    </SiteChrome>
  )
}
