import Link from 'next/link'
import type { Metadata } from 'next'
import { SiteChrome } from '@/components/site/site-chrome'
import { GroupTourQuoteForm } from '@/components/group-tours/group-tour-quote-form'
import { TourCompareTable } from '@/components/group-tours/tour-compare-table'
import { GROUP_TOUR_CMS_KEY } from '@/components/group-tours/group-tour-pages'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getGroupTours } from '@/lib/group-tours/repository'
import { mvTourCode, nameWithCode } from '@/lib/group-tours/tour-code'
import { buildComparison } from '@/lib/group-tours/compare'
import { COMPARE_MIN } from '@/lib/group-tours/compare-links'
import { GROUP_TOUR_PATHS, todayInVietnam } from '@/lib/group-tours/derive'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'

/** The compare page is a tool, not content: keep it out of search results. */
export const compareMetadata: Metadata = {
  title: 'So sánh tour | Minh Việt Travel',
  robots: { index: false, follow: true },
}

/**
 * Free "So sánh" page (bước D1): any 2–4 published tours the visitor ticked
 * on the listing, side by side, then one form that says which tours they are
 * weighing up.
 */
export async function GroupTourComparePage({ market, slugs }: { market: GroupTourMarket; slugs: string[] }) {
  const [{ tours }, content] = await Promise.all([getGroupTours(market), getCmsPageContent(GROUP_TOUR_CMS_KEY[market])])
  const picked = slugs.map((slug) => tours.find((t) => t.slug === slug)).filter((t): t is NonNullable<typeof t> => Boolean(t))
  const listPath = GROUP_TOUR_PATHS[market]
  const comparison = picked.length >= COMPARE_MIN ? buildComparison(picked, todayInVietnam()) : null

  return (
    <SiteChrome>
      <div className="bg-gradient-to-b from-mv-ice-blue to-mv-warm-white">
        <div className="container-mv pt-36 pb-12 lg:pt-56">
          <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
            <Link href="/" className="hover:text-mv-journey-blue">
              Trang chủ
            </Link>{' '}
            /{' '}
            <Link href={listPath} className="hover:text-mv-journey-blue">
              {content.hero.eyebrow}
            </Link>{' '}
            / <span className="text-mv-deep-navy">So sánh tour</span>
          </nav>
          <h1 className="mt-3 font-display text-3xl leading-tight font-extrabold text-mv-deep-navy sm:text-4xl">So sánh {picked.length || ''} tour</h1>
          <p className="mt-2 max-w-2xl text-sm text-foreground/75">
            Xem nhanh tour nào khác ở giá, khách sạn, bữa ăn, điểm tham quan, mua sắm và chi phí ngoài giá. Thông tin chưa có ghi rõ là &ldquo;Chưa có thông
            tin&rdquo;, Minh Việt sẽ báo khi bạn hỏi.
          </p>
          <div className="mt-6">
            {comparison ? (
              <TourCompareTable comparison={comparison} place="compare_page" />
            ) : (
              <div className="rounded-3xl border border-dashed border-mv-border-soft bg-white p-10 text-center">
                <p className="font-display text-xl font-bold text-mv-deep-navy">Chọn ít nhất 2 tour để so sánh</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Ở trang danh sách, tick &ldquo;{content.compare.label}&rdquo; dưới mỗi tour (tối đa 4 tour).</p>
                <Link href={listPath} className="mt-5 inline-block rounded-full bg-mv-journey-blue px-5 py-2.5 text-sm font-semibold text-white">
                  Về danh sách tour
                </Link>
              </div>
            )}
          </div>
          {comparison && (
            <Link href={listPath} className="mt-6 inline-block text-sm font-semibold text-mv-journey-blue underline">
              Chọn tour khác để so sánh
            </Link>
          )}
        </div>
      </div>
      <GroupTourQuoteForm
        market={market}
        title={content.quote.title}
        text={content.quote.text}
        tourName={picked.length ? `So sánh: ${picked.map((t) => nameWithCode(t.name, mvTourCode(t))).join(' / ')}` : undefined}
      />
    </SiteChrome>
  )
}
