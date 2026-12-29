import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ChevronRight, Clock, Landmark, MapPin, Sparkles, Users } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { Reveal } from '@/components/mv/reveal'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getHomepageContent } from '@/lib/cms/client'
import { SITE_URL } from '@/constants/seo'
import { HaiPhongNews } from '@/components/hai-phong/hai-phong-news'
import { HaiPhongPrograms } from '@/components/hai-phong/hai-phong-programs'
import { getSamplePrograms } from '@/lib/custom-tour/programs-public'
import { haiPhongPrograms, SAMPLE_PROGRAMS_PATH, toProgramCard } from '@/lib/custom-tour/sample-programs-content'
import { HaiPhongVideos } from '@/components/hai-phong/hai-phong-videos'
import { videoTopics } from '@/lib/hai-phong/hai-phong-videos'
import { categoryPath } from '@/constants/content'
import { getCategoryNews } from '@/lib/content/content-public'
import { cn } from '@/lib/utils'
import { MascotHeading } from '@/components/mascot/mascot-heading'
import { jsonLdText } from '@/lib/seo/json-ld-text'

/**
 * /kham-pha-hai-phong — brief item 07 (with the item 08 block for
 * organisations and foreign experts). Every word and image comes from
 * Admin → Nội dung trang → Khám phá Hải Phòng; the homepage entry block
 * (item 06) reads the same document. No prices are published here.
 */

const PATH = '/kham-pha-hai-phong'

export async function generateMetadata(): Promise<Metadata> {
  const { seo, hero } = await getCmsPageContent('hai-phong')
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: PATH },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `${SITE_URL}${PATH}`,
      locale: 'vi_VN',
      type: 'website',
      images: [{ url: shareImage(hero.image.src), alt: hero.image.alt }],
    },
  }
}

function Eyebrow({ children, light }: { children: React.ReactNode; light?: boolean }) {
  return (
    <p className={cn('inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em]', light ? 'text-mv-sky-cyan' : 'text-mv-journey-blue')}>
      <span className={cn('h-0.5 w-6 rounded-full', light ? 'bg-mv-sky-cyan' : 'bg-mv-gold')} />
      {children}
    </p>
  )
}

function Heading({ eyebrow, title, description, center, light }: { eyebrow: string; title: string; description?: string; center?: boolean; light?: boolean }) {
  return (
    <Reveal className={cn('flex flex-col gap-3', center && 'mx-auto max-w-3xl items-center text-center')}>
      <Eyebrow light={light}>{eyebrow}</Eyebrow>
      <h2 className={cn('text-balance font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl', light ? 'text-white' : 'text-mv-deep-navy')}>{title}</h2>
      {description && <p className={cn('max-w-2xl text-pretty text-base leading-relaxed', light ? 'text-white/80' : 'text-mv-slate')}>{description}</p>}
    </Reveal>
  )
}

function Photo({ src, alt, className, sizes, priority }: { src: string; alt: string; className?: string; sizes: string; priority?: boolean }) {
  return (
    <div className={cn('relative overflow-hidden rounded-2xl bg-mv-ice-blue shadow-soft', className)}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover transition-transform duration-700 hover:scale-[1.04]" />
    </div>
  )
}

export default async function HaiPhongPage() {
  const [c, { finalCta }, library] = await Promise.all([getCmsPageContent('hai-phong'), getHomepageContent(), getSamplePrograms()])
  const programs = c.programs.enabled ? haiPhongPrograms(library).map(toProgramCard) : []
  const news = c.news.enabled ? await getCategoryNews(c.news.categorySlug, c.news.limit) : null

  const topics = videoTopics(c.videos)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: c.itineraries.title,
    itemListElement: c.itineraries.items.map((trip, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'TouristTrip',
        name: `${trip.name} (${trip.duration})`,
        description: trip.subtitle,
        url: `${SITE_URL}${PATH}#${trip.id}`,
        image: `${SITE_URL}${trip.image.src}`,
        provider: { '@type': 'TravelAgency', name: 'Minh Việt Travel', url: SITE_URL },
      },
    })),
  }

  return (
    <SiteChrome>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }} />

      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-mv-deep-navy">
        <Image src={c.hero.image.src} alt={c.hero.image.alt} fill priority sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-mv-deep-navy/90 via-mv-deep-navy/55 to-mv-deep-navy/40" />
        <div className="container-mv flex min-h-[600px] flex-col justify-end pb-14 pt-36 sm:min-h-[680px] lg:pb-20 lg:pt-52">
          <nav aria-label="Breadcrumb" className="mb-5">
            <ol className="flex items-center gap-1.5 text-xs text-white/75">
              <li>
                <Link href="/" className="hover:text-white">
                  Trang chủ
                </Link>
              </li>
              <ChevronRight className="size-3.5" aria-hidden />
              <li className="text-white" aria-current="page">
                Khám phá Hải Phòng
              </li>
            </ol>
          </nav>
          <Eyebrow light>{c.hero.eyebrow}</Eyebrow>
          <h1 className="mt-3 max-w-3xl text-balance font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
            {c.hero.title}
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-base leading-relaxed text-white/85 sm:text-lg">{c.hero.description}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={c.hero.primaryCta.href} className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-mv-deep-navy shadow-soft hover:bg-mv-ice-blue">
              {c.hero.primaryCta.label}
              <ArrowRight className="size-4" />
            </Link>
            <Link href={c.hero.secondaryCta.href} className="inline-flex items-center gap-2 rounded-full border border-white/60 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">
              {c.hero.secondaryCta.label}
            </Link>
          </div>
        </div>
      </section>

      {/* Intro + world heritage */}
      <section className="section-py-lg bg-white">
        <div className="container-mv grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
          <div>
            <MascotHeading spot="spotExplore">
              <Heading eyebrow={c.intro.eyebrow} title={c.intro.title} />
            </MascotHeading>
            <div className="mt-5 flex flex-col gap-4 text-pretty text-base leading-relaxed text-mv-slate">
              {c.intro.body.split(/\n\s*\n/).map((paragraph) => (
                <p key={paragraph.slice(0, 32)}>{paragraph}</p>
              ))}
            </div>
            <p className="mt-6 rounded-xl border-l-4 border-mv-gold bg-mv-cream px-4 py-3 text-sm text-mv-deep-navy">{c.intro.note}</p>
          </div>
          {c.heritage.items.length > 0 && (
            <Reveal className="flex flex-col gap-4">
              <Eyebrow>{c.heritage.eyebrow}</Eyebrow>
              <h2 className="font-display text-2xl font-bold leading-tight text-mv-deep-navy">{c.heritage.title}</h2>
              {c.heritage.items.map((item) => (
                <div key={item.name} className="flex gap-4 rounded-2xl bg-mv-mist-blue p-5 ring-1 ring-mv-border-soft">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-mv-journey-blue shadow-soft">
                    <Landmark className="size-5" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-mv-gold-deep">{item.recognition}</p>
                    <p className="mt-1 font-display text-lg font-bold leading-snug text-mv-deep-navy">{item.name}</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">{item.description}</p>
                  </div>
                </div>
              ))}
            </Reveal>
          )}
        </div>
      </section>

      {/* Three routes */}
      <section id="loi-kham-pha" className="section-py-lg scroll-mt-28 bg-mv-mist-blue">
        <div className="container-mv">
          <Heading eyebrow={c.routes.eyebrow} title={c.routes.title} description={c.routes.description} center />
          <div className="mt-12 flex flex-col gap-16">
            {c.routes.items.map((route, index) => (
              <article key={route.id} id={route.id} className="grid scroll-mt-32 items-center gap-6 lg:grid-cols-2 lg:gap-12">
                <div className={cn('flex flex-col gap-3', index % 2 === 1 && 'lg:order-2')}>
                  <Photo src={route.image.src} alt={route.image.alt} sizes="(min-width: 1024px) 45vw, 100vw" className="aspect-[16/10]" />
                  {route.gallery.length > 0 && (
                    <div className="grid grid-cols-3 gap-3">
                      {route.gallery.slice(0, 3).map((photo) => (
                        <Photo key={photo.src} src={photo.src} alt={photo.alt} sizes="(min-width: 1024px) 15vw, 33vw" className="aspect-[4/3] rounded-xl" />
                      ))}
                    </div>
                  )}
                </div>
                <Reveal className="flex flex-col gap-4">
                  <p className="font-display text-5xl font-extrabold text-mv-journey-blue/20">{String(index + 1).padStart(2, '0')}</p>
                  <h3 className="-mt-2 font-display text-3xl font-extrabold leading-tight text-mv-deep-navy">{route.title}</h3>
                  <p className="text-pretty text-base leading-relaxed text-mv-slate">{route.description}</p>
                  {route.places.length > 0 && (
                    <ul className="flex flex-wrap gap-2">
                      {route.places.map((place) => (
                        <li key={place} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-mv-deep-navy ring-1 ring-mv-border-soft">
                          <MapPin className="size-3.5 text-mv-journey-blue" />
                          {place}
                        </li>
                      ))}
                    </ul>
                  )}
                  {news?.children
                    .filter((g) => g.slug === route.newsCategorySlug)
                    .map((g) => (
                      <Link key={g.slug} href={categoryPath(g.slug)} className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-mv-journey-blue hover:underline">
                        {c.news.routeLinkLabel} {g.name}
                        <ArrowRight className="size-4" aria-hidden />
                      </Link>
                    ))}
                </Reveal>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Itineraries */}
      <section id="hanh-trinh" className="section-py-lg scroll-mt-28 bg-white">
        <div className="container-mv">
          <Heading eyebrow={c.itineraries.eyebrow} title={c.itineraries.title} description={c.itineraries.description} center />
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {c.itineraries.items.map((trip) => (
              <article key={trip.id} id={trip.id} className="flex scroll-mt-32 flex-col overflow-hidden rounded-2xl bg-white shadow-soft-lg ring-1 ring-mv-border-soft">
                <div className="relative aspect-[16/10]">
                  <Image src={trip.image.src} alt={trip.image.alt} fill sizes="(min-width: 1024px) 31vw, 100vw" className="object-cover" />
                  <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-mv-deep-navy shadow-soft">
                    <Clock className="size-3.5 text-mv-journey-blue" />
                    {trip.duration}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-4 p-6">
                  <div>
                    <h3 className="font-display text-xl font-bold leading-snug text-mv-deep-navy">{trip.name}</h3>
                    <p className="mt-1 text-sm text-mv-slate">{trip.subtitle}</p>
                  </div>
                  <p className="flex gap-2 text-sm text-mv-deep-navy">
                    <Users className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" />
                    <span>{trip.audience}</span>
                  </p>
                  <div className="flex flex-col gap-2">
                    {trip.days.map((day, index) => (
                      <details key={day.label} open={index === 0} className="group rounded-xl bg-mv-mist-blue px-4 py-3 open:pb-4">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-mv-deep-navy [&::-webkit-details-marker]:hidden">
                          <span>
                            <span className="text-mv-journey-blue">{day.label}</span> · {day.title}
                          </span>
                          <ChevronRight className="size-4 shrink-0 transition-transform group-open:rotate-90" />
                        </summary>
                        <ul className="mt-3 flex flex-col gap-2 border-l-2 border-mv-journey-blue/30 pl-4 text-sm leading-relaxed text-mv-slate">
                          {day.stops.map((stop) => (
                            <li key={stop}>{stop}</li>
                          ))}
                        </ul>
                      </details>
                    ))}
                  </div>
                  {trip.highlights.length > 0 && (
                    <ul className="flex flex-col gap-1.5 text-sm text-mv-deep-navy">
                      {trip.highlights.map((highlight) => (
                        <li key={highlight} className="flex gap-2">
                          <Sparkles className="mt-0.5 size-4 shrink-0 text-mv-gold-deep" />
                          {highlight}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-auto flex flex-col gap-2 border-t border-mv-border-soft pt-4">
                    <p className="text-xs text-mv-slate">{c.itineraries.priceNote}</p>
                    <Link href={trip.cta.href} className="inline-flex items-center justify-center gap-2 rounded-full bg-mv-journey-blue px-5 py-3 text-sm font-semibold text-white hover:bg-mv-deep-navy">
                      {trip.cta.label}
                      <ArrowRight className="size-4" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Sample tours: the Hải Phòng programmes of Admin → Tour đoàn thiết kế riêng */}
      {programs.length > 0 && (
        <section id="tour-mau" className="section-py-lg scroll-mt-28 bg-mv-cream">
          <div className="container-mv">
            <Heading eyebrow={c.programs.eyebrow} title={c.programs.title} description={c.programs.description || undefined} center />
            <HaiPhongPrograms
              programs={programs}
              listing={library.listing}
              allLabel={c.programs.allLabel}
              initialCount={c.programs.initialCount}
              moreLabel={c.programs.moreLabel}
              library={{ label: c.programs.libraryLabel, href: SAMPLE_PROGRAMS_PATH }}
            />
          </div>
        </section>
      )}

      {/* Videos: hidden until one YouTube link is pasted in Admin */}
      {topics.length > 0 && (
        <section id="video" className="section-py-lg scroll-mt-28 bg-mv-deep-navy">
          <div className="container-mv">
            <Heading eyebrow={c.videos.eyebrow} title={c.videos.title} description={c.videos.description || undefined} center light />
            <HaiPhongVideos topics={topics} allLabel={c.videos.allLabel} />
          </div>
        </section>
      )}

      {/* News of the Hải Phòng categories: hidden until one article is published */}
      {news && (
        <section id="tin-tuc" className="section-py-lg scroll-mt-28 bg-mv-mist-blue">
          <div className="container-mv">
            <Heading eyebrow={c.news.eyebrow} title={c.news.title} description={c.news.description || undefined} center />
            <HaiPhongNews parent={news.parent} items={news.children} allLabel={c.news.allLabel} moreLabel={c.news.moreLabel} />
          </div>
        </section>
      )}

      {/* Organisations & foreign experts (brief item 08) */}
      <section id="doanh-nghiep" className="section-py-lg scroll-mt-28 bg-mv-cream">
        <div className="container-mv grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
          <div className="flex flex-col gap-6">
            <Heading eyebrow={c.business.eyebrow} title={c.business.title} description={c.business.description} />
            <div className="grid gap-3">
              {c.business.audiences.map((audience) => (
                <div key={audience.title} className="rounded-2xl bg-white p-5 shadow-soft ring-1 ring-mv-border-soft">
                  <p className="font-display text-lg font-bold text-mv-deep-navy">{audience.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-mv-slate">{audience.description}</p>
                </div>
              ))}
            </div>
          </div>
          <Reveal className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-soft-lg ring-1 ring-mv-border-soft sm:p-8">
            <p className="font-display text-xl font-bold text-mv-deep-navy">{c.business.servicesTitle}</p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {c.business.services.map((service) => (
                <li key={service.title} className="rounded-xl bg-mv-mist-blue p-4">
                  <p className="font-semibold text-mv-deep-navy">{service.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-mv-slate">{service.description}</p>
                </li>
              ))}
            </ul>
            <p className="text-xs text-mv-slate">{c.business.note}</p>
            <Link href={c.business.cta.href} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-mv-journey-blue px-5 py-3 text-sm font-semibold text-white hover:bg-mv-deep-navy sm:w-fit">
              {c.business.cta.label}
              <ArrowRight className="size-4" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Lead form */}
      <section id="tu-van" className="section-py-lg scroll-mt-28 bg-white">
        <div className="container-mv">
          <div className="mx-auto max-w-2xl">
            <Heading eyebrow={c.consult.eyebrow} title={c.consult.title} description={c.consult.description} center />
            <div className="mt-8">
              <ConsultationTabs
                content={finalCta}
                serviceOptions={c.consult.serviceOptions}
                prefill={{ source: 'HAI_PHONG', landingIntent: 'HAI_PHONG_THEME', serviceType: 'HAI_PHONG_TOUR' }}
              />
            </div>
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
