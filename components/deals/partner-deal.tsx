'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ArrowRight, CalendarClock, CheckCircle2, ChevronDown, Gift, Handshake, ListChecks, Users } from 'lucide-react'
import { DealBadge, SampleRibbon } from '@/components/deals/deal-card'
import { DEFAULT_DEAL_LANDING, PARTNER_SEGMENTS, partnerSegment } from '@/lib/deals/deal-config'
import { partnerKind, partnerKindTexts } from '@/lib/deals/partner-kind'
import { formatDealDate, remainingLabel } from '@/lib/deals/deal-status'
import type { PublicDeal } from '@/lib/deals/deals-public'
import type { DealPartner, PartnerSegment } from '@/modules/content/schemas/deal.schema'
import { cn } from '@/lib/utils'

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
}

/** Partner logo on a white tile; falls back to the partner's initials when no logo is set yet. */
export function PartnerLogo({ partner, className }: { partner: DealPartner; className?: string }) {
  const segment = partnerSegment(partner.segment)
  return (
    <span className={cn('relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-slate-200', className)}>
      {partner.logo ? (
        <Image src={partner.logo} alt={`Logo ${partner.name}`} fill sizes="64px" className="object-contain p-2" />
      ) : (
        <span className={cn('grid size-full place-items-center bg-gradient-to-br font-display text-lg font-extrabold text-white', segment.bar)} aria-hidden>
          {initials(partner.name)}
        </span>
      )}
    </span>
  )
}

export function PartnerSegmentChip({ segment, className }: { segment: PartnerSegment; className?: string }) {
  const s = partnerSegment(segment)
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1', s.chip, className)}>
      <span className={cn('size-1.5 rounded-full', s.dot)} aria-hidden />
      {s.label}
    </span>
  )
}

function external(href: string) {
  return href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {}
}

/**
 * Compact card of an offer GIVEN BY A PARTNER: partner name + logo,
 * concrete benefit, who it is for, validity, conditions and how to claim.
 * Cooler colours than the Minh Việt tour cards so the two never blur.
 */
export function PartnerDealCard({ item, label }: { item: PublicDeal; label?: string }) {
  const { deal } = item
  const partner = deal.partner
  if (!partner) return null
  const kindLabel = label || partnerKindTexts(DEFAULT_DEAL_LANDING, partnerKind(partner)).cardLabel
  const segment = partnerSegment(partner.segment)
  const upcoming = item.state === 'upcoming'

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-[0_18px_40px_-26px_rgb(7_29_58/0.4)] ring-1 ring-[#dbe7f5] transition duration-300 hover:-translate-y-1 hover:shadow-[0_26px_48px_-26px_rgb(22_119_210/0.45)]">
      {/* Voucher stage: the partner's voucher/banner shown whole (object-contain) on a blurred copy of itself, so no text on it is cropped. */}
      <Link href={item.href} className={cn('relative block aspect-[16/10] overflow-hidden bg-gradient-to-br', segment.bar)} aria-label={item.title}>
        <Image src={item.image.src} alt="" aria-hidden fill sizes="(min-width: 1280px) 380px, (min-width: 768px) 45vw, 100vw" className="scale-125 object-cover opacity-60 blur-xl saturate-150" />
        <div className="absolute inset-0 bg-gradient-to-b from-white/10 via-transparent to-black/25" aria-hidden />
        <div className="absolute inset-x-3 bottom-4 top-12 sm:inset-x-4">
          <Image
            src={item.image.src}
            alt={item.image.alt}
            fill
            sizes="(min-width: 1280px) 340px, (min-width: 768px) 40vw, 90vw"
            className="rotate-[-1.5deg] object-contain drop-shadow-[0_16px_22px_rgb(7_29_58/0.45)] transition duration-500 group-hover:rotate-0 group-hover:scale-[1.04]"
          />
        </div>
        <div className="absolute left-4 top-3">
          <DealBadge deal={deal} className="px-3 py-1.5 text-base" />
        </div>
        <div className="absolute right-4 top-3 flex flex-col items-end gap-2">
          {deal.isSample && <SampleRibbon />}
          {upcoming && <span className="rounded-full bg-[#1677d2] px-3 py-1 text-xs font-bold uppercase text-white">Sắp mở</span>}
        </div>
      </Link>

      {/* Ticket perforation between the voucher and its terms. */}
      <div className="relative h-0" aria-hidden>
        <span className="absolute -left-3 -top-3 size-6 rounded-full bg-[#f3f8ff] ring-1 ring-[#dbe7f5]" />
        <span className="absolute -right-3 -top-3 size-6 rounded-full bg-[#f3f8ff] ring-1 ring-[#dbe7f5]" />
        <span className="absolute inset-x-5 top-0 border-t-2 border-dashed border-[#cfe0ff]" />
      </div>

      <div className="relative flex flex-1 flex-col gap-4 px-5 pb-5 pt-5 sm:px-6 sm:pb-6">
        <div className="flex items-center gap-3">
          <PartnerLogo partner={partner} className="size-12 rounded-xl shadow-sm" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-mv-brand-blue">{kindLabel}</p>
            <p className="truncate font-display text-base font-bold text-mv-deep-navy">{partner.name}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <PartnerSegmentChip segment={partner.segment} />
        </div>

        <h3 className="font-display text-lg font-bold leading-snug text-mv-deep-navy">
          <Link href={item.href} className="hover:text-mv-brand-blue">
            {item.title}
          </Link>
        </h3>

        {deal.highlights.length > 0 && (
          <div className="rounded-2xl bg-[#f3f8ff] p-3.5 ring-1 ring-[#dbe7f5]">
            <p className="text-xs font-bold uppercase tracking-wide text-mv-brand-blue">Quyền lợi</p>
            <ul className="mt-2 space-y-1.5 text-sm text-mv-deep-navy">
              {deal.highlights.slice(0, 3).map((h) => (
                <li key={h} className="flex gap-2">
                  <Gift className="mt-0.5 size-4 shrink-0 text-[#1677d2]" aria-hidden />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <dl className="grid gap-2.5 text-sm">
          <div className="flex gap-2">
            <Users className="mt-0.5 size-4 shrink-0 text-[#0f9488]" aria-hidden />
            <div>
              <dt className="sr-only">Đối tượng áp dụng</dt>
              <dd className="text-mv-deep-navy">
                <span className="text-mv-slate">Áp dụng: </span>
                {partner.audience}
              </dd>
            </div>
          </div>
          <div className="flex gap-2">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-[#e8630a]" aria-hidden />
            <div>
              <dt className="sr-only">Thời hạn</dt>
              <dd className="text-mv-deep-navy">
                {upcoming && deal.startsAt ? (
                  <>
                    <span className="text-mv-slate">Mở từ </span>
                    {formatDealDate(deal.startsAt)}, đến hết {formatDealDate(deal.endsAt)}
                  </>
                ) : (
                  <>
                    <span className="text-mv-slate">Hạn dùng đến </span>
                    {formatDealDate(deal.endsAt)}
                    <span suppressHydrationWarning className="ml-1.5 rounded-full bg-[#fff4ef] px-2 py-0.5 text-xs font-semibold text-[#c2410c]">{remainingLabel(deal.endsAt)}</span>
                  </>
                )}
              </dd>
            </div>
          </div>
        </dl>

        <details className="group/details rounded-2xl bg-slate-50 ring-1 ring-slate-200 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-3 text-sm font-semibold text-mv-deep-navy">
            <span className="inline-flex items-center gap-2">
              <ListChecks className="size-4 text-mv-brand-blue" aria-hidden />
              Điều kiện & cách nhận
            </span>
            <ChevronDown className="size-4 transition group-open/details:rotate-180" aria-hidden />
          </summary>
          <div className="space-y-3 px-3.5 pb-3.5 text-sm">
            {deal.conditions.length > 0 && (
              <ul className="space-y-1.5 text-mv-slate">
                {deal.conditions.map((c) => (
                  <li key={c} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0f9488]" aria-hidden />
                    {c}
                  </li>
                ))}
              </ul>
            )}
            <ol className="space-y-1.5">
              {partner.howToClaim.map((step, i) => (
                <li key={step} className="flex gap-2 text-mv-deep-navy">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-mv-brand-blue text-[11px] font-bold text-white">{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </details>

        <div className="mt-auto flex gap-2.5 pt-1">
          <a
            href={item.ctaHref}
            {...external(item.ctaHref)}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#1677d2] to-[#0ea5e9] px-4 py-3 text-sm font-bold text-white shadow-[0_10px_22px_-12px_rgb(22_119_210/0.9)] transition hover:brightness-105"
          >
            <Handshake className="size-4" aria-hidden />
            {item.ctaLabel}
          </a>
          <Link
            href={item.href}
            className="inline-flex items-center justify-center gap-1 rounded-full border border-[#bfd3ff] px-4 py-3 text-sm font-semibold text-mv-brand-blue transition hover:bg-[#f3f8ff]"
            aria-label={`Xem chi tiết: ${item.title}`}
          >
            Chi tiết
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  )
}

/** Partner offers with filter chips by audience (only segments that have an offer). */
export function PartnerDealBoard({ deals, label }: { deals: PublicDeal[]; label?: string }) {
  const [active, setActive] = useState<PartnerSegment | 'all'>('all')
  const segments = useMemo(() => PARTNER_SEGMENTS.filter((s) => deals.some((d) => d.deal.partner?.segment === s.key)), [deals])
  const shown = active === 'all' ? deals : deals.filter((d) => d.deal.partner?.segment === active)

  return (
    <div>
      {segments.length > 1 && (
        <div className="-mx-4 mb-7 flex gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Lọc ưu đãi theo đối tượng">
          <SegmentChip selected={active === 'all'} onClick={() => setActive('all')} count={deals.length}>
            Tất cả
          </SegmentChip>
          {segments.map((s) => (
            <SegmentChip key={s.key} selected={active === s.key} onClick={() => setActive(s.key)} count={deals.filter((d) => d.deal.partner?.segment === s.key).length} dot={s.dot}>
              {s.label}
            </SegmentChip>
          ))}
        </div>
      )}
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((item) => (
          <PartnerDealCard key={item.key} item={item} label={label} />
        ))}
      </div>
    </div>
  )
}

function SegmentChip({ selected, onClick, count, dot, children }: { selected: boolean; onClick: () => void; count: number; dot?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition',
        selected ? 'bg-mv-brand-blue text-white shadow-[0_8px_20px_-10px_rgb(22_119_210/0.9)]' : 'bg-white text-mv-deep-navy ring-1 ring-[#cfe0ff] hover:bg-[#f3f8ff]',
      )}
    >
      {dot && !selected && <span className={cn('size-2 rounded-full', dot)} aria-hidden />}
      {children}
      <span className={cn('rounded-full px-1.5 text-xs', selected ? 'bg-white/25' : 'bg-[#eef4ff] text-mv-brand-blue')}>{count}</span>
    </button>
  )
}
