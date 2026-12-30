import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, MessageCircle } from 'lucide-react'
import { DealBadge } from '@/components/deals/deal-card'
import { DealCountdown } from '@/components/deals/deal-countdown'
import { SectionHeading } from '@/components/homepage/section-heading'
import { getHomepageContent } from '@/lib/cms/client'
import { DEALS_BASE_PATH } from '@/lib/deals/deal-config'
import { formatDealDate } from '@/lib/deals/deal-status'
import { getDealBoard, type PublicDeal } from '@/lib/deals/deals-public'
import { HOMEPAGE_DEAL_LIMIT, pickHomepageDeals } from '@/lib/deals/homepage-deals'
import { cn } from '@/lib/utils'

/**
 * Running offers from Admin → Ưu đãi, right after the service grid. Ended
 * offers leave on their own; the section hides while fewer than `minDeals`
 * offers run (Admin → Trang chủ → Ưu đãi) and returns when there are enough.
 * With fewer than three offers the Zalo deals group takes the free place,
 * so the row never looks half empty. Headings: Trang chủ → Ưu đãi.
 */
export async function DealsSection() {
  const [{ deals: texts }, board] = await Promise.all([getHomepageContent(), getDealBoard()])
  const items = texts.show && !board.usingSamples ? pickHomepageDeals(board.deals, texts.minDeals) : []
  if (items.length === 0) return null

  const serverNow = new Date().toISOString()
  const withZalo = items.length < HOMEPAGE_DEAL_LIMIT

  return (
    <section id="uu-dai" className="section-py-md scroll-mt-20 border-t border-border bg-gradient-to-b from-mv-cream to-white">
      <div className="container-mv">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <SectionHeading eyebrow={texts.eyebrow} title={texts.title} description={texts.description} className="max-w-2xl" />
          <Link
            href={DEALS_BASE_PATH}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-mv-journey-blue px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-mv-royal md:self-auto"
          >
            {texts.ctaLabel} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <div
          className="-mx-5 mt-7 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => (
            <HomeDealCard key={item.key} item={item} serverNow={serverNow} alone={items.length === 1} />
          ))}
          {withZalo && (
            <a
              href={board.zaloGroupHref}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex w-[80vw] max-w-sm shrink-0 snap-start flex-col justify-between gap-6 rounded-2xl bg-gradient-mv-brand p-6 text-white shadow-soft md:w-auto md:max-w-none md:shrink"
            >
              <span className="grid size-12 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                <MessageCircle className="size-6" aria-hidden />
              </span>
              <span>
                <span className="block font-display text-xl font-bold leading-snug">{texts.zaloTitle}</span>
                <span className="mt-2 block text-sm leading-relaxed text-white/90">{texts.zaloText}</span>
              </span>
              <span className="inline-flex items-center gap-2 self-start rounded-full bg-white px-5 py-2.5 text-sm font-bold text-mv-royal-deep">
                {texts.zaloCtaLabel} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </a>
          )}
        </div>
      </div>
    </section>
  )
}

/** `alone`: the only running offer takes two columns, photo beside the text. */
function HomeDealCard({ item, serverNow, alone }: { item: PublicDeal; serverNow: string; alone: boolean }) {
  const { deal } = item
  return (
    <article
      className={cn(
        'group relative flex w-[80vw] max-w-sm shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-white shadow-soft ring-1 ring-mv-border-soft transition-shadow hover:shadow-soft-lg md:w-auto md:max-w-none md:shrink',
        alone && 'md:col-span-2 md:flex-row',
      )}
    >
      <div className={cn('relative aspect-[16/9] overflow-hidden bg-mv-royal-deep', alone && 'md:aspect-auto md:min-h-72 md:w-3/5 md:shrink-0')}>
        {deal.partner ? (
          <>
            {/* Supplier banners carry text: shown whole over a blurred copy, never cropped. */}
            <Image src={item.image.src} alt="" aria-hidden fill sizes="200px" className="scale-125 object-cover opacity-60 blur-xl" />
            <Image src={item.image.src} alt={item.image.alt} fill sizes="(min-width: 768px) 33vw, 80vw" className="object-contain" />
          </>
        ) : (
          <Image src={item.image.src} alt={item.image.alt} fill sizes="(min-width: 768px) 33vw, 80vw" className="object-cover transition duration-700 group-hover:scale-105" />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <DealBadge deal={deal} className="rounded-lg px-2.5 py-1.5 text-sm shadow-none" />
          <span className="text-sm font-semibold text-mv-slate">{deal.partner?.name ?? 'Minh Việt Travel'}</span>
        </div>
        <h3 className="line-clamp-2 font-display text-lg font-bold leading-snug text-mv-deep-navy">
          <Link href={item.href} className="after:absolute after:inset-0 hover:text-mv-journey-blue">
            {item.title}
          </Link>
        </h3>
        <DealCountdown target={deal.endsAt} serverNow={serverNow} size="sm" label={`Hạn chót ${formatDealDate(deal.endsAt)}`} className="mt-auto pt-1" />
      </div>
    </article>
  )
}
