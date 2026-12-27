import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import Image from 'next/image'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { CalendarClock, CheckCircle2, ChevronLeft, ExternalLink, Gift, Handshake, MessageCircle, Phone, Info, Ticket, Users } from 'lucide-react'
import { PartnerDealCard, PartnerLogo, PartnerSegmentChip } from '@/components/deals/partner-deal'
import { SiteChrome } from '@/components/site/site-chrome'
import { ArticleBody } from '@/components/content/article-body'
import { DealBadge, DealCard, GroupChip, SampleRibbon } from '@/components/deals/deal-card'
import { DealCountdown } from '@/components/deals/deal-countdown'
import { external } from '@/components/deals/deal-sections'
import { getDealBoard, getPublicDeal } from '@/lib/deals/deals-public'
import { DEALS_BASE_PATH, DEAL_HOTLINE_DISPLAY, DEAL_HOTLINE_TEL, dealPath } from '@/lib/deals/deal-config'
import { formatDealDate } from '@/lib/deals/deal-status'
import { partnerKind, partnerKindTexts } from '@/lib/deals/partner-kind'
import { SITE_URL } from '@/constants/seo'
import { DealJsonLd } from '@/components/seo/page-entity-json-ld'
import { cn } from '@/lib/utils'
import { TrackViewItem } from '@/components/analytics/track-view-item'
import { PageShare, getShareLabels } from '@/components/comments/page-share'

type Params = Promise<{ slug: string }>

export const revalidate = 300

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params
  const item = await getPublicDeal(slug)
  if (!item) return { title: 'Không tìm thấy ưu đãi | Minh Việt Travel', robots: { index: false, follow: true } }
  const path = dealPath(item.slug)
  return {
    title: item.seo.title,
    description: item.seo.description,
    alternates: { canonical: path },
    robots: item.seo.isIndexed && item.state !== 'ended' ? undefined : { index: false, follow: true },
    openGraph: { title: item.seo.title, description: item.seo.description, url: `${SITE_URL}${path}`, locale: 'vi_VN', type: 'article', siteName: 'Minh Việt Travel', images: [{ url: shareImage(item.image.src), alt: item.image.alt }] },
    twitter: { card: 'summary_large_image', title: item.seo.title, description: item.seo.description, images: [shareImage(item.image.src)] },
  }
}

export default async function DealDetailPage({ params }: { params: Params }) {
  const { slug } = await params
  const item = await getPublicDeal(slug)
  if (!item) notFound()
  if (item.slug !== slug) permanentRedirect(dealPath(item.slug))

  const { deal } = item
  const serverNow = new Date().toISOString()
  const ended = item.state === 'ended'
  const upcoming = item.state === 'upcoming'
  const [board, share] = await Promise.all([getDealBoard(), getShareLabels()])
  const path = dealPath(item.slug)
  const shareText = item.excerpt || undefined
  const partner = deal.partner
  const kind = partner ? partnerKind(partner) : null
  const kindTexts = kind ? partnerKindTexts(board.landing, kind) : null
  // "More" stays within the same source: supplier offers next to supplier offers, partner next to partner.
  const more = board.deals
    .filter((d) => d.key !== item.key && d.state !== 'ended' && d.source === item.source && (!kind || (d.deal.partner && partnerKind(d.deal.partner) === kind)))
    .slice(0, 3)

  return (
    <SiteChrome>
      <TrackViewItem contentType="deal" itemId={item.slug} itemName={item.title} itemCategory={item.source} />
      <DealJsonLd
        path={path}
        title={item.seo.title}
        headline={item.title}
        description={item.seo.description}
        image={item.image.src}
        publishedAt={item.publishedAt}
        sectionName="Ưu đãi"
        sectionPath={DEALS_BASE_PATH}
      />
      <section className="relative overflow-hidden bg-gradient-to-b from-[#fff1e8] to-white pb-10 pt-28 lg:pt-48">
        <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 size-[480px] rounded-full bg-[radial-gradient(circle,rgb(255_190_120/0.5),transparent_65%)]" />
        <div className="container-mv relative">
          <Link href={DEALS_BASE_PATH} className="inline-flex items-center gap-1 text-sm font-semibold text-[#c2410c] hover:underline">
            <ChevronLeft className="size-4" aria-hidden />
            Tất cả ưu đãi
          </Link>

          <div className="mt-6 grid gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-12">
            <div className="relative aspect-[16/10] overflow-hidden rounded-[2rem] shadow-xl ring-4 ring-white">
              {partner ? (
                // Partner vouchers carry text: show them whole on a blurred copy instead of cropping.
                <>
                  <Image src={item.image.src} alt="" aria-hidden fill sizes="(min-width: 1024px) 58vw, 100vw" className="scale-125 object-cover opacity-60 blur-2xl saturate-150" />
                  <div className="absolute inset-x-4 bottom-4 top-16 sm:inset-x-8 sm:bottom-8">
                    <Image src={item.image.src} alt={item.image.alt} fill priority sizes="(min-width: 1024px) 52vw, 92vw" className={cn('object-contain drop-shadow-[0_20px_28px_rgb(7_29_58/0.45)]', ended && 'grayscale-[0.6]')} />
                  </div>
                </>
              ) : (
                <Image src={item.image.src} alt={item.image.alt} fill priority sizes="(min-width: 1024px) 58vw, 100vw" className={ended ? 'object-cover grayscale-[0.6]' : 'object-cover'} />
              )}
              <div className="absolute left-5 top-5">
                <DealBadge deal={deal} className="text-2xl" />
              </div>
              <div className="absolute right-5 top-5 flex flex-col items-end gap-2">
                {deal.isSample && <SampleRibbon />}
                {ended && <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold uppercase text-slate-700">Đã kết thúc</span>}
              </div>
            </div>

            <div className="flex flex-col gap-5">
              {partner ? (
                <div className="flex items-center gap-3 rounded-2xl bg-white/80 p-3 ring-1 ring-[#dbe7f5]">
                  <PartnerLogo partner={partner} className="size-14" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-mv-brand-blue">{kindTexts?.cardLabel}</p>
                    <p className="font-display text-lg font-bold text-mv-deep-navy">{partner.name}</p>
                  </div>
                  <PartnerSegmentChip segment={partner.segment} className="ml-auto hidden sm:inline-flex" />
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <GroupChip deal={deal} />
                </div>
              )}
              <h1 className="font-display text-3xl font-extrabold leading-tight text-mv-deep-navy sm:text-4xl">{item.title}</h1>
              {item.excerpt && <p className="text-lg leading-relaxed text-mv-slate">{item.excerpt}</p>}

              <div className="rounded-3xl bg-white p-5 shadow-[0_18px_40px_-26px_rgb(217_45_32/0.45)] ring-1 ring-[#ffe1d6]">
                {ended ? (
                  <p className="font-semibold text-slate-600">Chương trình đã kết thúc ngày {formatDealDate(deal.endsAt)}.</p>
                ) : upcoming && deal.startsAt ? (
                  <DealCountdown target={deal.startsAt} serverNow={serverNow} size="lg" label={`Mở ngày ${formatDealDate(deal.startsAt)}, còn`} />
                ) : (
                  <DealCountdown target={deal.endsAt} serverNow={serverNow} size="lg" label={`Hạn chót ${formatDealDate(deal.endsAt)}, còn`} />
                )}
                <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                  {partner && (
                    <div className="flex gap-2 sm:col-span-2">
                      <Users className="mt-0.5 size-4 shrink-0 text-[#0f9488]" aria-hidden />
                      <div>
                        <dt className="text-mv-slate">Đối tượng áp dụng</dt>
                        <dd className="font-semibold text-mv-deep-navy">{partner.audience}</dd>
                      </div>
                    </div>
                  )}
                  {deal.travelPeriod && (
                    <div className="flex gap-2">
                      <CalendarClock className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" aria-hidden />
                      <div>
                        <dt className="text-mv-slate">Thời gian áp dụng</dt>
                        <dd className="font-semibold text-mv-deep-navy">{deal.travelPeriod}</dd>
                      </div>
                    </div>
                  )}
                  {deal.priceNote && (
                    <div className="flex gap-2">
                      <Ticket className="mt-0.5 size-4 shrink-0 text-[#e8630a]" aria-hidden />
                      <div>
                        <dt className="text-mv-slate">Giá</dt>
                        <dd className="font-semibold text-mv-deep-navy">{deal.priceNote}</dd>
                      </div>
                    </div>
                  )}
                  {deal.slotsNote && (
                    <div className="flex gap-2">
                      <Users className="mt-0.5 size-4 shrink-0 text-[#b45309]" aria-hidden />
                      <div>
                        <dt className="text-mv-slate">Số lượng</dt>
                        <dd className="font-semibold text-mv-deep-navy">{deal.slotsNote}</dd>
                      </div>
                    </div>
                  )}
                  {deal.code && (
                    <div className="flex gap-2">
                      <Gift className="mt-0.5 size-4 shrink-0 text-[#d92d20]" aria-hidden />
                      <div>
                        <dt className="text-mv-slate">Mã ưu đãi</dt>
                        <dd className="font-mono font-bold text-[#c2410c]">{deal.code}</dd>
                      </div>
                    </div>
                  )}
                </dl>
              </div>

              {!ended && (
                <div className="flex flex-col gap-3 sm:flex-row">
                  <a href={item.ctaHref} {...external(item.ctaHref)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff4d2e] to-[#e8630a] px-6 py-4 text-base font-bold text-white shadow-[0_14px_30px_-12px_rgb(232_99_10/0.85)] transition hover:-translate-y-0.5">
                    <MessageCircle className="size-5" aria-hidden />
                    {item.ctaLabel}
                  </a>
                  <a href={DEAL_HOTLINE_TEL} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-6 py-4 text-base font-semibold text-[#c2410c] ring-1 ring-[#ffd0bf] transition hover:bg-[#fff4ef]">
                    <Phone className="size-5" aria-hidden />
                    Gọi {board.landing.hotline || DEAL_HOTLINE_DISPLAY}
                  </a>
                </div>
              )}
              {/* Chia sẻ ngay cạnh nút đăng ký: đọc xong gửi bạn bè trong một chạm. */}
              <PageShare path={path} title={item.title} text={shareText} />
            </div>
          </div>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container-mv grid gap-10 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0">
            {deal.isSample && (
              <p className="mb-6 flex items-start gap-2 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                Đây là ưu đãi mẫu để minh hoạ cách trình bày, chưa phải chương trình thật.
              </p>
            )}
            <ArticleBody blocks={item.body} toc={item.toc} mediaUrls={item.mediaUrls} mediaSizes={item.mediaSizes} />
            <PageShare path={path} title={item.title} text={shareText} tone="soft" className="mt-8" />
          </div>

          <aside className="space-y-6">
            {deal.highlights.length > 0 && (
              <div className="rounded-3xl bg-gradient-to-br from-[#fff4ef] to-[#fffaf3] p-6 ring-1 ring-[#ffe1d6]">
                <h2 className="font-display text-lg font-bold text-mv-deep-navy">{partner ? 'Quyền lợi' : 'Bạn nhận được'}</h2>
                <ul className="mt-3 space-y-2.5 text-sm text-mv-deep-navy">
                  {deal.highlights.map((h) => (
                    <li key={h} className="flex gap-2">
                      <Gift className="mt-0.5 size-4 shrink-0 text-[#f97316]" aria-hidden />
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {deal.conditions.length > 0 && (
              <div className="rounded-3xl bg-white p-6 ring-1 ring-mv-border-soft">
                <h2 className="font-display text-lg font-bold text-mv-deep-navy">Điều kiện áp dụng</h2>
                <ul className="mt-3 space-y-2.5 text-sm text-mv-slate">
                  {deal.conditions.map((c) => (
                    <li key={c} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0f9488]" aria-hidden />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {partner && (
              <div className="rounded-3xl bg-white p-6 ring-1 ring-[#cfe0ff]">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-mv-deep-navy">
                  <Handshake className="size-5 text-mv-brand-blue" aria-hidden />
                  Cách nhận ưu đãi
                </h2>
                <ol className="mt-3 space-y-2.5 text-sm text-mv-deep-navy">
                  {partner.howToClaim.map((step, i) => (
                    <li key={step} className="flex gap-2.5">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-mv-brand-blue text-xs font-bold text-white">{i + 1}</span>
                      {step}
                    </li>
                  ))}
                </ol>
                {partner.website && (
                  <a href={partner.website} {...external(partner.website)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-mv-brand-blue hover:underline">
                    Về {partner.name}
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                )}
              </div>
            )}
            <div className="rounded-3xl bg-[#e8f1ff] p-6 ring-1 ring-[#cfe0ff]">
              <h2 className="font-display text-lg font-bold text-mv-deep-navy">Nhận ưu đãi sớm hơn</h2>
              <p className="mt-1.5 text-sm text-mv-slate">Thành viên nhóm Zalo “{board.landing.zaloGroupName || 'Ưu đãi du lịch Minh Việt'}” được báo chương trình mới đầu tiên.</p>
              <a href={board.zaloGroupHref} {...external(board.zaloGroupHref)} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0068ff] px-5 py-3 font-bold text-white hover:bg-[#0057d6]">
                <MessageCircle className="size-4" aria-hidden />
                Vào nhóm Zalo
              </a>
            </div>
          </aside>
        </div>
      </section>

      {more.length > 0 && (
        <section className="bg-gradient-to-b from-white to-[#fff8f1] py-14">
          <div className="container-mv">
            <h2 className="font-display text-2xl font-extrabold text-mv-deep-navy sm:text-3xl">{kindTexts ? `Xem thêm: ${kindTexts.title}` : 'Ưu đãi khác đang chạy'}</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {more.map((d) => (d.source === 'partner' ? <PartnerDealCard key={d.key} item={d} label={kindTexts?.cardLabel} /> : <DealCard key={d.key} item={d} serverNow={serverNow} share={share} />))}
            </div>
          </div>
        </section>
      )}
    </SiteChrome>
  )
}
