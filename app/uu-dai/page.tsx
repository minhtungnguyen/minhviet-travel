import type { Metadata } from 'next'
import { SiteChrome } from '@/components/site/site-chrome'
import { DealBoard } from '@/components/deals/deal-board'
import { DealCard } from '@/components/deals/deal-card'
import { DealEmpty, DealHero, DealHowTo, DealSourceNav, DealSpotlight, DealZaloBand, PartnerDealsSection, SectionTitle } from '@/components/deals/deal-sections'
import { splitBySource } from '@/lib/deals/deal-source'
import { getDealBoard } from '@/lib/deals/deals-public'
import { DEALS_BASE_PATH } from '@/lib/deals/deal-config'
import { SITE_URL } from '@/constants/seo'
import { PromoSlot } from '@/components/promo/promo-slot'
import { getShareLabels } from '@/components/comments/page-share'

const TITLE = 'Ưu đãi du lịch, combo và khuyến mãi | Minh Việt Travel'
const DESCRIPTION =
  'Ưu đãi tour Minh Việt Travel (combo hè và Tết, du thuyền, tour đặt sớm, giờ chót, doanh nghiệp) và ưu đãi từ đối tác. Hạn chót, quyền lợi và điều kiện ghi rõ trên từng chương trình.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: DEALS_BASE_PATH },
  openGraph: { title: TITLE, description: DESCRIPTION, url: `${SITE_URL}${DEALS_BASE_PATH}`, locale: 'vi_VN', type: 'website', images: [{ url: '/images/combo/phu-quoc-sunset.jpg' }] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
}

/**
 * Re-read at most every 5 minutes, so a deal whose deadline passed moves to
 * "Đã kết thúc" on its own. Admin saves revalidate the page immediately.
 */
export const revalidate = 300

/**
 * Ưu đãi board. Every promotion is a Content Hub article in the `uu-dai`
 * category with a `deal` sticker; page texts and the Zalo group link are
 * the category's landing settings. All of it is edited in Admin → Ưu đãi.
 * See docs/deals/UU-DAI.md.
 */
export default async function DealsPage() {
  const [board, share] = await Promise.all([getDealBoard(), getShareLabels()])
  const serverNow = new Date().toISOString()
  // Brief item 14: Minh Việt tour offers and partner offers are two separate blocks.
  const { own, partner } = splitBySource(board.deals)
  const live = own.filter((d) => d.state !== 'ended')
  const running = live.filter((d) => d.state === 'active')
  const ended = own.filter((d) => d.state === 'ended').slice(0, 6)
  const spotlight = running.find((d) => d.isFeatured) ?? null
  const rest = spotlight ? live.filter((d) => d.key !== spotlight.key) : live

  return (
    <SiteChrome>
      <DealHero landing={board.landing} zaloHref={board.zaloGroupHref} activeCount={running.length} nearestEnd={running.map((d) => d.deal.endsAt).sort()[0] ?? null} />
      <PromoSlot placement="SERVICE_TOP" path="/uu-dai" />

      {partner.length > 0 && <DealSourceNav landing={board.landing} ownCount={live.length} partnerCount={partner.length} />}

      {spotlight && <DealSpotlight item={spotlight} serverNow={serverNow} share={share} />}

      <section id="uu-dai-dang-chay" className="scroll-mt-32 bg-gradient-to-b from-white via-[#fffaf6] to-white py-14 lg:py-20">
        <div className="container-mv">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <SectionTitle eyebrow="Minh Việt Travel tổ chức" title={board.landing.ownTitle || 'Ưu đãi tour Minh Việt'} description={board.landing.ownIntro} />
          </div>
          {rest.length ? <DealBoard deals={rest} serverNow={serverNow} share={share} /> : !spotlight && <DealEmpty zaloHref={board.zaloGroupHref} />}
        </div>
      </section>

      {partner.length > 0 && <PartnerDealsSection landing={board.landing} deals={partner} />}

      <DealZaloBand landing={board.landing} zaloHref={board.zaloGroupHref} />

      <DealHowTo />

      {ended.length > 0 && (
        <section className="bg-slate-50/70 py-14 lg:py-16">
          <div className="container-mv">
            <SectionTitle eyebrow="Đã kết thúc" title="Chương trình đã kết thúc" description="Lưu lại để bạn tham khảo. Vào nhóm Zalo để không bỏ lỡ đợt sau." />
            <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {ended.map((item) => (
                <DealCard key={item.key} item={item} serverNow={serverNow} share={share} />
              ))}
            </div>
          </div>
        </section>
      )}
    </SiteChrome>
  )
}
