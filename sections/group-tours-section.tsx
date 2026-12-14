import Link from 'next/link'
import { ArrowRight, CalendarDays } from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { SectionHeading } from '@/components/homepage/section-heading'
import { TourCard } from '@/components/group-tours/tour-card'
import { GROUP_TOUR_CMS_KEY } from '@/components/group-tours/group-tour-pages'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getGroupTours } from '@/lib/group-tours/repository'
import { buildFilterOptions, GROUP_TOUR_PATHS, hasDates, sortTours, todayInVietnam, toCardModel } from '@/lib/group-tours/derive'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'
import { cn } from '@/lib/utils'

const SECTION_ID: Record<GroupTourMarket, string> = {
  INTERNATIONAL: 'tour-ghep-quoc-te',
  DOMESTIC: 'tour-ghep-trong-nuoc',
}

/**
 * One homepage section per market. Tours come from /admin/tour-ghep (or
 * the AI Import), headings from Admin → Nội dung trang → Tour ghép ...;
 * a tour lands in the right section by its `market`.
 */
export async function GroupToursSection({ market }: { market: GroupTourMarket }) {
  const [content, data] = await Promise.all([getCmsPageContent(GROUP_TOUR_CMS_KEY[market]), getGroupTours(market)])
  const today = todayInVietnam()
  const cards = sortTours(
    data.tours.map((t) => toCardModel(t, today, content.gifts)).filter((t) => hasDates(t) || t.isFeatured),
    'goi-y',
  ).slice(0, 8)
  const months = buildFilterOptions(cards).months.slice(0, 6)
  const path = GROUP_TOUR_PATHS[market]
  const home = content.homeSection
  const intl = market === 'INTERNATIONAL'

  return (
    <section
      id={SECTION_ID[market]}
      className={cn('section-py-lg scroll-mt-20', intl ? 'bg-gradient-to-b from-mv-ice-blue/70 to-white' : 'bg-gradient-to-b from-emerald-50/70 to-white')}
    >
      <div className="container-mv">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <SectionHeading eyebrow={home.eyebrow} title={home.title} description={home.description} className="max-w-2xl" />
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
            <div className="-mx-4 mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
              {cards.map((tour) => (
                <TourCard key={tour.id} tour={tour} className="w-[82vw] max-w-sm shrink-0 snap-start sm:w-auto sm:max-w-none" />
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
      </div>
    </section>
  )
}
