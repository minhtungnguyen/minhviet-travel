import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Quote } from 'lucide-react'
import { getHomepageContent } from '@/lib/cms/client'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { yearOf } from '@/lib/site-info/site-info'
import { CapabilityProfileButton } from '@/components/site/capability-profile-button'
import { SectionHeading } from '@/components/homepage/section-heading'
import { Reveal } from '@/components/homepage/reveal'
import { formatVerifiedStat } from '@/components/homepage/verified-stat'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { BrandCapabilityContent } from '@/types/homepage'

/**
 * Brief item 04: "Hành trình và năng lực Minh Việt Travel".
 *
 * Every word and photo comes from Admin → Nội dung trang → Trang chủ →
 * "Hành trình & năng lực". The two milestone years come from Admin → Cài
 * đặt → Công ty, and the figures from the stats strip, so a fact is typed
 * in one place only. The leadership message stays hidden until its
 * "Đã được lãnh đạo duyệt" box is ticked and it has a text and a name.
 */
export async function BrandCenterSection() {
  const [{ brandCenter, trustStrip }, site] = await Promise.all([getHomepageContent(), getSiteInfo()])
  const { leaderMessage: leader, journey, capability } = brandCenter
  const showLeader = leader.approved && leader.message.trim() !== '' && leader.name.trim() !== ''
  const paragraphs = leader.message
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  // Greeting + first paragraph always visible; the rest folds away on the homepage.
  const leadParas = paragraphs.slice(0, 2)
  const moreParas = paragraphs.slice(2)
  const founded = site.company.foundedDate
  const milestones = [
    { year: yearOf(founded) || founded, detail: founded, label: journey.foundedLabel },
    { year: site.company.brandSinceYear, detail: '', label: journey.brandLabel },
  ].filter((m) => m.year)

  return (
    <section
      aria-labelledby="brand-center-title"
      className="section-py-md relative overflow-hidden border-t border-border bg-gradient-to-b from-mv-sky-cyan/10 via-background to-background"
    >
      <div className="container-mv relative">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <SectionHeading
            headingId="brand-center-title"
            eyebrow={brandCenter.eyebrow}
            title={brandCenter.title}
            description={brandCenter.description}
            className="max-w-2xl"
          />
          <div className="hidden shrink-0 gap-3 md:flex">
            <CapabilityProfileButton />
            <Button variant="outline" size="default" render={<Link href={brandCenter.cta.href} />}>
              {brandCenter.cta.label} <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>

        {showLeader && (
          <Reveal className="mt-8">
            <figure className="grid overflow-hidden rounded-3xl border border-mv-gold/30 bg-gradient-to-br from-white via-white to-mv-sky-cyan/10 shadow-soft lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              {leader.image && (
                <div className="relative aspect-[4/3] lg:aspect-auto lg:min-h-[420px]">
                  <Image
                    src={leader.image.src}
                    alt={leader.image.alt}
                    fill
                    sizes="(min-width: 1024px) 40vw, 100vw"
                    className="object-cover object-[50%_25%]"
                  />
                </div>
              )}
              <div className={cn('flex flex-col justify-center p-6 sm:p-10', !leader.image && 'lg:col-span-2')}>
                <span className="w-fit rounded-full bg-mv-gold/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-mv-gold-deep">
                  {leader.category}
                </span>
                {leader.headline && (
                  <blockquote className="relative mt-5 pl-9">
                    <Quote className="absolute left-0 top-0.5 size-6 text-mv-gold" aria-hidden />
                    <p className="text-balance font-display text-xl font-bold leading-snug text-mv-deep-navy sm:text-2xl">
                      {leader.headline}
                    </p>
                  </blockquote>
                )}
                <div className="mt-5 space-y-3 text-pretty leading-relaxed text-foreground/80">
                  {leadParas.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
                {moreParas.length > 0 && (
                  <details className="group/more mt-3">
                    <summary className="cursor-pointer list-none text-sm font-semibold text-mv-journey-blue hover:underline [&::-webkit-details-marker]:hidden">
                      <span className="group-open/more:hidden">Đọc toàn bộ thông điệp</span>
                      <span className="hidden group-open/more:inline">Thu gọn</span>
                    </summary>
                    <div className="mt-3 space-y-3 text-pretty leading-relaxed text-foreground/80">
                      {moreParas.map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </div>
                  </details>
                )}
                <figcaption className="mt-6 border-t border-border pt-5">
                  {leader.signOff && <p className="text-sm italic text-muted-foreground">{leader.signOff}</p>}
                  <p className="mt-1 font-display text-lg font-bold text-mv-deep-navy">{leader.name}</p>
                  {leader.jobTitle && <p className="text-sm text-muted-foreground">{leader.jobTitle}</p>}
                </figcaption>
              </div>
            </figure>
          </Reveal>
        )}

        <div className="mt-8 grid gap-5 lg:grid-cols-12">
          {/* Hành trình hình thành và phát triển */}
          <Reveal className="lg:col-span-5">
            <article className="flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
              <Link href={journey.link.href} className="group relative block aspect-[16/10] overflow-hidden">
                <Image
                  src={journey.image.src}
                  alt={journey.image.alt}
                  fill
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover transition-transform duration-mv-slow ease-mv-standard group-hover:scale-[1.035]"
                />
                <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-mv-deep-navy/50 to-transparent" />
                <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-mv-deep-navy shadow-sm">{journey.category}</span>
              </Link>
              <div className="flex flex-1 flex-col p-6 sm:p-7">
                <h3 className="text-balance font-display text-xl font-bold text-mv-deep-navy sm:text-2xl">{journey.title}</h3>
                <p className="mt-2 text-pretty text-muted-foreground">{journey.description}</p>
                <ol className="mt-6 space-y-4 border-l-2 border-mv-sky-cyan/50 pl-5">
                  {milestones.map((m) => (
                    <li key={m.label} className="relative">
                      <span className="absolute -left-[27px] top-1.5 size-3 rounded-full bg-mv-gold ring-4 ring-card" aria-hidden />
                      <p className="font-display text-2xl font-extrabold leading-none text-mv-brand-blue">{m.year}</p>
                      <p className="mt-1 text-sm font-medium text-foreground">
                        {m.label}
                        {m.detail && m.detail !== m.year && <span className="font-normal text-muted-foreground"> · {m.detail}</span>}
                      </p>
                    </li>
                  ))}
                </ol>
                <Link
                  href={journey.link.href}
                  className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-semibold text-mv-journey-blue hover:underline"
                >
                  {journey.link.label} <ArrowUpRight className="size-4" />
                </Link>
              </div>
            </article>
          </Reveal>

          {/* Năng lực tổ chức đoàn trong nước và quốc tế */}
          <Reveal delay={0.08} className="lg:col-span-7">
            <article className="flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
              <PhotoMosaic images={capability.images} />
              <div className="flex flex-1 flex-col p-6 sm:p-7">
                <Badge variant="neutral" className="w-fit">{capability.category}</Badge>
                <h3 className="mt-2 text-balance font-display text-xl font-bold text-mv-deep-navy sm:text-2xl">{capability.title}</h3>
                <p className="mt-2 text-pretty text-muted-foreground">{capability.description}</p>
                <dl className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
                  {trustStrip.stats.map((stat) => {
                    const { main, suffix } = formatVerifiedStat(stat)
                    return (
                      <div key={stat.id} className="rounded-2xl bg-mv-sky-cyan/10 px-2.5 py-3 sm:px-4" title={`Nguồn: ${stat.source} · ${stat.asOf}`}>
                        <dt className="sr-only">{stat.label}</dt>
                        <dd className="whitespace-nowrap font-display text-lg font-extrabold tracking-tight text-mv-brand-blue sm:text-2xl">
                          {main}
                          {suffix && <span className="text-mv-gold">{suffix}</span>}
                        </dd>
                        <dd className="mt-0.5 text-xs leading-snug text-muted-foreground sm:text-sm" aria-hidden>
                          {stat.label}
                        </dd>
                      </div>
                    )
                  })}
                </dl>
                <Link
                  href={capability.link.href}
                  className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-semibold text-mv-journey-blue hover:underline"
                >
                  {capability.link.label} <ArrowUpRight className="size-4" />
                </Link>
              </div>
            </article>
          </Reveal>
        </div>

        <div className="mt-6 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center md:hidden">
          <CapabilityProfileButton />
          <Button variant="outline" size="default" render={<Link href={brandCenter.cta.href} />}>
            {brandCenter.cta.label} <ArrowRight className="size-4" />
          </Button>
        </div>
      </div>
    </section>
  )
}

/**
 * 1 to 4 photos. Phone: one wide photo with the others in a row below.
 * Tablet/desktop: one large photo on the left, the others stacked beside it.
 */
function PhotoMosaic({ images }: { images: BrandCapabilityContent['images'] }) {
  const [first, ...rest] = images
  const n = rest.length
  return (
    <div className={cn('grid grid-cols-1 gap-1.5 p-1.5', n > 0 && 'sm:h-[340px] sm:grid-cols-5')}>
      <Tile image={first} className={cn('h-[210px] sm:h-auto', n > 0 ? 'sm:col-span-3' : 'sm:h-[340px]')} sizes="(min-width: 1024px) 35vw, (min-width: 640px) 60vw, 100vw" />
      {n > 0 && (
        <div
          className={cn(
            'grid h-[96px] gap-1.5 sm:col-span-2 sm:h-auto sm:grid-cols-1',
            n === 1 ? 'grid-cols-1 sm:grid-rows-1' : n === 2 ? 'grid-cols-2 sm:grid-rows-2' : 'grid-cols-3 sm:grid-rows-3',
          )}
        >
          {rest.map((img, i) => (
            <Tile key={img.src + i} image={img} small sizes="(min-width: 1024px) 22vw, (min-width: 640px) 40vw, 33vw" />
          ))}
        </div>
      )}
    </div>
  )
}

function Tile({
  image,
  className,
  sizes,
  small = false,
}: {
  image: BrandCapabilityContent['images'][number]
  className?: string
  sizes: string
  small?: boolean
}) {
  return (
    <div className={cn('group relative overflow-hidden rounded-[18px]', className)}>
      <Image
        src={image.src}
        alt={image.alt}
        fill
        sizes={sizes}
        className="object-cover transition-transform duration-mv-slow ease-mv-standard group-hover:scale-[1.04]"
      />
      {image.label && (
        <span className={cn(
            'absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-mv-deep-navy shadow-sm backdrop-blur sm:text-xs',
            small && 'hidden sm:block',
          )}
        >
          {image.label}
        </span>
      )}
    </div>
  )
}
