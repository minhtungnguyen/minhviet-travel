import { PhotoCountButton, PhotoGallery, PhotoTrigger } from '@/components/media/photo-gallery'
import { viewerPhotos } from '@/lib/media/viewer-photos'
import { SmartImage } from '@/components/showroom/smart-image'
import Link from 'next/link'
import { ArrowRight, Check, ExternalLink, MapPin, Phone, Sparkles, Ticket } from 'lucide-react'
import type { ShowroomGroup } from '@/lib/showroom/catalog-repository'
import type { ShowroomPageContent } from '@/lib/showroom/page-content'
import { SHOWROOM_HOTLINE_DISPLAY, SHOWROOM_HOTLINE_TEL } from '@/lib/showroom/page-content'
import type { ShowroomDestination, ShowroomProduct } from '@/lib/showroom/schema'
import { Breadcrumbs, ProductVisual, SectionTitle, ctaPrimary, ctaSecondary, themeStyle } from '@/components/showroom/showroom-ui'

/*
 * Vé vui chơi only: a colorful park showcase. Every "Đặt vé" button leaves
 * for the ticket site (vevuichoi.vn) through `content.booking.href`, tagged
 * with the button's placement and the park.
 */

type Park = { product: ShowroomProduct; destination: ShowroomDestination }

function parksOf(groups: ShowroomGroup[]): Park[] {
  return groups.flatMap((g) => g.products.map((product) => ({ product, destination: g.destination })))
}

export function bookHref(content: ShowroomPageContent, placement: string, product?: ShowroomProduct) {
  if (!content.booking) return '#bao-gia'
  return content.booking.href(product ? `${placement}-${product.slug}` : placement, product?.bookingPath)
}

/* ------------------------------------------------------------------ */
/* Hero: sunny gradient + photo mosaic of four parks                   */
/* ------------------------------------------------------------------ */

export function TicketHero({ content, groups }: { content: ShowroomPageContent; groups: ShowroomGroup[] }) {
  const parks = parksOf(groups)
  const mosaic = parks.filter((p) => p.product.image && p.product.featured).slice(0, 4)
  const brands = [...new Set(parks.map((p) => (p.product.provider?.startsWith('Sun World') ? 'Sun World' : p.product.provider)).filter(Boolean))]
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(160deg,#fff3dc_0%,#ffe9f1_35%,#e3f4ff_70%,#ffffff_100%)]">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-20 top-32 size-72 rounded-full bg-[#ffb648]/30 blur-3xl" />
        <div className="absolute right-[-6rem] top-20 size-96 rounded-full bg-[#ff5fa2]/20 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 size-80 rounded-full bg-[#25a9e0]/20 blur-3xl" />
      </div>
      <div className="container-mv relative grid grid-cols-1 items-center gap-12 pb-16 pt-36 lg:grid-cols-[1fr_1.05fr] lg:pb-20 lg:pt-52">
        <div className="min-w-0">
          <Breadcrumbs items={[{ label: 'Trang chủ', href: '/' }, { label: content.label }]} />
          <p className="inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-1.5 text-sm font-semibold text-[#d4570a] shadow-sm ring-1 ring-[#ffb648]/40">
            <Sparkles className="size-4" aria-hidden />
            {content.hero.pill}
          </p>
          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] text-mv-deep-navy sm:text-5xl lg:text-[3.4rem]">
            {content.hero.titleLead},{' '}
            <span className="bg-[linear-gradient(90deg,#ff7a1a,#ff3d8b_45%,#1677d2)] bg-clip-text text-transparent">{content.hero.titleAccent}</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-mv-slate">{content.hero.description}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a href={bookHref(content, 'hero')} target="_blank" rel="noopener" className={ctaPrimary}>
              <Ticket className="size-5" aria-hidden />
              Đặt vé trên {content.booking?.siteName}
              <ExternalLink className="size-4 opacity-80" aria-hidden />
            </a>
            <a href="#danh-sach" className={ctaSecondary}>
              Xem các khu vui chơi
              <ArrowRight className="size-5" aria-hidden />
            </a>
          </div>
          {brands.length > 0 && (
            <div className="mt-8">
              <p className="text-sm font-semibold text-mv-deep-navy">
                {parks.length} khu vui chơi, {groups.length} điểm đến, các thương hiệu:
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {brands.map((b) => (
                  <li key={b} className="rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-mv-brand-blue shadow-sm ring-1 ring-mv-border-soft">
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="relative grid min-w-0 grid-cols-2 gap-3 sm:gap-4">
          {mosaic.map(({ product, destination }, i) => (
            <Link
              key={product.slug}
              href={`${content.basePath}/${destination.slug}/${product.slug}`}
              style={themeStyle(product.theme)}
              className={`group relative overflow-hidden rounded-3xl shadow-[0_24px_50px_-20px_rgb(22_60_140/0.45)] ring-4 ring-white ${i === 0 ? 'row-span-2 aspect-[3/4]' : 'aspect-[4/3]'} ${i === 3 ? 'col-start-2' : ''}`}
            >
              <SmartImage src={product.image!.src} fallbackSrc={product.image!.fallbackSrc} alt={product.image!.alt} fill priority={i < 2} sizes="(min-width: 1024px) 300px, 50vw" className="object-cover transition duration-500 group-hover:scale-105" />
              <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgb(0_0_0/0.65))]" />
              <span className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
                <span className="block text-xs font-semibold uppercase tracking-wide text-white/85">{destination.name}</span>
                <span className="mt-0.5 block font-display text-sm font-bold leading-tight text-white sm:text-base">{product.provider ?? product.title}</span>
              </span>
              <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-[linear-gradient(90deg,var(--p-from),var(--p-to))]" />
            </Link>
          ))}
          <div className="absolute -bottom-5 left-4 flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
            <span className="flex size-10 items-center justify-center rounded-full bg-mv-ticket-orange/10 text-mv-ticket-orange">
              <Phone className="size-5" aria-hidden />
            </span>
            <a href={SHOWROOM_HOTLINE_TEL} className="leading-tight">
              <span className="block text-xs text-mv-slate">Hỗ trợ đặt vé</span>
              <span className="block font-display text-lg font-bold text-mv-deep-navy">{SHOWROOM_HOTLINE_DISPLAY}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Spotlight: one big colored panel per featured park                  */
/* ------------------------------------------------------------------ */

export function TicketSpotlight({ content, groups }: { content: ShowroomPageContent; groups: ShowroomGroup[] }) {
  const spotlight = parksOf(groups).filter((p) => p.product.featured && p.product.image).slice(0, 4)
  if (spotlight.length === 0) return null
  return (
    <section className="bg-white py-16 lg:py-20">
      <div className="container-mv">
        <SectionTitle eyebrow="Nổi bật" title="Những khu vui chơi nổi bật" description="Mỗi nơi một màu sắc riêng. Lướt xem trải nghiệm đặc trưng rồi đặt vé chỉ với vài bước." />
        <div className="mt-10 space-y-8">
          {spotlight.map(({ product, destination }, i) => {
            const href = `${content.basePath}/${destination.slug}/${product.slug}`
            const experiences = product.experiences.length > 0 ? product.experiences.slice(0, 3) : product.highlights.slice(0, 3).map((h) => ({ title: h, text: '' }))
            return (
              <article
                key={product.slug}
                style={themeStyle(product.theme)}
                className="grid grid-cols-1 overflow-hidden rounded-[2rem] bg-[linear-gradient(135deg,var(--p-from),var(--p-to))] shadow-[0_30px_60px_-30px_rgb(22_60_140/0.5)] lg:grid-cols-2"
              >
                <div className={`relative min-h-64 lg:min-h-[26rem] ${i % 2 === 1 ? 'lg:order-2' : ''}`}>
                  <SmartImage src={product.image!.src} fallbackSrc={product.image!.fallbackSrc} alt={product.image!.alt} fill sizes="(min-width: 1024px) 640px, 100vw" className="object-cover" />
                  {product.logo && (
                    <span className="absolute left-4 top-4 flex h-12 items-center rounded-2xl bg-white/95 px-3 shadow">
                      <SmartImage src={product.logo.src} fallbackSrc={product.logo.fallbackSrc} alt={product.logo.alt} width={120} height={40} className="h-8 w-auto object-contain" />
                    </span>
                  )}
                </div>
                <div className="flex min-w-0 flex-col justify-center p-7 text-white sm:p-10">
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold uppercase tracking-[0.14em] text-white/85">
                    <MapPin className="size-4" aria-hidden />
                    {destination.name}, {destination.region}
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-extrabold leading-tight sm:text-3xl">{product.title}</h3>
                  <p className="mt-3 text-base leading-relaxed text-white/90">{product.summary}</p>
                  <ul className="mt-5 space-y-2.5">
                    {experiences.map((e) => (
                      <li key={e.title} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 size-5 shrink-0 rounded-full bg-white/25 p-0.5" aria-hidden />
                        <span>
                          <span className="font-semibold">{e.title}</span>
                          {e.text && <span className="text-white/85">: {e.text}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                    <a
                      href={bookHref(content, 'spotlight', product)}
                      target="_blank"
                      rel="noopener"
                      data-book-external={href}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-[var(--p-from)] shadow-lg transition hover:-translate-y-0.5"
                    >
                      <Ticket className="size-5" aria-hidden />
                      Đặt vé
                      <ExternalLink className="size-4 opacity-70" aria-hidden />
                    </a>
                    <Link href={href} className="inline-flex items-center justify-center gap-2 rounded-full border border-white/60 px-6 py-3 font-semibold text-white transition hover:bg-white/15">
                      Xem chi tiết
                      <ArrowRight className="size-5" aria-hidden />
                    </Link>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Detail page extras: gallery + experiences                           */
/* ------------------------------------------------------------------ */

export function ParkGallery({ product, destination }: { product: ShowroomProduct; destination: ShowroomDestination }) {
  const photos = [product.image, ...product.gallery].filter((p): p is NonNullable<typeof p> => Boolean(p))
  if (photos.length < 2) return null
  return (
    <section className="bg-white pt-14" style={themeStyle(product.theme)}>
      <div className="container-mv">
        <PhotoGallery photos={viewerPhotos(photos, product.title)} title={product.title}>
        <div className="relative grid grid-cols-2 gap-3 sm:grid-cols-4 sm:grid-rows-2 sm:gap-4">
          {photos.slice(0, 5).map((photo, i) => (
            <PhotoTrigger key={photo.src} index={i} label={photo.alt} className={`rounded-3xl ${i === 0 ? 'col-span-2 row-span-2 aspect-[4/3] sm:aspect-auto' : 'aspect-[4/3]'}`}>
              <ProductVisual image={photo} badge={product.badge} placeName={destination.name} sizes={i === 0 ? '(min-width: 640px) 50vw, 100vw' : '25vw'} className="absolute inset-0" />
            </PhotoTrigger>
          ))}
          {photos.length > 5 && <PhotoCountButton />}
        </div>
        </PhotoGallery>
      </div>
    </section>
  )
}

export function ParkExperiences({ product }: { product: ShowroomProduct }) {
  if (product.experiences.length === 0) return null
  return (
    <section className="bg-white pt-14" style={themeStyle(product.theme)}>
      <div className="container-mv">
        <h2 className="font-display text-2xl font-bold text-mv-deep-navy sm:text-3xl">Trải nghiệm không nên bỏ lỡ</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {product.experiences.map((e, i) => (
            <li key={e.title} className="relative overflow-hidden rounded-3xl bg-[linear-gradient(160deg,var(--p-from),var(--p-to))] p-6 text-white shadow-[0_20px_40px_-24px_rgb(22_60_140/0.6)]">
              <span className="font-display text-4xl font-extrabold text-white/30">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="mt-2 font-display text-lg font-bold">{e.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-white/90">{e.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
