import { SmartImage } from '@/components/showroom/smart-image'
import Link from 'next/link'
import type { PublicProductTag } from '@/lib/product-tags/product-ref'
import { PopularityBadge } from '@/components/product-tags/popularity-badge'
import {
  ArrowRight,
  CableCar,
  Check,
  ChevronDown,
  ExternalLink,
  FerrisWheel,
  MapPin,
  MessageCircle,
  Phone,
  Ship,
  Sparkles,
  Ticket,
  Trees,
  Waves,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ShowroomDestination, ShowroomImage, ShowroomProduct, ShowroomTheme } from '@/lib/showroom/schema'
import { SHOWROOM_HOTLINE_DISPLAY, SHOWROOM_HOTLINE_TEL, SHOWROOM_ZALO_HREF } from '@/lib/showroom/page-content'

/*
 * Building blocks shared by every quote-based product page (Combo, Vé vui
 * chơi, and any other tab that wants the same bright showroom look as
 * /ve-may-bay). Server components only; no client JS.
 */

const DEFAULT_THEME: ShowroomTheme = { from: '#1677d2', to: '#25a9e0' }

/** Exposes a product's colors as CSS variables (--p-from, --p-to) for Tailwind arbitrary values. */
export function themeStyle(theme?: ShowroomTheme): React.CSSProperties {
  const t = theme ?? DEFAULT_THEME
  return { '--p-from': t.from, '--p-to': t.to } as React.CSSProperties
}

/* Same CTA styles as /ve-may-bay so the whole site feels like one system. */
export const ctaPrimary =
  'inline-flex items-center justify-center gap-2 rounded-full bg-mv-ticket-orange px-6 py-3.5 text-base font-semibold text-white shadow-[0_10px_24px_-8px_rgb(232_99_10/0.55)] transition hover:-translate-y-0.5 hover:bg-[#d4570a] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-mv-ticket-orange/30'
export const ctaSecondary =
  'inline-flex items-center justify-center gap-2 rounded-full border border-mv-journey-blue/25 bg-white px-6 py-3.5 text-base font-semibold text-mv-brand-blue transition hover:border-mv-journey-blue hover:bg-mv-mist-blue focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-mv-journey-blue/20'

export function SectionTitle({
  eyebrow,
  title,
  description,
  center,
  as: Heading = 'h2',
}: {
  eyebrow: string
  title: string
  description?: string
  center?: boolean
  as?: 'h2' | 'h3'
}) {
  return (
    <div className={cn('max-w-2xl', center && 'mx-auto text-center')}>
      <p className="inline-flex items-center gap-1.5 text-sm font-semibold uppercase tracking-[0.14em] text-mv-journey-blue">
        <Sparkles className="size-3.5 text-[#BA873D]" aria-hidden />
        {eyebrow}
      </p>
      <Heading className="mt-2 font-display text-3xl font-bold leading-tight text-mv-deep-navy sm:text-4xl">{title}</Heading>
      {description && <p className="mt-3 text-base leading-relaxed text-mv-slate sm:text-lg">{description}</p>}
    </div>
  )
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-5 text-sm text-mv-slate">
      <ol className="flex flex-wrap items-center gap-y-1">
        {items.map((item, index) => (
          <li key={item.label} className="flex items-center">
            {index > 0 && <span className="mx-2 text-mv-slate/50">/</span>}
            {item.href ? (
              <Link href={item.href} className="hover:text-mv-journey-blue">
                {item.label}
              </Link>
            ) : (
              <span className="font-medium text-mv-deep-navy" aria-current="page">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** Icon chosen from the product's badge so tiles without a photo still say what the product is. */
function BadgeIcon({ badge, className }: { badge: string; className?: string }) {
  const b = badge.toLowerCase()
  if (b.includes('cáp treo')) return <CableCar className={className} aria-hidden />
  if (b.includes('vòng quay') || b.includes('công viên chủ đề')) return <FerrisWheel className={className} aria-hidden />
  if (b.includes('nước')) return <Waves className={className} aria-hidden />
  if (b.includes('tàu') || b.includes('vịnh')) return <Ship className={className} aria-hidden />
  if (b.includes('thú') || b.includes('safari')) return <Trees className={className} aria-hidden />
  if (b.includes('show')) return <Sparkles className={className} aria-hidden />
  return <Ticket className={className} aria-hidden />
}

/**
 * Photo when we have a real one of the place; otherwise a bright
 * illustrated tile (sky gradient + icon + place name). Never a stock
 * photo of somewhere else.
 */
export function ProductVisual({
  image,
  badge,
  placeName,
  sizes,
  priority,
  className,
}: {
  image?: ShowroomImage
  badge: string
  placeName: string
  sizes: string
  priority?: boolean
  className?: string
}) {
  if (image) {
    return (
      <div className={cn('relative overflow-hidden bg-mv-mist-blue', className)}>
        <SmartImage src={image.src} fallbackSrc={image.fallbackSrc} alt={image.alt} fill sizes={sizes} priority={priority} className="object-cover transition duration-500 group-hover:scale-[1.03]" />
      </div>
    )
  }
  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#d9f0ff] via-[#eef8ff] to-[#fff3dc]',
        className,
      )}
      role="img"
      aria-label={`${badge} tại ${placeName}`}
    >
      <div aria-hidden className="absolute -right-10 -top-10 size-40 rounded-full bg-[radial-gradient(circle,rgb(255_214_140/0.6),transparent_65%)]" />
      <div aria-hidden className="absolute -bottom-6 left-6 h-16 w-48 rounded-full bg-white/80 blur-xl" />
      <div className="relative flex flex-col items-center gap-3 text-center">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-white text-mv-journey-blue shadow-[0_12px_30px_-12px_rgb(22_119_210/0.45)]">
          <BadgeIcon badge={badge} className="size-8" />
        </span>
        <span className="font-display text-lg font-bold text-mv-brand-blue">{placeName}</span>
      </div>
    </div>
  )
}

export function ProductCard({
  product,
  destination,
  href,
  bookable,
  popularity,
}: {
  product: ShowroomProduct
  destination: ShowroomDestination
  href: string
  /** Booking happens on an external site: footer reads "Xem & đặt vé". */
  bookable?: boolean
  /** Real-data tag (migrations/0070). */
  popularity?: PublicProductTag
}) {
  return (
    <article
      style={themeStyle(product.theme)}
      className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-[0_18px_40px_-24px_rgb(22_119_210/0.45)] ring-1 ring-mv-border-soft transition hover:-translate-y-1 hover:shadow-[0_24px_50px_-24px_rgb(22_119_210/0.55)] hover:ring-[var(--p-from)]/60"
    >
      <div className="relative">
        <span aria-hidden className="absolute inset-x-0 bottom-0 z-10 h-1.5 bg-[linear-gradient(90deg,var(--p-from),var(--p-to))]" />
        <ProductVisual
          image={product.image}
          badge={product.badge}
          placeName={destination.name}
          sizes="(min-width: 1280px) 380px, (min-width: 640px) 50vw, 100vw"
          className="aspect-[4/3]"
        />
        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-mv-brand-blue shadow-sm">{product.badge}</span>
        {product.logo ? (
          <span className="absolute right-3 top-3 flex h-10 items-center rounded-xl bg-white/95 px-2.5 shadow-sm">
            <SmartImage src={product.logo.src} fallbackSrc={product.logo.fallbackSrc} alt={product.logo.alt} width={96} height={32} className="h-6 w-auto object-contain" />
          </span>
        ) : (
          product.featured &&
          !popularity && <span className="absolute right-4 top-4 rounded-full bg-mv-offer-red px-3 py-1 text-xs font-semibold text-white shadow-sm">Nổi bật</span>
        )}
        {popularity && <PopularityBadge tag={popularity} className={cn('absolute right-3 z-10', product.logo ? 'top-16' : 'top-4')} />}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="flex items-center gap-1.5 text-xs font-medium text-mv-slate">
          <MapPin className="size-3.5 text-mv-sky-cyan" aria-hidden />
          {destination.name}, {destination.region}
          {product.provider && <span className="text-mv-slate/60">· {product.provider}</span>}
        </p>
        <h3 className="mt-2 font-display text-lg font-bold leading-snug text-mv-deep-navy">
          <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
            {product.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-mv-slate">{product.summary}</p>
        <ul className="mt-4 space-y-1.5">
          {product.highlights.slice(0, 3).map((h) => (
            <li key={h} className="flex items-start gap-2 text-sm text-mv-deep-navy">
              <Check className="mt-0.5 size-4 shrink-0 text-[var(--p-from)]" aria-hidden />
              {h}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <span className="text-sm font-semibold text-mv-ticket-orange">{bookable ? 'Vé điện tử, đặt trực tuyến' : 'Giá theo ngày đi'}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-mv-ticket-orange/10 px-4 py-2 text-sm font-semibold text-mv-ticket-orange transition group-hover:bg-mv-ticket-orange group-hover:text-white">
            {bookable ? 'Xem & đặt vé' : 'Nhận báo giá'}
            <ArrowRight className="size-4" aria-hidden />
          </span>
        </div>
      </div>
    </article>
  )
}

export function ContactButtons({
  quoteHref,
  bookHref,
  bookLabel = 'Đặt vé ngay',
  className,
}: {
  quoteHref: string
  /** External booking link; when set it replaces "Nhận báo giá" as the main button. */
  bookHref?: string
  bookLabel?: string
  className?: string
}) {
  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:flex-wrap', className)}>
      {bookHref ? (
        <a href={bookHref} target="_blank" rel="noopener" data-book-external="" className={ctaPrimary}>
          <Ticket className="size-5" aria-hidden />
          {bookLabel}
          <ExternalLink className="size-4 opacity-80" aria-hidden />
        </a>
      ) : (
        <a href={quoteHref} className={ctaPrimary}>
          <Ticket className="size-5" aria-hidden />
          Nhận báo giá
        </a>
      )}
      <a href={SHOWROOM_HOTLINE_TEL} className={ctaSecondary}>
        <Phone className="size-5" aria-hidden />
        Gọi {SHOWROOM_HOTLINE_DISPLAY}
      </a>
      <a href={SHOWROOM_ZALO_HREF} target="_blank" rel="noopener noreferrer" className={ctaSecondary}>
        <MessageCircle className="size-5" aria-hidden />
        Nhắn Zalo
      </a>
    </div>
  )
}

/**
 * Native <details>/<summary>: every answer is in the server HTML (good for
 * search engines and for FAQPage structured data), works without JS.
 */
export function FaqList({ items }: { items: { id: string; question: string; answer: string }[] }) {
  return (
    <div className="divide-y divide-mv-border-soft overflow-hidden rounded-2xl bg-white ring-1 ring-mv-border-soft">
      {items.map((item) => (
        <details key={item.id} id={item.id} className="group/faq">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-5 py-4 text-left font-semibold text-mv-deep-navy transition hover:bg-mv-ice-blue [&::-webkit-details-marker]:hidden">
            <h3 className="text-base">{item.question}</h3>
            <ChevronDown className="mt-0.5 size-5 shrink-0 text-mv-journey-blue transition group-open/faq:rotate-180" aria-hidden />
          </summary>
          <p className="px-5 pb-5 text-[0.95rem] leading-relaxed text-mv-slate">{item.answer}</p>
        </details>
      ))}
    </div>
  )
}

export function DestinationThumb({ destination }: { destination: ShowroomDestination }) {
  if (destination.image) {
    return (
      <span className="relative block size-16 shrink-0 overflow-hidden rounded-2xl shadow-md ring-4 ring-white sm:size-20">
        <SmartImage src={destination.image.src} fallbackSrc={destination.image.fallbackSrc} alt={destination.image.alt} fill sizes="80px" className="object-cover" />
      </span>
    )
  }
  return (
    <span aria-hidden className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#d9f0ff] to-[#fff3dc] text-mv-journey-blue shadow-md ring-4 ring-white sm:size-20">
      <MapPin className="size-7" />
    </span>
  )
}
