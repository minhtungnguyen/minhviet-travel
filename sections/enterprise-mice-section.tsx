import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Camera, Sparkles } from 'lucide-react'
import { getHomepageContent } from '@/lib/cms/client'
import { Button } from '@/components/ui/button'
import { VerifiedStat } from '@/components/homepage/verified-stat'
import { Reveal } from '@/components/homepage/reveal'
import type { HomepageContent } from '@/types/homepage'

/**
 * Kept prominent, early in the page — Corporate Excellence remains the
 * #1 priority persona per Volume 01 Ch.8, even with AI/consumer content
 * elsewhere on the page.
 */
export async function EnterpriseMiceSection() {
  const { enterpriseMice } = await getHomepageContent()
  const { moments } = enterpriseMice

  return (
    <section className="section-py-md border-t border-mv-border-soft bg-background">
      <div className="container-mv">
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl shadow-soft-lg">
            {/* Background layer: absolutely filled behind the content, never
                dictates section height — the content column below does.
                This is what guarantees the badge/CTA safe area can never be
                clipped, regardless of how tall the copy gets at a given
                viewport width. */}
            <div className="absolute inset-0">
              <Image
                src={enterpriseMice.image.src}
                alt={enterpriseMice.image.alt}
                fill
                sizes="100vw"
                className="object-cover"
              />
              {/* Sprint UI-02: navy-blue tinted overlay (Brand Blue tail)
                  instead of a flat near-black fade — keeps this as the
                  section's one deliberately dark, formal surface without
                  reading as pure black. */}
              <div className="absolute inset-0 bg-gradient-mv-mice" />
            </div>

            {/* Content column: min-h matches the prior visual height as a
                floor, but the column is in normal flow so it grows (and the
                background above grows with it via inset-0) instead of
                clipping when copy exceeds that floor. pt/pb are the
                dedicated top/bottom safe-area — always honored exactly,
                px stays in sync with the rest of the Hero's left safe area. */}
            <div className="relative flex min-h-[480px] items-center lg:min-h-[520px]">
              <div className="max-w-xl px-8 pb-12 pt-8 sm:px-12 sm:pb-14 sm:pt-9 lg:px-16 lg:pb-16 lg:pt-10">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-paper ring-1 ring-white/20">
                  <Sparkles className="size-3.5 text-mv-mice-gold" />
                  {enterpriseMice.badge}
                </span>
                <h2 className="mt-4 text-balance font-display text-3xl font-bold leading-[1.1] tracking-tight text-paper sm:text-4xl lg:text-[2.75rem]">
                  {enterpriseMice.title}
                </h2>
                <p className="mt-3 max-w-md text-pretty leading-relaxed text-paper/90">
                  {enterpriseMice.description}
                </p>

                <p className="mt-5 max-w-md text-pretty text-sm leading-relaxed text-paper/85 border-t border-paper/25 pt-5">
                  {enterpriseMice.story}
                </p>

                <p className="mt-4 max-w-md text-pretty text-[11px] font-semibold uppercase tracking-wide text-mv-gold-light">
                  {enterpriseMice.process.join(' · ')}
                </p>

                <div className="mt-5">
                  <VerifiedStat stat={enterpriseMice.proofStat} onDark />
                </div>

                <Button variant="journey" size="lg" className="mt-6" render={<Link href={enterpriseMice.cta.href} />}>
                  {enterpriseMice.cta.label} <ArrowUpRight className="size-5" />
                </Button>
              </div>
            </div>
          </div>
        </Reveal>

        {moments.show && moments.images.length > 0 && <EventMomentsStrip moments={moments} />}
      </div>
    </section>
  )
}

/**
 * Dải ảnh sự kiện thật ngay dưới khối MICE: chỉ ảnh, không tiêu đề dài, không
 * tên khách hàng. Điện thoại/máy tính bảng vuốt ngang (ảnh kế tiếp lộ một phần
 * để gợi ý vuốt); máy tính bàn xếp đủ một hàng. Ảnh và nút sửa trong
 * Admin → Nội dung trang → Trang chủ → Doanh nghiệp & MICE → Dải ảnh sự kiện.
 */
function EventMomentsStrip({ moments }: { moments: HomepageContent['enterpriseMice']['moments'] }) {
  return (
    <Reveal className="mt-6 sm:mt-8">
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-mv-offer-red via-mv-ticket-orange to-mv-gold px-3 py-1.5 text-[13px] font-semibold sm:gap-2 sm:px-3.5 sm:text-sm text-white shadow-soft">
          <Camera className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{moments.label}</span>
        </span>
        <Link
          href={moments.cta.href}
          className="group inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1.5 sm:gap-1.5 sm:px-3 text-sm font-semibold text-mv-brand-blue transition-colors hover:bg-mv-ice-blue"
        >
          {moments.cta.label}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>

      <ul className="-mx-5 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-2 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0 [&::-webkit-scrollbar]:hidden">
        {moments.images.map((photo, index) => (
          <li key={photo.src} className="w-[72%] shrink-0 snap-start sm:w-[40%] lg:w-auto">
            <Link
              href={moments.cta.href}
              className="group relative block aspect-[4/3] overflow-hidden rounded-2xl bg-mv-ice-blue shadow-soft ring-1 ring-black/5 lg:aspect-[4/5]"
            >
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                // On lg the card is portrait (4/5) while the photos are
                // landscape (~3/2), so object-cover needs ~1.9x the card
                // width to fill its height without upscaling (blurry on the
                // VPS optimizer, 09/12/2026).
                sizes="(min-width: 1024px) 38vw, (min-width: 640px) 45vw, 80vw"
                loading={index < 2 ? 'eager' : 'lazy'}
                className="object-cover transition-transform duration-700 group-hover:scale-[1.05]"
              />
            </Link>
          </li>
        ))}
        <li className="flex w-[40%] shrink-0 snap-start sm:w-[24%] lg:hidden">
          <Link
            href={moments.cta.href}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl bg-mv-ice-blue text-sm font-semibold text-mv-brand-blue ring-1 ring-mv-border-soft"
          >
            <span className="grid size-10 place-items-center rounded-full bg-white shadow-soft">
              <ArrowRight className="size-5" aria-hidden />
            </span>
            {moments.cta.label}
          </Link>
        </li>
      </ul>
    </Reveal>
  )
}
