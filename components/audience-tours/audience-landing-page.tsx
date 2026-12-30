import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { FaqSideRails } from '@/components/promo/faq-side-rails'
import Link from 'next/link'
import { ServiceVideos } from '@/components/content/service-videos'
import {
  ArrowRight,
  Award,
  Baby,
  Briefcase,
  CalendarDays,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Flag,
  Handshake,
  Heart,
  Hotel,
  Info,
  Map,
  Plane,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { PhotoGallery, PhotoTrigger } from '@/components/media/photo-gallery'
import { viewerPhotos } from '@/lib/media/viewer-photos'
import { SiteChrome } from '@/components/site/site-chrome'
import { Reveal } from '@/components/mv/reveal'
import { PromoSlot } from '@/components/promo/promo-slot'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getHomepageContent } from '@/lib/cms/client'
import { getSiteMenu } from '@/lib/site-menu/get-site-menu'
import { menuParentOf } from '@/lib/site-menu/menu-breadcrumb'
import { AUDIENCE_CMS_PAGES, type AudiencePageKey } from '@/lib/audience-tours/cms-pages'
import type { AudiencePageContent } from '@/lib/audience-tours/audience-page-content'
import { SITE_URL } from '@/constants/seo'
import { cn } from '@/lib/utils'
import { jsonLdText } from '@/lib/seo/json-ld-text'

/**
 * One template for the audience pages of brief mục 16 (Tour doanh nghiệp,
 * Tour gia đình, Team Building). Every word and photo comes from Admin →
 * Nội dung trang (the page's own key); only the colour mood is per page.
 */

const ICONS: Record<AudiencePageContent['needs']['items'][number]['icon'], LucideIcon> = {
  briefcase: Briefcase,
  users: Users,
  plane: Plane,
  award: Award,
  handshake: Handshake,
  flag: Flag,
  shield: ShieldCheck,
  baby: Baby,
  heart: Heart,
  hotel: Hotel,
  calendar: CalendarDays,
  camera: Camera,
  target: Target,
  trophy: Trophy,
  sparkles: Sparkles,
  sun: Sun,
  map: Map,
  utensils: UtensilsCrossed,
}

type Mood = {
  heroBg: string
  accentText: string
  eyebrowText: string
  bar: string
  button: string
  softBg: string
  iconBg: string
  chip: string
  /** Optional colour band under the hero (team building: the arch/jersey colours from the photos). */
  stripe?: string
}

/** Colour mood per page: navy/gold for business, warm sunset for families, red–orange–yellow–blue for team building (the inflatable arches and team shirts in Minh Việt's own photos). */
const MOODS: Record<AudiencePageKey, Mood> = {
  'tour-doanh-nghiep': {
    heroBg: 'bg-gradient-to-br from-mv-ice-blue via-white to-mv-cream',
    accentText: 'text-mv-journey-blue',
    eyebrowText: 'text-mv-gold-deep',
    bar: 'bg-mv-gold',
    button: 'bg-mv-journey-blue hover:bg-mv-deep-navy',
    softBg: 'bg-mv-mist-blue',
    iconBg: 'bg-mv-journey-blue/10 text-mv-journey-blue',
    chip: 'bg-white text-mv-deep-navy ring-mv-border-soft',
  },
  'tour-gia-dinh': {
    heroBg: 'bg-gradient-to-br from-orange-50 via-white to-sky-50',
    accentText: 'text-orange-600',
    eyebrowText: 'text-orange-700',
    bar: 'bg-orange-400',
    button: 'bg-orange-600 hover:bg-orange-700',
    softBg: 'bg-orange-50/70',
    iconBg: 'bg-orange-100 text-orange-700',
    chip: 'bg-white text-mv-deep-navy ring-orange-200',
  },
  'team-building': {
    heroBg: 'bg-gradient-to-br from-amber-100 via-orange-50 to-sky-100',
    accentText: 'text-red-600',
    eyebrowText: 'text-sky-700',
    bar: 'bg-gradient-to-r from-red-500 via-amber-400 to-sky-500',
    button: 'bg-red-600 hover:bg-red-700',
    softBg: 'bg-gradient-to-b from-amber-50 to-orange-50/60',
    iconBg: 'bg-gradient-to-br from-orange-500 to-red-500 text-white',
    chip: 'bg-white text-mv-deep-navy ring-amber-300',
    stripe: 'bg-gradient-to-r from-red-500 via-orange-400 via-40% via-amber-300 via-60% to-sky-500',
  },
}

/** Lead routing tags so sales can see which page a request came from. */
const LEAD_TAGS: Record<AudiencePageKey, { source: string; landingIntent: string; serviceType: string }> = {
  'tour-doanh-nghiep': { source: 'TOUR_DOANH_NGHIEP', landingIntent: 'CORPORATE_TOUR', serviceType: 'GROUP_TOUR' },
  'tour-gia-dinh': { source: 'TOUR_GIA_DINH', landingIntent: 'FAMILY_TOUR', serviceType: 'PRIVATE_TOUR' },
  'team-building': { source: 'TEAM_BUILDING', landingIntent: 'TEAM_BUILDING', serviceType: 'EVENT' },
}

export async function audiencePageMetadata(key: AudiencePageKey): Promise<Metadata> {
  const { seo, hero } = await getCmsPageContent(key)
  const path = AUDIENCE_CMS_PAGES[key].path
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: path },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `${SITE_URL}${path}`,
      locale: 'vi_VN',
      type: 'website',
      images: [{ url: shareImage(hero.images[0].src), alt: hero.images[0].alt }],
    },
  }
}

function Eyebrow({ children, mood }: { children: React.ReactNode; mood: Mood }) {
  return (
    <p className={cn('inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em]', mood.eyebrowText)}>
      <span className={cn('h-0.5 w-6 rounded-full', mood.bar)} />
      {children}
    </p>
  )
}

function Heading({ eyebrow, title, description, mood }: { eyebrow: string; title: string; description?: string; mood: Mood }) {
  return (
    <Reveal className="mx-auto flex max-w-3xl flex-col items-center gap-3 text-center">
      <Eyebrow mood={mood}>{eyebrow}</Eyebrow>
      <h2 className="text-balance font-display text-3xl font-extrabold leading-tight tracking-tight text-mv-deep-navy sm:text-4xl">{title}</h2>
      {description && <p className="max-w-2xl text-pretty text-base leading-relaxed text-mv-slate">{description}</p>}
    </Reveal>
  )
}

/**
 * Tile sizes so any number of photos fills whole rows (no lone photo on the
 * last line): 2 columns on phones, 4 on desktop (3 when there are ≤ 3).
 */
function galleryTileClass(index: number, count: number): string {
  if (count <= 3) return index === 0 && count !== 2 ? 'col-span-2 lg:col-span-1' : ''
  const big = 'col-span-2 row-span-2'
  switch (count % 4) {
    case 1: // 5, 9: one big + rows of four
      return index === 0 ? big : ''
    case 2: // 6: two big side by side + four small
      return index < 2 ? big : ''
    case 3: // 7: one big + four small + two wide
      return index === 0 ? big : index >= count - 2 ? 'col-span-2' : ''
    default: // 4, 8: plain rows of four
      return ''
  }
}

function Photo({ src, alt, className, sizes, priority }: { src: string; alt: string; className?: string; sizes: string; priority?: boolean }) {
  return (
    <div className={cn('relative overflow-hidden rounded-2xl bg-mv-ice-blue shadow-soft', className)}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover transition-transform duration-700 hover:scale-[1.04]" />
    </div>
  )
}

export async function AudienceLandingPage({ pageKey }: { pageKey: AudiencePageKey }) {
  const [c, { finalCta }, menu] = await Promise.all([getCmsPageContent(pageKey), getHomepageContent(), getSiteMenu()])
  const def = AUDIENCE_CMS_PAGES[pageKey]
  const mood = MOODS[pageKey]
  const parent = menuParentOf(menu, def.path)
  const [mainImage, ...sideImages] = c.hero.images

  const faqJsonLd =
    c.faq.items.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: c.faq.items.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        }
      : null

  return (
    <SiteChrome>
      {faqJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(faqJsonLd) }} />
      )}

      {/* Hero: headline + photo collage */}
      <section className={cn('relative overflow-hidden', mood.heroBg)}>
        <div className="container-mv grid items-center gap-10 pb-12 pt-32 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:pb-20 lg:pt-52">
          <div>
            <nav aria-label="Breadcrumb" className="mb-5">
              <ol className="flex flex-wrap items-center gap-1.5 text-xs text-mv-slate">
                <li>
                  <Link href="/" className="hover:text-mv-journey-blue">
                    Trang chủ
                  </Link>
                </li>
                {parent && (
                  <>
                    <ChevronRight className="size-3.5" aria-hidden />
                    <li>
                      <Link href={parent.href} className="hover:text-mv-journey-blue">
                        {parent.label}
                      </Link>
                    </li>
                  </>
                )}
                <ChevronRight className="size-3.5" aria-hidden />
                <li className="font-medium text-mv-deep-navy" aria-current="page">
                  {def.label}
                </li>
              </ol>
            </nav>
            <Eyebrow mood={mood}>{c.hero.eyebrow}</Eyebrow>
            <h1 className="mt-3 text-balance font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-mv-deep-navy sm:text-5xl lg:text-[3.4rem]">
              {c.hero.title}
              {c.hero.accent && <span className={cn('block', mood.accentText)}>{c.hero.accent}</span>}
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-mv-slate sm:text-lg">{c.hero.description}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={c.hero.primaryCta.href}
                className={cn('inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white shadow-soft transition-colors', mood.button)}
              >
                {c.hero.primaryCta.label}
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href={c.hero.secondaryCta.href}
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-mv-deep-navy ring-1 ring-mv-border-soft transition-colors hover:bg-mv-ice-blue"
              >
                {c.hero.secondaryCta.label}
              </Link>
            </div>
            {c.hero.chips.length > 0 && (
              <ul className="mt-7 flex flex-wrap gap-2">
                {c.hero.chips.map((chip) => (
                  <li key={chip} className={cn('inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium shadow-sm ring-1', mood.chip)}>
                    <Check className={cn('size-3.5', mood.accentText)} />
                    {chip}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className={cn('grid gap-3 sm:gap-4', sideImages.length > 0 && 'grid-cols-[1.6fr_1fr]')}>
            <Photo
              src={mainImage.src}
              alt={mainImage.alt}
              priority
              sizes="(min-width: 1024px) 34vw, 62vw"
              className={cn(sideImages.length > 0 ? 'row-span-2 aspect-[4/5] sm:aspect-[4/4.6]' : 'aspect-[4/3]')}
            />
            {sideImages.map((photo) => (
              <Photo key={photo.src} src={photo.src} alt={photo.alt} sizes="(min-width: 1024px) 20vw, 38vw" className="h-full min-h-[120px]" />
            ))}
          </div>
        </div>
        {mood.stripe && <div aria-hidden className={cn('absolute inset-x-0 bottom-0 h-1.5', mood.stripe)} />}
      </section>

      <PromoSlot placement="SERVICE_TOP" path={def.path} />

      {/* Needs */}
      <section className="section-py-lg bg-white">
        <div className="container-mv">
          <Heading eyebrow={c.needs.eyebrow} title={c.needs.title} description={c.needs.description} mood={mood} />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.needs.items.map((item) => {
              const Icon = ICONS[item.icon]
              return (
                <Reveal key={item.title} className="flex gap-4 rounded-2xl bg-white p-6 shadow-soft ring-1 ring-mv-border-soft">
                  <span className={cn('grid size-12 shrink-0 place-items-center rounded-2xl', mood.iconBg)}>
                    <Icon className="size-6" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-bold leading-snug text-mv-deep-navy">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">{item.description}</p>
                  </div>
                </Reveal>
              )
            })}
          </div>
        </div>
      </section>

      {/* Sample programs */}
      <section id="chuong-trinh" className={cn('section-py-lg scroll-mt-28', mood.softBg)}>
        <div className="container-mv">
          <Heading eyebrow={c.programs.eyebrow} title={c.programs.title} description={c.programs.description} mood={mood} />
          {c.notice.show && (
            <p className="mx-auto mt-6 flex max-w-3xl items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <Info className="mt-0.5 size-4 shrink-0" />
              <span>{c.notice.text}</span>
            </p>
          )}
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {c.programs.items.map((program) => (
              <article key={program.id} id={program.id} className="flex scroll-mt-32 flex-col overflow-hidden rounded-3xl bg-white shadow-soft-lg ring-1 ring-mv-border-soft">
                <div className="relative aspect-[16/9]">
                  <Image src={program.image.src} alt={program.image.alt} fill sizes="(min-width: 768px) 45vw, 100vw" className="object-cover" />
                  <div className="absolute inset-x-0 top-0 flex flex-wrap items-center gap-2 p-4">
                    {program.tag && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 shadow-sm">{program.tag}</span>}
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-mv-deep-navy shadow-sm">
                      <Clock className={cn('size-3.5', mood.accentText)} />
                      {program.duration}
                    </span>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-4 p-6">
                  <div>
                    <h3 className="font-display text-xl font-bold leading-snug text-mv-deep-navy">{program.title}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-mv-deep-navy">
                      <Users className={cn('size-4', mood.accentText)} />
                      {program.groupSize}
                    </p>
                  </div>
                  <p className="text-sm leading-relaxed text-mv-slate">{program.description}</p>
                  {program.highlights.length > 0 && (
                    <ul className="flex flex-col gap-1.5 text-sm text-mv-deep-navy">
                      {program.highlights.map((highlight) => (
                        <li key={highlight} className="flex gap-2">
                          <Sparkles className="mt-0.5 size-4 shrink-0 text-mv-gold-deep" />
                          {highlight}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-auto flex flex-col gap-3 border-t border-mv-border-soft pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-mv-slate">{c.programs.priceNote}</p>
                    <Link
                      href={program.cta.href}
                      className={cn('inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition-colors', mood.button)}
                    >
                      {program.cta.label}
                      <ArrowRight className="size-4" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Real photos */}
      {c.gallery.images.length > 0 && (
        <section className="section-py-lg bg-white">
          <div className="container-mv">
            <Heading eyebrow={c.gallery.eyebrow} title={c.gallery.title} description={c.gallery.description || undefined} mood={mood} />
            <PhotoGallery photos={viewerPhotos(c.gallery.images, c.gallery.title)} title={c.gallery.title}>
            <div className={cn('mt-10 grid auto-rows-[160px] grid-cols-2 gap-3 sm:auto-rows-[200px] sm:gap-4', c.gallery.images.length > 3 && 'lg:grid-cols-4', c.gallery.images.length <= 3 && 'lg:grid-cols-3')}>
              {c.gallery.images.map((photo, index) => (
                <PhotoTrigger key={photo.src} index={index} label={photo.alt} className={cn('h-full rounded-2xl bg-mv-ice-blue shadow-soft', galleryTileClass(index, c.gallery.images.length))}>
                  <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
                </PhotoTrigger>
              ))}
            </div>
            </PhotoGallery>
          </div>
        </section>
      )}

      <ServiceVideos videos={c.videos} />

      {/* Process */}
      <section className={cn('section-py-lg', mood.softBg)}>
        <div className="container-mv">
          <Heading eyebrow={c.process.eyebrow} title={c.process.title} mood={mood} />
          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.process.steps.map((step, index) => (
              <Reveal key={step.title} as="li" className="relative rounded-2xl bg-white p-6 shadow-soft ring-1 ring-mv-border-soft">
                <span className={cn('font-display text-4xl font-extrabold opacity-30', mood.accentText)}>{String(index + 1).padStart(2, '0')}</span>
                <h3 className="mt-1 font-display text-lg font-bold text-mv-deep-navy">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">{step.description}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* Related services */}
      {c.related.items.length > 0 && (
        <section className="section-py-lg bg-white">
          <div className="container-mv">
            <Heading eyebrow={c.related.eyebrow} title={c.related.title} mood={mood} />
            <div className={cn('mt-10 grid gap-5 sm:grid-cols-2', c.related.items.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
              {c.related.items.map((item) => (
                <Link
                  key={item.link.href}
                  href={item.link.href}
                  className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-soft ring-1 ring-mv-border-soft transition-shadow hover:shadow-soft-lg"
                >
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <Image src={item.image.src} alt={item.image.alt} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.05]" />
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-5">
                    <h3 className="font-display text-lg font-bold text-mv-deep-navy">{item.title}</h3>
                    <p className="text-sm leading-relaxed text-mv-slate">{item.description}</p>
                    <span className={cn('mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-semibold', mood.accentText)}>
                      {item.link.label}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      {c.faq.items.length > 0 && (
        <section className={cn('section-py-lg', mood.softBg)}>
          <div className="container-mv max-w-3xl">
            <Heading eyebrow={c.faq.eyebrow} title={c.faq.title} mood={mood} />
            <FaqSideRails path={def.path} className="mt-10 flex flex-col gap-3">
              {c.faq.items.map((item, index) => (
                <details key={item.question} open={index === 0} className="group rounded-2xl bg-white px-5 py-4 shadow-soft ring-1 ring-mv-border-soft">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-mv-deep-navy [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <ChevronRight className="size-4 shrink-0 transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-mv-slate">{item.answer}</p>
                </details>
              ))}
            </FaqSideRails>
          </div>
        </section>
      )}

      {/* Lead form */}
      <section id="tu-van" className="section-py-lg scroll-mt-28 bg-white">
        <div className="container-mv">
          <div className="mx-auto max-w-2xl">
            <Heading eyebrow={c.consult.eyebrow} title={c.consult.title} description={c.consult.description} mood={mood} />
            <div className="mt-8">
              <ConsultationTabs
                content={finalCta}
                serviceOptions={c.consult.serviceOptions}
                defaultTab={c.consult.defaultTab}
                prefill={{ ...LEAD_TAGS[pageKey], defaultServiceInterest: c.consult.serviceOptions[0]?.value }}
              />
            </div>
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
