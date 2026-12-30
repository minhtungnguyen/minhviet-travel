import Link from 'next/link'
import { ArrowRight, CalendarDays } from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { SectionHeading } from '@/components/homepage/section-heading'
import { MarketTabs } from '@/components/group-tours/market-tabs'
import { TourCard } from '@/components/group-tours/tour-card'
import { GROUP_TOUR_CMS_KEY } from '@/components/group-tours/group-tour-pages'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getHomepageTourCards } from '@/lib/group-tours/homepage-tours'
import { buildFilterOptions, GROUP_TOUR_PATHS } from '@/lib/group-tours/derive'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'

const SECTION_ID: Record<GroupTourMarket, string> = {
  INTERNATIONAL: 'tour-ghep-quoc-te',
  DOMESTIC: 'tour-ghep-trong-nuoc',
}

/** "Nổi bật" on every card marks nothing: only the first tours (Admin order) carry it here. */
const FEATURED_BADGES = 2

const loadMarket = async (market: GroupTourMarket) => {
  const [content, cards] = await Promise.all([getCmsPageContent(GROUP_TOUR_CMS_KEY[market]), getHomepageTourCards(market)])
  return { market, home: content.homeSection, cards }
}
type MarketData = Awaited<ReturnType<typeof loadMarket>>

/**
 * One homepage block for both markets, with a button for each. Tours come
 * from /admin/tour-ghep (or the AI Import); button names (eyebrow) and
 * headings from Admin → Nội dung trang → Tour ghép ... → Khối trên trang
 * chủ. International opens first unless it has no tour.
 */
export async function GroupToursSection() {
  const [intl, domestic] = await Promise.all([loadMarket('INTERNATIONAL'), loadMarket('DOMESTIC')])
  return (
    <section id="tour-ghep" className="section-py-lg scroll-mt-20 bg-gradient-to-b from-mv-ice-blue/70 to-white">
      <div className="container-mv">
        <MarketTabs
          initial={intl.cards.length === 0 && domestic.cards.length > 0 ? 'DOMESTIC' : 'INTERNATIONAL'}
          tabs={[intl, domestic].map((d) => ({ market: d.market, id: SECTION_ID[d.market], label: d.home.eyebrow, panel: <MarketPanel {...d} /> }))}
        />
      </div>
    </section>
  )
}

function MarketPanel({ market, home, cards }: MarketData) {
  const months = buildFilterOptions(cards).months.slice(0, 6)
  const path = GROUP_TOUR_PATHS[market]

  return (
    <>
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <SectionHeading title={home.title} description={home.description} className="max-w-2xl" />
        {cards.length > 0 && (
          <Link
            href={path}
            className="hidden shrink-0 items-center gap-2 rounded-full bg-mv-journey-blue px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-mv-royal md:inline-flex"
          >
            {home.ctaLabel} <ArrowRight className="size-4" />
          </Link>
        )}
      </div>

      {cards.length > 0 ? (
        <>
          {months.length > 1 && (
            <div className="mt-6 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {months.map((m) => (
                <Link
                  key={m.value}
                  href={`${path}?month=${m.value}#danh-sach`}
                  className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-mv-deep-navy shadow-sm ring-1 ring-mv-border-soft hover:ring-mv-journey-blue"
                >
                  <CalendarDays className="size-4 text-mv-gold-deep" /> {m.label}
                </Link>
              ))}
            </div>
          )}
          <div className="-mx-5 mt-6 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
            {cards.map((tour, i) => (
              <TourCard key={tour.id} tour={tour} showFeatured={i < FEATURED_BADGES} className="w-[82vw] max-w-sm shrink-0 snap-start sm:w-auto sm:max-w-none" />
            ))}
          </div>
          <div className="mt-4 flex justify-center md:hidden">
            <Link href={path} className="inline-flex items-center gap-2 rounded-full bg-mv-journey-blue px-5 py-2.5 text-sm font-semibold text-white shadow-md">
              {home.ctaLabel} <ArrowRight className="size-4" />
            </Link>
          </div>
        </>
        ) : (
          <div className="relative mt-8 isolate overflow-hidden rounded-3xl bg-mv-deep-navy">
            <Image src={home.image.src} alt={home.image.alt} fill sizes="(min-width: 1280px) 1200px, 100vw" className="-z-10 object-cover" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-mv-deep-navy/85 via-mv-deep-navy/50 to-transparent" aria-hidden />
            <div className="flex min-h-64 max-w-xl flex-col justify-center gap-3 p-8 sm:min-h-80 sm:p-12">
              <p className="font-display text-2xl font-extrabold text-white sm:text-3xl">{home.emptyTitle}</p>
              <p className="text-white/90">{home.emptyText}</p>
              <Link href={`${path}#bao-gia`} className="mt-2 w-fit rounded-full bg-mv-gold px-6 py-3 font-semibold text-mv-deep-navy shadow-md hover:bg-mv-gold-light">
                Nhận lịch khởi hành
              </Link>
            </div>
          </div>
        )}
    </>
  )
}
