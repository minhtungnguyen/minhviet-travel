import type { Metadata } from 'next'
import { SiteChrome } from '@/components/site/site-chrome'
import { DealBoard } from '@/components/deals/deal-board'
import { DealCard } from '@/components/deals/deal-card'
import { DealEmpty, DealHero, DealHowTo, DealSpotlight, DealZaloBand, ExternalDealsSection, SectionTitle } from '@/components/deals/deal-sections'
import { DealSourceTabs, type DealSourceTab } from '@/components/deals/deal-source-tabs'
import { partnerKindTexts } from '@/lib/deals/partner-kind'
import { splitBySource } from '@/lib/deals/deal-source'
import { getDealBoard } from '@/lib/deals/deals-public'
import { DEALS_BASE_PATH } from '@/lib/deals/deal-config'
import { SITE_URL } from '@/constants/seo'
import { PromoSlot } from '@/components/promo/promo-slot'
import { getShareLabels } from '@/components/comments/page-share'

const TITLE = 'Ưu đãi du lịch, combo và khuyến mãi | Minh Việt Travel'
const DESCRIPTION =
  'Ưu đãi tour Minh Việt Travel (combo hè và Tết, du thuyền, tour đặt sớm, giờ chót, doanh nghiệp), ưu đãi từ nhà cung cấp và từ đối tác. Hạn chót, quyền lợi và điều kiện ghi rõ trên từng chương trình.'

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
  // Three sources: Minh Việt tours, suppliers (hãng bay, khách sạn…), partners of other trades.
  const { own, supplier, partner } = splitBySource(board.deals)
  const live = own.filter((d) => d.state !== 'ended')
  const running = live.filter((d) => d.state === 'active')
  const ended = own.filter((d) => d.state === 'ended').slice(0, 6)
  const spotlight = running.find((d) => d.isFeatured) ?? null
  const rest = spotlight ? live.filter((d) => d.key !== spotlight.key) : live
  const landing = board.landing

  const ownBlock = (
    <>
      {spotlight && <DealSpotlight item={spotlight} serverNow={serverNow} share={share} />}
      <section id="uu-dai-dang-chay" className="scroll-mt-32 bg-gradient-to-b from-white via-[#fffaf6] to-white py-14 lg:py-20">
        <div className="container-mv">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <SectionTitle eyebrow="Minh Việt Travel tổ chức" title={landing.ownTitle || 'Ưu đãi tour Minh Việt'} description={landing.ownIntro} />
          </div>
          {rest.length ? <DealBoard deals={rest} serverNow={serverNow} share={share} /> : !spotlight && <DealEmpty zaloHref={board.zaloGroupHref} />}
        </div>
      </section>
    </>
  )
  const supplierBlock = supplier.length > 0 ? <ExternalDealsSection kind="nha-cung-cap" landing={landing} deals={supplier} /> : null
  const partnerBlock = partner.length > 0 ? <ExternalDealsSection kind="doi-tac" landing={landing} deals={partner} /> : null

  // Tabs only when there is something besides the Minh Việt offers; a source with no offer gets no tab.
  const tabs: DealSourceTab[] = [
    { key: 'all', label: landing.tabAllLabel || 'Tất cả ưu đãi', count: live.length + supplier.length + partner.length },
    { key: 'own', label: landing.ownTitle || 'Ưu đãi tour Minh Việt', count: live.length },
    ...(supplier.length ? [{ key: 'supplier' as const, label: partnerKindTexts(landing, 'nha-cung-cap').title, count: supplier.length }] : []),
    ...(partner.length ? [{ key: 'partner' as const, label: partnerKindTexts(landing, 'doi-tac').title, count: partner.length }] : []),
  ]

  return (
    <SiteChrome>
      <DealHero landing={landing} zaloHref={board.zaloGroupHref} activeCount={running.length} nearestEnd={running.map((d) => d.deal.endsAt).sort()[0] ?? null} />
      <PromoSlot placement="SERVICE_TOP" path="/uu-dai" />

      {supplierBlock || partnerBlock ? (
        <DealSourceTabs tabs={tabs} sections={{ own: ownBlock, supplier: supplierBlock, partner: partnerBlock }} />
      ) : (
        ownBlock
      )}

      <DealZaloBand landing={landing} zaloHref={board.zaloGroupHref} />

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
