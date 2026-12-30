import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowUpRight, BedDouble, Bus, Check, ChevronRight, Clock, MapPin, Users, UsersRound, Utensils, X } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { MVButton } from '@/components/mv/mv-button'
import { PhotoCountButton, PhotoGallery, PhotoTrigger } from '@/components/media/photo-gallery'
import { viewerPhotos } from '@/lib/media/viewer-photos'
import { SampleProgramCover } from '@/components/custom-tour/sample-program-cover'
import { SampleProgramCard } from '@/components/custom-tour/sample-program-card'
import { SampleProgramForm, SAMPLE_PROGRAM_FORM_ID } from '@/components/custom-tour/sample-program-form'
import { getSamplePrograms } from '@/lib/custom-tour/programs-public'
import { SAMPLE_PROGRAMS_PATH, sampleProgramPath, visiblePrograms, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'
import { SITE_URL } from '@/constants/seo'
import { jsonLdText } from '@/lib/seo/json-ld-text'

export const revalidate = 300
/** Programs added in Admin get a page on first visit, no redeploy needed. */
export const dynamicParams = true

export async function generateStaticParams() {
  const c = await getSamplePrograms()
  return visiblePrograms(c).map((p) => ({ slug: p.slug }))
}

async function findProgram(slug: string) {
  const c = await getSamplePrograms()
  const program = visiblePrograms(c).find((p) => p.slug === slug)
  return program ? { c, program } : null
}

const trimTo = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…`)

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const found = await findProgram(slug)
  if (!found) return { title: 'Không tìm thấy | Minh Việt Travel' }
  const { program, c } = found
  const title = trimTo(`${program.title} ${program.duration}`, 60) + ' | Minh Việt Travel'
  const description = trimTo(program.summary, 160)
  const path = sampleProgramPath(program.slug)
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${path}`,
      locale: 'vi_VN',
      type: 'article',
      images: [{ url: shareImage(program.image.src || c.seo.ogImage) }],
    },
  }
}

function ListBlock({ title, items, tone }: { title: string; items: string[]; tone: 'yes' | 'no' | 'note' }) {
  if (items.length === 0) return null
  const frame = tone === 'yes' ? 'bg-emerald-50 ring-emerald-200' : tone === 'no' ? 'bg-rose-50 ring-rose-200' : 'bg-white ring-black/5'
  return (
    <div className={`rounded-3xl p-6 ring-1 ${frame}`}>
      <h3 className="font-display text-lg font-bold text-mv-deep-navy">{title}</h3>
      <ul className="mt-3 space-y-2 text-sm leading-relaxed text-foreground/85">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5">
            {tone === 'yes' && <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />}
            {tone === 'no' && <X className="mt-0.5 size-4 shrink-0 text-mv-offer-red" />}
            {tone === 'note' && <span className="mt-2 size-1.5 shrink-0 rounded-full bg-mv-gold" />}
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function related(all: SampleProgram[], current: SampleProgram) {
  const others = all.filter((p) => p.slug !== current.slug)
  const same = others.filter((p) => p.region === current.region)
  return [...same, ...others.filter((p) => p.region !== current.region)].slice(0, 3)
}

export default async function SampleProgramPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const found = await findProgram(slug)
  if (!found) notFound()
  const { c, program } = found
  const d = c.detail
  const facts = [
    { icon: Clock, label: 'Thời gian', value: program.duration },
    { icon: MapPin, label: 'Khởi hành', value: program.departFrom },
    { icon: Bus, label: 'Phương tiện', value: program.transport },
    { icon: BedDouble, label: 'Lưu trú', value: program.stay },
    { icon: Users, label: 'Phù hợp', value: program.audiences.join(' · ') },
    ...(program.groupSize ? [{ icon: UsersRound, label: 'Quy mô', value: program.groupSize }] : []),
  ]
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TouristTrip',
    name: program.title,
    description: program.summary,
    url: `${SITE_URL}${sampleProgramPath(program.slug)}`,
    itinerary: { '@type': 'ItemList', itemListElement: program.itinerary.map((day, i) => ({ '@type': 'ListItem', position: i + 1, name: day.title })) },
    provider: { '@type': 'TravelAgency', name: 'Minh Việt Travel', url: SITE_URL },
  }

  // The drawn stand-in cover (no photo yet) has nothing to enlarge.
  const photos = viewerPhotos([...(program.image.src ? [program.image] : []), ...program.gallery], program.title)
  const firstOfGallery = program.image.src ? 1 : 0
  const coverClass = `h-[240px] rounded-3xl sm:row-span-2 sm:h-[420px] ${program.gallery.length > 0 ? 'sm:col-span-2' : 'sm:col-span-4'}`

  return (
    <SiteChrome>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }} />
      <div className="bg-gradient-to-b from-mv-ice-blue to-mv-warm-white">
        <div className="container-mv pt-36 pb-8 lg:pt-56">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            <Link href="/" className="hover:text-mv-journey-blue">
              Trang chủ
            </Link>
            <ChevronRight className="size-3.5" />
            <Link href="/tour-thiet-ke" className="hover:text-mv-journey-blue">
              Tour thiết kế trọn gói
            </Link>
            <ChevronRight className="size-3.5" />
            <Link href={SAMPLE_PROGRAMS_PATH} className="hover:text-mv-journey-blue">
              {c.hero.eyebrow}
            </Link>
          </nav>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-mv-journey-blue px-3 py-1 text-xs font-bold text-white">{program.region}</span>
            {program.themes.map((t) => (
              <span key={t} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-mv-journey-blue ring-1 ring-mv-journey-blue/20">
                {t}
              </span>
            ))}
          </div>
          <h1 className="mt-3 text-balance font-display text-3xl leading-tight font-extrabold text-mv-deep-navy sm:text-4xl lg:text-5xl">{program.title}</h1>
          {program.subtitle && <p className="mt-2 text-lg text-foreground/75">{program.subtitle}</p>}
          <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-mv-journey-blue">
            <MapPin className="mt-0.5 size-4 shrink-0" /> {program.route}
          </p>

          <PhotoGallery photos={photos} title={program.title}>
          <div className="relative mt-6 grid gap-2 sm:grid-cols-4 sm:grid-rows-2 sm:gap-3">
            {program.image.src ? (
              <PhotoTrigger index={0} label={program.image.alt} className={coverClass}>
                <SampleProgramCover program={program} priority sizes="(min-width: 640px) 50vw, 100vw" className="absolute inset-0" />
              </PhotoTrigger>
            ) : (
              <SampleProgramCover program={program} priority sizes="(min-width: 640px) 50vw, 100vw" className={coverClass} />
            )}
            {program.gallery.slice(0, 4).map((img, i) => (
              <PhotoTrigger
                key={img.src}
                index={firstOfGallery + i}
                label={img.alt}
                className={`hidden rounded-2xl sm:block ${program.gallery.length === 1 ? 'sm:col-span-2 sm:row-span-2' : program.gallery.length === 2 ? 'sm:col-span-2' : program.gallery.length === 3 && i === 0 ? 'sm:col-span-2' : ''}`}
              >
                <Image src={img.src} alt={img.alt} fill sizes="25vw" className="object-cover" />
              </PhotoTrigger>
            ))}
            {photos.length > 1 && <PhotoCountButton />}
          </div>

          {program.gallery.length > 4 && (
            <div className="mt-3 hidden gap-3 sm:grid sm:grid-cols-4">
              {program.gallery.slice(4).map((img, i) => (
                <PhotoTrigger key={img.src} index={firstOfGallery + 4 + i} label={img.alt} className="h-48 rounded-2xl">
                  <Image src={img.src} alt={img.alt} fill sizes="25vw" className="object-cover" />
                </PhotoTrigger>
              ))}
            </div>
          )}

          {program.gallery.length > 0 && (
            <div className="-mx-4 mt-2 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:hidden">
              {program.gallery.map((img, i) => (
                <PhotoTrigger key={img.src} index={firstOfGallery + i} label={img.alt} className="h-36 w-52 shrink-0 snap-start rounded-2xl">
                  <Image src={img.src} alt={img.alt} fill sizes="208px" className="object-cover" />
                </PhotoTrigger>
              ))}
            </div>
          )}
          </PhotoGallery>

          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {facts.map((f) => (
              <li key={f.label} className="flex gap-3 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-black/5">
                <f.icon className="mt-0.5 size-5 shrink-0 text-mv-journey-blue" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold text-muted-foreground uppercase">{f.label}</span>
                  <span className="block text-sm font-semibold text-mv-deep-navy">{f.value}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="bg-mv-warm-white pb-16">
        <div className="container-mv grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0 space-y-10">
            <p className="text-base leading-relaxed text-foreground/85 sm:text-lg">{program.summary}</p>

            {program.highlights.length > 0 && (
              <section>
                <h2 className="font-display text-2xl font-bold text-mv-deep-navy">{d.highlightsTitle}</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {program.highlights.map((h, i) => (
                    <div key={h.title} className="rounded-3xl bg-gradient-to-br from-mv-cream to-white p-5 ring-1 ring-mv-gold/30">
                      <span className="flex size-8 items-center justify-center rounded-full bg-mv-gold font-display text-sm font-extrabold text-mv-deep-navy">
                        {i + 1}
                      </span>
                      <h3 className="mt-3 font-display text-base font-bold text-mv-deep-navy">{h.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-foreground/80">{h.text}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section>
              <h2 className="font-display text-2xl font-bold text-mv-deep-navy">{d.itineraryTitle}</h2>
              <div className="mt-4 space-y-5">
                {program.itinerary.map((day, i) => (
                  <article key={day.title} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-black/5">
                    <header className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-mv-deep-navy px-5 py-4 text-white">
                      <span className="rounded-full bg-mv-gold px-2.5 py-0.5 font-display text-xs font-extrabold text-mv-deep-navy">
                        {program.itinerary.length > 1 ? `Ngày ${i + 1}` : 'Trong ngày'}
                      </span>
                      <h3 className="min-w-0 flex-1 font-display text-base font-bold sm:text-lg">{day.title.replace(/^(Ngày \d+|Đêm trước)\s*:\s*/i, '')}</h3>
                      {day.meals && (
                        <span className="flex items-center gap-1.5 text-xs text-white/80">
                          <Utensils className="size-3.5" /> {day.meals}
                        </span>
                      )}
                    </header>
                    <ol className="relative space-y-3 px-5 py-5 before:absolute before:top-6 before:bottom-6 before:left-[29px] before:w-px before:bg-mv-border-soft">
                      {day.steps.map((s, j) => (
                        <li key={j} className="relative flex gap-4">
                          <span className="relative z-10 mt-1.5 size-2.5 shrink-0 rounded-full bg-mv-journey-blue ring-4 ring-white" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm leading-relaxed text-foreground/85">
                              {s.time && <span className="mr-1.5 font-semibold text-mv-deep-navy">{s.time}:</span>}
                              {s.text}
                              {s.choices && s.choices.length > 0 && (
                                <span className="ml-2 inline-block rounded-full bg-mv-gold/25 px-2.5 py-0.5 text-xs font-bold text-mv-deep-navy">
                                  {d.choiceBadge.replace('{n}', String(s.choices.length))}
                                </span>
                              )}
                            </p>
                            {s.choices && s.choices.length > 0 && (
                              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                                {s.choices.map((choice, k) => (
                                  <li key={k} className="rounded-2xl bg-mv-ice-blue p-4 ring-1 ring-mv-journey-blue/15">
                                    <p className="text-xs font-bold text-mv-journey-blue">
                                      {d.choiceLabel} {k + 1}
                                    </p>
                                    <p className="mt-1 text-sm font-bold text-mv-deep-navy">{choice.title}</p>
                                    {choice.text && <p className="mt-1 text-sm leading-relaxed text-foreground/80">{choice.text}</p>}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </article>
                ))}
              </div>
              <p className="mt-4 rounded-2xl bg-mv-ice-blue px-5 py-3 text-sm text-mv-deep-navy">{d.disclaimer}</p>
            </section>

            {program.options.length > 0 && (
              <section>
                <h2 className="font-display text-2xl font-bold text-mv-deep-navy">{d.optionsTitle}</h2>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {program.options.map((o) => (
                    <ListBlock key={o.title} title={o.title} items={o.items} tone="note" />
                  ))}
                </div>
              </section>
            )}

            <section className="grid gap-4 md:grid-cols-2">
              <ListBlock title={d.includesTitle} items={program.includes} tone="yes" />
              <ListBlock title={d.excludesTitle} items={program.excludes} tone="no" />
            </section>
            <ListBlock title={d.notesTitle} items={program.notes} tone="note" />
          </div>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-3xl bg-mv-deep-navy p-6 text-white shadow-soft-lg">
              <p className="text-xs font-bold tracking-wide text-mv-sky-cyan uppercase">{program.referencePrice ? c.listing.priceFromLabel : c.listing.priceNote}</p>
              {program.referencePrice ? (
                <p className="mt-1">
                  <span className="font-display text-2xl font-extrabold text-mv-gold">{program.referencePrice.toLocaleString('vi-VN')}</span>{' '}
                  <span className="text-sm text-white/80">{c.listing.priceUnit}</span>
                  {program.referencePriceNote && <span className="mt-0.5 block text-xs text-white/70">{program.referencePriceNote}</span>}
                </p>
              ) : null}
              <h2 className="mt-2 font-display text-xl font-bold">{d.asideTitle}</h2>
              <p className="mt-2 text-sm leading-relaxed text-white/80">{d.asideText}</p>
              <MVButton href={`#${SAMPLE_PROGRAM_FORM_ID}`} variant="gold" className="mt-5 w-full">
                {d.asideCta} <ArrowUpRight className="size-4" />
              </MVButton>
              <Link href={SAMPLE_PROGRAMS_PATH} className="mt-4 block text-center text-sm text-white/70 underline-offset-2 hover:underline">
                ← {c.hero.eyebrow}
              </Link>
            </div>
          </aside>
        </div>

        {related(visiblePrograms(c), program).length > 0 && (
          <div className="container-mv mt-14">
            <h2 className="font-display text-2xl font-bold text-mv-deep-navy">{d.relatedTitle}</h2>
            <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related(visiblePrograms(c), program).map((p) => (
                <SampleProgramCard key={p.slug} program={p} listing={c.listing} />
              ))}
            </div>
          </div>
        )}
      </div>

      <SampleProgramForm content={c.form} programTitle={`${program.title} (${program.duration})`} />
    </SiteChrome>
  )
}
