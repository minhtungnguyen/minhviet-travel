import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, CalendarClock, Gift, MessageCircle, Sparkles, Tag, Users } from 'lucide-react'
import { DealCountdown } from '@/components/deals/deal-countdown'
import { ShareButton, type ShareLabels } from '@/components/comments/share-button'
import { SITE_URL } from '@/constants/seo'
import { DEAL_TONE_CLASSES, dealGroup } from '@/lib/deals/deal-config'
import { formatDealDate } from '@/lib/deals/deal-status'
import type { PublicDeal } from '@/lib/deals/deals-public'
import { cn } from '@/lib/utils'

export function DealBadge({ deal, className }: { deal: PublicDeal['deal']; className?: string }) {
  const tone = DEAL_TONE_CLASSES[deal.tone]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-br px-3.5 py-2 font-display text-lg font-extrabold leading-none text-white',
        tone.badge,
        tone.glow,
        className,
      )}
    >
      <Tag className="size-4" aria-hidden />
      {deal.badge}
    </span>
  )
}

export function SampleRibbon({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur', className)}>
      Nội dung mẫu
    </span>
  )
}

export function GroupChip({ deal, className }: { deal: PublicDeal['deal']; className?: string }) {
  const group = dealGroup(deal.group)
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1', group.chip, className)}>
      <span className={cn('size-1.5 rounded-full', group.dot)} aria-hidden />
      {group.label}
    </span>
  )
}

/** Round "Chia sẻ" icon button of a deal (labels null = switched off in Admin → Nội dung trang → "Bình luận & Chia sẻ"). */
export function DealShareIcon({ item, labels, side = 'bottom', className }: { item: PublicDeal; labels?: ShareLabels | null; side?: 'top' | 'bottom'; className?: string }) {
  if (!labels) return null
  return <ShareButton url={`${SITE_URL}${item.href}`} title={item.title} text={item.excerpt || undefined} labels={labels} compact side={side} align="end" className={className} />
}

/**
 * One promotion on the board: photo, badge, deadline clock, what you get,
 * two CTAs, and a share icon on the photo so a visitor can send the deal
 * on without opening it.
 */
export function DealCard({ item, serverNow, share }: { item: PublicDeal; serverNow: string; share?: ShareLabels | null }) {
  const { deal } = item
  const ended = item.state === 'ended'
  const upcoming = item.state === 'upcoming'

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-[0_18px_40px_-24px_rgb(7_29_58/0.35)] ring-1 ring-[#ffe1d6] transition duration-300',
        ended ? 'opacity-80 grayscale-[0.65]' : 'hover:-translate-y-1 hover:shadow-[0_28px_50px_-24px_rgb(217_45_32/0.35)]',
      )}
    >
      <div className="relative">
        <Link href={item.href} className="relative block aspect-[4/3] overflow-hidden" aria-label={item.title}>
          <Image
            src={item.image.src}
            alt={item.image.alt}
            fill
            sizes="(min-width: 1280px) 380px, (min-width: 768px) 45vw, 100vw"
            className="object-cover transition duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" aria-hidden />
          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            <DealBadge deal={deal} />
          </div>
          <div className="absolute right-4 top-4 flex flex-col items-end gap-2">
            {deal.isSample && <SampleRibbon />}
            {ended && <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold uppercase text-slate-700">Đã kết thúc</span>}
            {upcoming && <span className="rounded-full bg-[#1677d2] px-3 py-1 text-xs font-bold uppercase text-white">Sắp mở</span>}
          </div>
          {deal.slotsNote && !ended && (
            <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-[#fff7e6] px-3 py-1 text-xs font-bold text-[#b45309] shadow">
              <Users className="size-3.5" aria-hidden />
              {deal.slotsNote}
            </span>
          )}
        </Link>
        {/* Outside the photo link (a button may not sit inside a link), on the photo's bottom-right corner. */}
        <DealShareIcon item={item} labels={share} className="absolute bottom-3 right-3 z-10" />
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <GroupChip deal={deal} />
          {deal.code && !ended && (
            <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#f97316] px-2.5 py-1 font-mono text-xs font-bold text-[#c2410c]">
              Mã: {deal.code}
            </span>
          )}
        </div>

        <h3 className="font-display text-xl font-bold leading-snug text-mv-deep-navy">
          <Link href={item.href} className="hover:text-[#d92d20]">
            {item.title}
          </Link>
        </h3>

        {item.excerpt && <p className="line-clamp-2 text-sm leading-relaxed text-mv-slate">{item.excerpt}</p>}

        {deal.highlights.length > 0 && (
          <ul className="space-y-1.5 text-sm text-mv-deep-navy">
            {deal.highlights.slice(0, 3).map((h) => (
              <li key={h} className="flex gap-2">
                <Gift className="mt-0.5 size-4 shrink-0 text-[#f97316]" aria-hidden />
                <span>{h}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto space-y-4">
          {deal.travelPeriod && (
            <p className="flex items-center gap-2 text-sm text-mv-slate">
              <CalendarClock className="size-4 text-mv-journey-blue" aria-hidden />
              {deal.travelPeriod}
            </p>
          )}

          <div className="rounded-2xl bg-gradient-to-r from-[#fff4ef] to-[#fff9f2] p-3.5 ring-1 ring-[#ffe1d6]">
            {ended ? (
              <p className="text-sm font-semibold text-slate-600">Kết thúc ngày {formatDealDate(deal.endsAt)}</p>
            ) : upcoming && deal.startsAt ? (
              <DealCountdown target={deal.startsAt} serverNow={serverNow} size="sm" label="Mở sau" />
            ) : (
              <DealCountdown target={deal.endsAt} serverNow={serverNow} size="sm" label={`Hạn chót ${formatDealDate(deal.endsAt)}`} />
            )}
          </div>

          <div className="flex gap-2.5">
            {ended ? (
              <Link
                href={item.href}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Xem lại chương trình
              </Link>
            ) : (
              <>
                <a
                  href={item.ctaHref}
                  target={item.ctaHref.startsWith('http') ? '_blank' : undefined}
                  rel={item.ctaHref.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff4d2e] to-[#e8630a] px-4 py-3 text-sm font-bold text-white shadow-[0_10px_22px_-10px_rgb(232_99_10/0.8)] transition hover:brightness-105"
                >
                  {deal.group === 'nhom-zalo' ? <MessageCircle className="size-4" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
                  {item.ctaLabel}
                </a>
                <Link
                  href={item.href}
                  className="inline-flex items-center justify-center gap-1 rounded-full border border-[#ffd0bf] px-4 py-3 text-sm font-semibold text-[#c2410c] transition hover:bg-[#fff4ef]"
                  aria-label={`Chi tiết: ${item.title}`}
                >
                  Chi tiết
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
