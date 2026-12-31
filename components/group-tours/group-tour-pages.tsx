import Link from 'next/link'
import { shareImage } from '@/lib/media/optimized-image'
import { getPublicProductTags } from '@/lib/product-tags/public'
import { FaqSideRails } from '@/components/promo/faq-side-rails'
import { CalendarCheck2, Headset, ReceiptText, ShieldCheck } from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { SiteChrome } from '@/components/site/site-chrome'
import { GroupTourListing } from '@/components/group-tours/group-tour-listing'
import { GroupTourQuoteForm } from '@/components/group-tours/group-tour-quote-form'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getGroupTours } from '@/lib/group-tours/repository'
import { GROUP_TOUR_PATHS, todayInVietnam, toCardModel } from '@/lib/group-tours/derive'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'
import { SITE_URL } from '@/constants/seo'
import { getSiteMenu } from '@/lib/site-menu/get-site-menu'
import { menuParentOf } from '@/lib/site-menu/menu-breadcrumb'

export const GROUP_TOUR_CMS_KEY = {
  INTERNATIONAL: 'tour-ghep-quoc-te',
  DOMESTIC: 'tour-ghep-trong-nuoc',
} as const satisfies Record<GroupTourMarket, string>

const BENEFIT_ICONS = [CalendarCheck2, ReceiptText, Headset, ShieldCheck]

export async function groupTourListingMetadata(market: GroupTourMarket) {
  const { seo } = await getCmsPageContent(GROUP_TOUR_CMS_KEY[market])
  const path = GROUP_TOUR_PATHS[market]
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: path },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `${SITE_URL}${path}`,
      images: [{ url: shareImage(seo.ogImage) }],
      locale: 'vi_VN',
      type: 'website' as const,
    },
  }
}

export async function GroupTourListingPage({ market }: { market: GroupTourMarket }) {
  const [content, data, menu, tags] = await Promise.all([getCmsPageContent(GROUP_TOUR_CMS_KEY[market]), getGroupTours(market), getSiteMenu(), getPublicProductTags()])
  // Middle breadcrumb level ("Tour") comes from the header menu (brief mục 16).
  const parent = menuParentOf(menu, GROUP_TOUR_PATHS[market])
  const today = todayInVietnam()
  const cards = data.tours.map((tour) => toCardModel(tour, today, content.gifts, content.pickup, content.quote.ask.label))
  const { hero } = content
  const otherMarket: GroupTourMarket = market === 'INTERNATIONAL' ? 'DOMESTIC' : 'INTERNATIONAL'
  const countries = new Set(cards.flatMap((c) => c.countries)).size
  const dates = cards.reduce((sum, c) => sum + c.departures.length, 0)
  const daily = cards.filter((c) => c.recurrence?.label === 'Khởi hành hàng ngày').length
  const weekly = cards.filter((c) => c.recurrence && c.recurrence.label !== 'Khởi hành hàng ngày').length

  return (
    <SiteChrome>
      {/* Hero: photo collage + headline */}
      <section className="relative overflow-hidden bg-gradient-to-br from-mv-ice-blue via-white to-mv-cream">
        <div className="container-mv grid items-center gap-10 pt-36 pb-10 lg:grid-cols-[1.05fr_1fr] lg:pt-60 lg:pb-16">
          <div>
            <nav aria-label="Breadcrumb" className="mb-5 text-xs text-muted-foreground">
              <Link href="/" className="hover:text-mv-journey-blue">
                Trang chủ
              </Link>{' '}
              /{' '}
              {parent && (
                <>
                  <Link href={parent.href} className="hover:text-mv-journey-blue">
                    {parent.label}
                  </Link>{' '}
                  /{' '}
                </>
              )}
              <span className="text-mv-deep-navy">{hero.eyebrow}</span>
            </nav>
            <p className="eyebrow text-[11px] font-semibold text-mv-gold-deep">{hero.eyebrow}</p>
            <h1 className="mt-3 font-display text-4xl leading-[1.08] font-extrabold text-mv-deep-navy sm:text-5xl lg:text-6xl">
              {hero.title} <span className="text-mv-journey-blue">{hero.accent}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-foreground/80 sm:text-lg">{hero.description}</p>
            {cards.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-3 text-sm">
                <li className="rounded-2xl bg-white px-4 py-2.5 font-semibold text-mv-deep-navy shadow-sm ring-1 ring-black/5">{cards.length} tour</li>
                {countries > 0 && (
                  <li className="rounded-2xl bg-white px-4 py-2.5 font-semibold text-mv-deep-navy shadow-sm ring-1 ring-black/5">
                    {countries} {market === 'INTERNATIONAL' ? 'quốc gia, vùng' : 'điểm đến'}
                  </li>
                )}
                {daily > 0 && (
                  <li className="rounded-2xl bg-white px-4 py-2.5 font-semibold text-mv-deep-navy shadow-sm ring-1 ring-black/5">{daily} tour đi hàng ngày</li>
                )}
                {weekly > 0 && (
                  <li className="rounded-2xl bg-white px-4 py-2.5 font-semibold text-mv-deep-navy shadow-sm ring-1 ring-black/5">{weekly} tour đi hàng tuần</li>
                )}
                {dates > 0 && (
                  <li className="rounded-2xl bg-white px-4 py-2.5 font-semibold text-mv-deep-navy shadow-sm ring-1 ring-black/5">{dates} ngày khởi hành</li>
                )}
              </ul>
            )}
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#danh-sach" className="rounded-full bg-mv-journey-blue px-6 py-3 font-semibold text-white shadow-md hover:bg-mv-royal">
                Xem lịch khởi hành
              </a>
              <a href="#bao-gia" className="rounded-full bg-white px-6 py-3 font-semibold text-mv-deep-navy ring-1 ring-mv-border-soft hover:ring-mv-journey-blue">
                Nhận tư vấn
              </a>
            </div>
          </div>
          <div className="grid h-[320px] grid-cols-3 grid-rows-2 gap-3 sm:h-[420px]">
            {hero.images.slice(0, 4).map((img, i) => (
              <div
                key={img.src}
                className={
                  i === 0
                    ? 'relative col-span-2 row-span-2 overflow-hidden rounded-3xl shadow-xl'
                    : i === 3
                      ? 'relative hidden overflow-hidden rounded-3xl shadow-lg'
                      : 'relative overflow-hidden rounded-3xl shadow-lg'
                }
              >
                <Image src={img.src} alt={img.alt} fill priority={i === 0} sizes="(min-width: 1024px) 30vw, 60vw" className="object-cover" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="danh-sach" className="scroll-mt-24 bg-mv-warm-white py-10 lg:py-14">
        <div className="container-mv">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-mv-deep-navy sm:text-3xl">{content.listing.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{content.listing.description}</p>
          </div>
          <GroupTourListing
            tours={cards}
            searchPlaceholder={hero.searchPlaceholder}
            emptyTitle={content.listing.emptyTitle}
            emptyText={content.listing.emptyText}
            tags={tags}
            compareText={content.compare}
            pickupText={content.pickup}
          />
        </div>
      </section>

      {content.benefits.length > 0 && (
        <section className="bg-white py-12 lg:py-16">
          <div className="container-mv grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {content.benefits.map((b, i) => {
              const Icon = BENEFIT_ICONS[i % BENEFIT_ICONS.length]
              return (
                <div key={b.title} className="rounded-3xl bg-gradient-to-br from-mv-ice-blue to-white p-6 ring-1 ring-mv-border-soft">
                  <Icon className="size-8 text-mv-journey-blue" />
                  <p className="mt-4 font-display text-lg font-bold text-mv-deep-navy">{b.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/75">{b.text}</p>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {content.faq.length > 0 && (
        <section className="bg-mv-warm-white py-12 lg:py-16">
          <div className="container-mv max-w-3xl">
            <h2 className="font-display text-2xl font-bold text-mv-deep-navy sm:text-3xl">Hỏi đáp</h2>
            <FaqSideRails path={GROUP_TOUR_PATHS[market]} className="mt-6">
            <div className="divide-y divide-mv-border-soft rounded-3xl bg-white px-6 ring-1 ring-black/5">
              {content.faq.map((f) => (
                <details key={f.question} className="group py-4">
                  <summary className="cursor-pointer list-none font-semibold text-mv-deep-navy marker:hidden">
                    <span className="mr-2 text-mv-journey-blue group-open:rotate-45">+</span>
                    {f.question}
                  </summary>
                  <p className="mt-2 pl-5 text-sm leading-relaxed text-foreground/80">{f.answer}</p>
                </details>
              ))}
            </div>
            </FaqSideRails>
            <p className="mt-6 text-center text-sm">
              <Link href={GROUP_TOUR_PATHS[otherMarket]} className="font-semibold text-mv-journey-blue underline">
                {otherMarket === 'DOMESTIC' ? 'Xem tour ghép trong nước' : 'Xem tour ghép quốc tế'}
              </Link>
            </p>
          </div>
        </section>
      )}

      <GroupTourQuoteForm market={market} title={content.quote.title} />
    </SiteChrome>
  )
}
