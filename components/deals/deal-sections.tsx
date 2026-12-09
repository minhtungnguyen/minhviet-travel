import Image from 'next/image'
import Link from 'next/link'
import { BadgePercent, BellRing, CalendarCheck2, CheckCircle2, Clock3, Gift, Handshake, Info, MessageCircle, Phone, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { PartnerDealBoard } from '@/components/deals/partner-deal'
import { DealBadge, DealShareIcon, GroupChip, SampleRibbon } from '@/components/deals/deal-card'
import type { ShareLabels } from '@/components/comments/share-button'
import { DealCountdown } from '@/components/deals/deal-countdown'
import { DEAL_HOTLINE_DISPLAY, DEAL_HOTLINE_TEL } from '@/lib/deals/deal-config'
import { formatDealDate } from '@/lib/deals/deal-status'
import type { PublicDeal } from '@/lib/deals/deals-public'
import type { DealLanding } from '@/modules/content/schemas/deal.schema'
import { cn } from '@/lib/utils'

const ctaHot =
  'inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff4d2e] to-[#e8630a] px-6 py-3.5 text-base font-bold text-white shadow-[0_14px_30px_-12px_rgb(232_99_10/0.85)] transition hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#ff4d2e]/30'
const ctaSoft =
  'inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 text-base font-semibold text-[#c2410c] ring-1 ring-[#ffd0bf] transition hover:bg-[#fff4ef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#ff4d2e]/20'
const ctaZalo =
  'inline-flex items-center justify-center gap-2 rounded-full bg-[#0068ff] px-6 py-3.5 text-base font-bold text-white shadow-[0_14px_30px_-12px_rgb(0_104_255/0.7)] transition hover:-translate-y-0.5 hover:bg-[#0057d6] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0068ff]/30'

function external(href: string) {
  return href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {}
}

export function SectionTitle({ eyebrow, title, description, center }: { eyebrow: string; title: string; description?: string; center?: boolean }) {
  return (
    <div className={cn('max-w-2xl', center && 'mx-auto text-center')}>
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#e8630a]">{eyebrow}</p>
      <h2 className="mt-2 font-display text-3xl font-extrabold leading-tight text-mv-deep-navy sm:text-4xl">{title}</h2>
      {description && <p className="mt-3 text-base leading-relaxed text-mv-slate sm:text-lg">{description}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

export function DealHero({ landing, zaloHref, activeCount, nearestEnd }: { landing: DealLanding; zaloHref: string; activeCount: number; nearestEnd: string | null }) {
  const images = landing.heroImages.length ? landing.heroImages : ['/images/combo/phu-quoc-sunset.jpg']
  const [main, second, third] = images
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#fff1e8] via-[#fff8f1] to-white">
      {/* sun glow + confetti */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -right-32 -top-32 size-[560px] rounded-full bg-[radial-gradient(circle,rgb(255_190_120/0.55),transparent_65%)]" />
        <div className="absolute -left-40 top-56 size-[420px] rounded-full bg-[radial-gradient(circle,rgb(255_120_100/0.22),transparent_65%)]" />
        {[
          'left-[8%] top-[30%] bg-[#ff4d2e]',
          'left-[44%] top-[22%] bg-[#ffb020]',
          'left-[30%] bottom-[12%] bg-[#14b8a6]',
          'right-[6%] bottom-[18%] bg-[#0068ff]',
          'left-[52%] bottom-[30%] bg-[#e1bc6e]',
        ].map((c) => (
          <span key={c} className={cn('absolute size-2.5 rotate-45 rounded-[3px] opacity-70', c)} />
        ))}
      </div>

      <div className="container-mv relative grid items-center gap-12 pb-16 pt-32 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-52">
        <div>
          <nav aria-label="Breadcrumb" className="mb-5 text-sm text-mv-slate">
            <Link href="/" className="hover:text-[#e8630a]">
              Trang chủ
            </Link>
            <span className="mx-2 text-mv-slate/50">/</span>
            <span className="font-medium text-mv-deep-navy">Ưu đãi</span>
          </nav>

          <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-bold text-[#d92d20] shadow-sm ring-1 ring-[#ffd0bf]">
            <BadgePercent className="size-4" aria-hidden />
            Góc săn ưu đãi Minh Việt Travel
          </p>

          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.1] text-mv-deep-navy sm:text-5xl lg:text-[3.4rem]">
            {landing.heroTitle}
            {landing.heroHighlight && (
              <>
                {', '}
                <span className="bg-gradient-to-r from-[#ff3d2e] via-[#ff7a1a] to-[#ffb020] bg-clip-text text-transparent">{landing.heroHighlight}</span>
              </>
            )}
          </h1>

          {landing.heroSubtitle && <p className="mt-5 max-w-xl text-lg leading-relaxed text-mv-slate">{landing.heroSubtitle}</p>}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="#uu-dai-dang-chay" className={ctaHot}>
              <Sparkles className="size-5" aria-hidden />
              Xem ưu đãi đang chạy
            </a>
            <a href={zaloHref} {...external(zaloHref)} className={ctaZalo}>
              <MessageCircle className="size-5" aria-hidden />
              Vào nhóm Zalo nhận ưu đãi sớm
            </a>
          </div>

          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-2xl bg-white/80 p-3 shadow-sm ring-1 ring-[#ffe1d6] sm:p-4">
              <dt className="text-xs font-medium text-mv-slate">Đang chạy</dt>
              <dd className="mt-1 font-display text-2xl font-extrabold text-[#d92d20]">{activeCount}</dd>
            </div>
            <div className="rounded-2xl bg-white/80 p-3 shadow-sm ring-1 ring-[#ffe1d6] sm:p-4">
              <dt className="text-xs font-medium text-mv-slate">Gần hết hạn</dt>
              <dd className="mt-1 font-display text-sm font-extrabold text-mv-deep-navy sm:text-lg">{nearestEnd ? formatDealDate(nearestEnd) : 'Chưa có'}</dd>
            </div>
            <div className="rounded-2xl bg-white/80 p-3 shadow-sm ring-1 ring-[#ffe1d6] sm:p-4">
              <dt className="text-xs font-medium text-mv-slate">Tư vấn</dt>
              <dd className="mt-1 font-display text-sm font-extrabold text-mv-deep-navy sm:text-lg">
                <a href={DEAL_HOTLINE_TEL} className="hover:text-[#e8630a]">
                  {landing.hotline || DEAL_HOTLINE_DISPLAY}
                </a>
              </dd>
            </div>
          </dl>
        </div>

        {/* Photo mosaic with "sale stickers" */}
        <div className="relative mx-auto w-full max-w-xl">
          <div className="grid grid-cols-5 grid-rows-6 gap-3 sm:gap-4" style={{ aspectRatio: '1 / 1' }}>
            <div className="relative col-span-3 row-span-6 overflow-hidden rounded-[2rem] shadow-xl ring-4 ring-white">
              <Image src={main} alt="Ưu đãi du lịch Minh Việt Travel" fill priority sizes="(min-width: 1024px) 34vw, 60vw" className="object-cover" />
            </div>
            <div className="relative col-span-2 row-span-3 overflow-hidden rounded-[1.6rem] shadow-lg ring-4 ring-white">
              <Image src={second ?? main} alt="" fill sizes="(min-width: 1024px) 22vw, 40vw" className="object-cover" />
            </div>
            <div className="relative col-span-2 row-span-3 overflow-hidden rounded-[1.6rem] shadow-lg ring-4 ring-white">
              <Image src={third ?? second ?? main} alt="" fill sizes="(min-width: 1024px) 22vw, 40vw" className="object-cover" />
            </div>
          </div>
          <div className="absolute -left-4 top-8 rotate-[-8deg] rounded-2xl bg-gradient-to-br from-[#ff3d2e] to-[#d92d20] px-4 py-3 text-white shadow-[0_16px_30px_-12px_rgb(217_45_32/0.8)] sm:-left-8">
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-90">Mỗi ưu đãi</p>
            <p className="font-display text-xl font-extrabold leading-tight">có hạn chót rõ</p>
          </div>
          <div className="absolute -bottom-5 right-6 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-xl ring-1 ring-[#ffe1d6]">
            <span className="grid size-9 place-items-center rounded-full bg-[#fff1e6] text-[#e8630a]">
              <Gift className="size-5" aria-hidden />
            </span>
            <div>
              <p className="text-xs text-mv-slate">Chương trình riêng</p>
              <p className="font-display font-bold text-mv-deep-navy">của Minh Việt Travel</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Spotlight: the featured (or soonest-ending) running deal            */
/* ------------------------------------------------------------------ */

export function DealSpotlight({ item, serverNow, share }: { item: PublicDeal; serverNow: string; share?: ShareLabels | null }) {
  const { deal } = item
  return (
    <section className="bg-white py-14 lg:py-20">
      <div className="container-mv">
        <div className="relative grid overflow-hidden rounded-[2.2rem] bg-gradient-to-br from-[#ff4d2e] via-[#ff6a1f] to-[#ffa53a] text-white shadow-[0_40px_80px_-40px_rgb(217_45_32/0.7)] lg:grid-cols-[1.1fr_1fr]">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 size-80 rounded-full bg-white/15 blur-2xl" />
          <div className="relative min-h-[280px] lg:min-h-[460px]">
            <Image src={item.image.src} alt={item.image.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#ff5a26]/30 lg:to-[#ff5a26]/60" aria-hidden />
            <div className="absolute left-5 top-5 flex flex-wrap gap-2">
              <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-[#d92d20]">Nổi bật</span>
              {deal.isSample && <SampleRibbon />}
            </div>
          </div>
          <div className="relative flex flex-col justify-center gap-5 p-7 sm:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <DealBadge deal={deal} className="bg-none bg-white !text-[#d92d20] shadow-none" />
              <GroupChip deal={deal} className="bg-white/15 text-white ring-white/30" />
            </div>
            <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">{item.title}</h2>
            {item.excerpt && <p className="text-base leading-relaxed text-white/90">{item.excerpt}</p>}
            {deal.highlights.length > 0 && (
              <ul className="grid gap-2 text-sm sm:grid-cols-2">
                {deal.highlights.slice(0, 4).map((h) => (
                  <li key={h} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {h}
                  </li>
                ))}
              </ul>
            )}
            <div className="rounded-2xl bg-white/95 p-4 text-mv-deep-navy">
              <DealCountdown target={deal.endsAt} serverNow={serverNow} size="md" label={`Hạn chót ${formatDealDate(deal.endsAt)}`} />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <a href={item.ctaHref} {...external(item.ctaHref)} className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 font-bold text-[#d92d20] shadow-lg transition hover:-translate-y-0.5">
                <Sparkles className="size-5" aria-hidden />
                {item.ctaLabel}
              </a>
              <Link href={item.href} className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 font-semibold text-white ring-1 ring-white/60 transition hover:bg-white/10">
                Xem điều kiện
              </Link>
              <DealShareIcon item={item} labels={share} side="top" className="self-center sm:self-auto" />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Two sources: Minh Việt tour offers vs partner offers (brief item 14) */
/* ------------------------------------------------------------------ */

/** Two big tabs under the hero, so visitors see at once who gives which offer. Anchors, no JS. */
export function DealSourceNav({ landing, ownCount, partnerCount }: { landing: DealLanding; ownCount: number; partnerCount: number }) {
  const tabs = [
    { href: '#uu-dai-dang-chay', label: landing.ownTitle || 'Ưu đãi tour Minh Việt', count: ownCount, icon: Sparkles, cls: 'from-[#ff4d2e] to-[#e8630a]', ring: 'ring-[#ffd9cc] hover:bg-[#fff4ef]' },
    { href: '#uu-dai-doi-tac', label: landing.partnerTitle || 'Ưu đãi từ đối tác', count: partnerCount, icon: Handshake, cls: 'from-[#1677d2] to-[#0ea5e9]', ring: 'ring-[#cfe0ff] hover:bg-[#f3f8ff]' },
  ]
  return (
    <nav aria-label="Nguồn ưu đãi" className="bg-white pt-8 lg:pt-10">
      <div className="container-mv">
        <ul className="grid gap-3 sm:grid-cols-2">
          {tabs.map(({ href, label, count, icon: Icon, cls, ring }) => (
            <li key={href}>
              <a href={href} className={cn('flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-sm ring-1 transition sm:p-4', ring)}>
                <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-md', cls)}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 font-display text-base font-bold text-mv-deep-navy sm:text-lg">{label}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-sm font-bold text-mv-deep-navy">{count}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}

/** "Ưu đãi từ đối tác": below the Minh Việt offers, cooler colours, compact cards. */
export function PartnerDealsSection({ landing, deals }: { landing: DealLanding; deals: PublicDeal[] }) {
  return (
    <section id="uu-dai-doi-tac" className="scroll-mt-32 bg-gradient-to-b from-[#f3f8ff] via-[#f7fbff] to-white pb-4 pt-14 lg:pb-6 lg:pt-20">
      <div className="container-mv">
        <div className="mb-8 max-w-2xl">
          <p className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-mv-brand-blue">
            <Handshake className="size-4" aria-hidden />
            Đối tác của Minh Việt Travel
          </p>
          <h2 className="mt-2 font-display text-3xl font-extrabold leading-tight text-mv-deep-navy sm:text-4xl">{landing.partnerTitle || 'Ưu đãi từ đối tác'}</h2>
          {landing.partnerIntro && <p className="mt-3 text-base leading-relaxed text-mv-slate sm:text-lg">{landing.partnerIntro}</p>}
        </div>
        <PartnerDealBoard deals={deals} />
        {landing.partnerNote && (
          <p className="mx-auto mt-8 flex max-w-3xl items-start justify-center gap-2 text-center text-sm text-mv-slate">
            <Info className="mt-0.5 size-4 shrink-0 text-mv-brand-blue" aria-hidden />
            {landing.partnerNote}
          </p>
        )}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Zalo community                                                      */
/* ------------------------------------------------------------------ */

export function DealZaloBand({ landing, zaloHref }: { landing: DealLanding; zaloHref: string }) {
  const perks = [
    { icon: BellRing, text: 'Nhận ưu đãi sớm hơn website' },
    { icon: BadgePercent, text: 'Mã giảm giá riêng cho thành viên' },
    { icon: Clock3, text: 'Báo suất giờ chót đầu tiên' },
  ]
  return (
    <section className="py-14 lg:py-20">
      <div className="container-mv">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#e8f1ff] via-[#f1f7ff] to-[#e6f7ff] p-7 ring-1 ring-[#cfe0ff] sm:p-10 lg:p-12">
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-[#0068ff]/10" />
          <div aria-hidden className="pointer-events-none absolute -bottom-24 right-40 size-56 rounded-full bg-[#25a9e0]/10" />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.3fr_1fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-[#0068ff] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white">
                <Users className="size-3.5" aria-hidden />
                Cộng đồng Zalo
              </p>
              <h2 className="mt-4 font-display text-3xl font-extrabold leading-tight text-mv-deep-navy sm:text-4xl">
                Vào nhóm “{landing.zaloGroupName || 'Ưu đãi du lịch Minh Việt'}”
              </h2>
              {landing.zaloGroupPitch && <p className="mt-3 max-w-xl text-base leading-relaxed text-mv-slate sm:text-lg">{landing.zaloGroupPitch}</p>}
              <ul className="mt-6 grid gap-3 sm:grid-cols-3">
                {perks.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-2.5 rounded-2xl bg-white p-3 text-sm font-semibold text-mv-deep-navy shadow-sm">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e8f1ff] text-[#0068ff]">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col items-start gap-3 lg:items-end">
              <a href={zaloHref} {...external(zaloHref)} className={cn(ctaZalo, 'w-full sm:w-auto')}>
                <MessageCircle className="size-5" aria-hidden />
                Tham gia nhóm Zalo
              </a>
              <a href={DEAL_HOTLINE_TEL} className="inline-flex items-center gap-2 text-sm font-semibold text-mv-brand-blue hover:underline">
                <Phone className="size-4" aria-hidden />
                Hoặc gọi {landing.hotline || DEAL_HOTLINE_DISPLAY}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* How to claim                                                        */
/* ------------------------------------------------------------------ */

export function DealHowTo() {
  const steps = [
    { icon: BadgePercent, title: 'Chọn ưu đãi', text: 'Xem hạn chót, quà tặng và điều kiện ngay trên thẻ ưu đãi.' },
    { icon: MessageCircle, title: 'Nhắn Zalo hoặc gọi', text: 'Báo tên ưu đãi, ngày đi và số khách. Chuyên viên gửi báo giá chi tiết.' },
    { icon: CalendarCheck2, title: 'Giữ chỗ trước hạn', text: 'Đặt cọc trước hạn chót để giữ ưu đãi. Có hợp đồng và hóa đơn đầy đủ.' },
  ]
  return (
    <section className="bg-gradient-to-b from-white to-[#fff8f1] py-14 lg:py-20">
      <div className="container-mv">
        <SectionTitle eyebrow="Nhận ưu đãi" title="Ba bước để giữ ưu đãi" center />
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="relative rounded-3xl bg-white p-6 shadow-[0_18px_40px_-28px_rgb(7_29_58/0.4)] ring-1 ring-[#ffe1d6]">
              <span className="absolute right-5 top-4 font-display text-5xl font-extrabold text-[#ffe7dc]">{i + 1}</span>
              <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-[#ff6a3d] to-[#ff9a3c] text-white shadow-md">
                <Icon className="size-6" aria-hidden />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-mv-deep-navy">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mx-auto mt-8 flex max-w-2xl items-start justify-center gap-2 text-center text-sm text-mv-slate">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#0f9488]" aria-hidden />
          Ưu đãi áp dụng theo điều kiện ghi trên từng chương trình và tình trạng chỗ tại thời điểm đặt.
        </p>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */

export function DealEmpty({ zaloHref }: { zaloHref: string }) {
  return (
    <div className="rounded-3xl bg-white p-10 text-center shadow-sm ring-1 ring-[#ffe1d6]">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#fff1e6] text-[#e8630a]">
        <Gift className="size-7" aria-hidden />
      </span>
      <h3 className="mt-4 font-display text-2xl font-bold text-mv-deep-navy">Ưu đãi mới đang được chuẩn bị</h3>
      <p className="mx-auto mt-2 max-w-md text-mv-slate">Vào nhóm Zalo để được báo ngay khi có chương trình mới.</p>
      <a href={zaloHref} {...external(zaloHref)} className={cn(ctaZalo, 'mt-6')}>
        <MessageCircle className="size-5" aria-hidden />
        Vào nhóm Zalo
      </a>
    </div>
  )
}

export { ctaHot, ctaSoft, ctaZalo, external }
