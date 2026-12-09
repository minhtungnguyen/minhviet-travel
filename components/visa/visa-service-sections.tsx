import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe2,
  Info,
  Phone,
  Plane,
  ShieldCheck,
  Stamp,
  Users,
} from 'lucide-react'
import {
  Breadcrumb,
  HighlightsStrip,
  SectionTitle,
  SkyBackdrop,
  StepList,
  ctaPrimary,
  ctaSecondary,
} from '@/components/service-page/service-ui'
import { MV_HOTLINE_DISPLAY, MV_HOTLINE_TEL } from '@/lib/service-page/contact'
import { cn } from '@/lib/utils'
import type { VisaSupportService } from '@/lib/visa/visa-catalog'
import type { VisaPageContent, VisaPostcardTint } from '@/lib/visa/visa-page-content'
import { MascotHeading } from '@/components/mascot/mascot-heading'

/** Header gradient for a featured country without a photo. */
const POSTCARD_TINT: Record<VisaPostcardTint, string> = {
  cam: 'from-[#ff7a59] via-[#ff9f43] to-[#ffd166]',
  ngoc: 'from-[#17c3b2] via-[#4cc9f0] to-[#4361ee]',
  tim: 'from-[#3a86ff] via-[#5e60ce] to-[#ff6b9a]',
}

export const VISA_FORM_ID = 'nhan-tu-van'

export function VisaHero({ content, countries }: { content: VisaPageContent['hero']; countries: VisaPageContent['countries']['items'] }) {
  const [tall, ...squares] = content.photos
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#dff2ff] via-[#f0f9ff] to-white">
      <SkyBackdrop />
      <div className="container-mv relative grid items-center gap-12 pb-16 pt-36 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-52">
        <div>
          <Breadcrumb current="Visa" />
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-mv-journey-blue shadow-sm ring-1 ring-mv-journey-blue/15">
            <Stamp className="size-4" aria-hidden />
            {content.eyebrow}
          </p>
          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.1] text-mv-deep-navy sm:text-5xl lg:text-[3.4rem]">
            {content.title}{' '}
            <span className="bg-gradient-to-r from-mv-journey-blue to-mv-sky-cyan bg-clip-text text-transparent">{content.titleHighlight}</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-mv-slate">{content.description}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href={`#${VISA_FORM_ID}`} className={ctaPrimary}>
              <ClipboardCheck className="size-5" aria-hidden />
              {content.primaryCta}
            </a>
            <a href={MV_HOTLINE_TEL} className={ctaSecondary}>
              <Phone className="size-5" aria-hidden />
              Gọi {MV_HOTLINE_DISPLAY}
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-2">
            {countries.map((country) => (
              <li key={country.id}>
                <a
                  href={`#visa-${country.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-mv-brand-blue shadow-sm ring-1 ring-mv-border-soft transition hover:ring-mv-sky-cyan"
                >
                  <Globe2 className="size-3.5 text-mv-sky-cyan" aria-hidden />
                  Visa {country.name}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
          <div className="grid grid-cols-[1.25fr_1fr] gap-3 sm:gap-4">
            <div className="relative row-span-2 aspect-[3/4] overflow-hidden rounded-[2rem] shadow-[0_30px_60px_-20px_rgb(22_119_210/0.35)] ring-4 ring-white sm:ring-8">
              <Image src={tall.src} alt={tall.alt} fill priority sizes="(min-width: 1024px) 330px, 55vw" className="object-cover" />
              <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-mv-deep-navy">{tall.label}</span>
            </div>
            {squares.map((photo) => (
              <div key={photo.src} className="relative aspect-square overflow-hidden rounded-3xl shadow-lg ring-4 ring-white">
                <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 260px, 45vw" className="object-cover" />
                <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-mv-deep-navy">{photo.label}</span>
              </div>
            ))}
          </div>
          <div className="absolute -top-5 right-3 flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-lg backdrop-blur sm:-right-6">
            <span className="flex size-10 items-center justify-center rounded-full bg-mv-ticket-orange/10 text-mv-ticket-orange">
              <FileCheck2 className="size-5" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block text-xs text-mv-slate">{content.badgeTop.caption}</span>
              <span className="block font-display text-lg font-bold text-mv-deep-navy">{content.badgeTop.value}</span>
            </span>
          </div>
          <div className="absolute -bottom-5 left-4 hidden items-center gap-2 rounded-full bg-mv-ticket-orange px-4 py-2 text-sm font-semibold text-white shadow-lg sm:flex">
            <Stamp className="size-4" aria-hidden />
            {content.badgeBottom}
          </div>
        </div>
      </div>
    </section>
  )
}

const HIGHLIGHT_ICONS = [Globe2, ClipboardCheck, BadgeCheck, Briefcase]

export function VisaHighlights({ items }: { items: VisaPageContent['highlights'] }) {
  return <HighlightsStrip items={items.map((item, index) => ({ ...item, icon: HIGHLIGHT_ICONS[index] ?? Globe2 }))} />
}

export function VisaScope({ content }: { content: VisaPageContent['scope'] }) {
  const icons = [Info, ClipboardCheck, BadgeCheck, Plane]
  return (
    <section className="section-py-lg bg-white">
      <div className="container-mv">
        <SectionTitle eyebrow={content.eyebrow} title={content.title} description={content.description} />
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {content.items.map((item, index) => {
            const Icon = icons[index] ?? Info
            return (
              <li
                key={item.title}
                className="flex flex-col rounded-3xl border border-mv-border-soft bg-gradient-to-b from-mv-ice-blue to-white p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-white text-mv-journey-blue shadow-sm ring-1 ring-mv-border-soft">
                    <Icon className="size-6" aria-hidden />
                  </span>
                  <span className="font-display text-4xl font-extrabold text-mv-sky-cyan/25">{String(index + 1).padStart(2, '0')}</span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-mv-deep-navy">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mv-slate">{item.text}</p>
              </li>
            )
          })}
        </ul>
        <p className="mt-6 flex items-start gap-2 text-sm text-mv-slate">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" aria-hidden />
          {content.disclaimer}
        </p>
      </div>
    </section>
  )
}

export function VisaProcess({ content }: { content: VisaPageContent['process'] }) {
  return (
    <section className="section-py-lg bg-gradient-to-b from-[#f0f9ff] to-white">
      <div className="container-mv grid gap-12 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <MascotHeading spot="spotBooking">
            <SectionTitle eyebrow={content.eyebrow} title={content.title} />
          </MascotHeading>
          <div className="mt-8">
            <StepList steps={content.steps} />
          </div>
          <a href={`#${VISA_FORM_ID}`} className={`${ctaPrimary} mt-8`}>
            {content.cta}
            <ArrowRight className="size-5" aria-hidden />
          </a>
        </div>

        <div className="self-start space-y-5">
          <div className="relative aspect-[16/10] overflow-hidden rounded-3xl shadow-lg ring-4 ring-white">
            <Image
              src={content.photo.src}
              alt={content.photo.alt}
              fill
              sizes="(min-width: 1024px) 480px, 100vw"
              className="object-cover"
            />
          </div>
          <div className="self-start rounded-3xl bg-white p-6 shadow-sm ring-1 ring-mv-border-soft sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-mv-journey-blue">{content.checklistEyebrow}</p>
            <h3 className="mt-2 font-display text-2xl font-bold text-mv-deep-navy">{content.checklistTitle}</h3>
            <ul className="mt-6 space-y-3">
              {content.checklist.map((doc) => (
                <li key={doc} className="flex items-start gap-3 text-sm leading-relaxed text-mv-deep-navy">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-mv-sky-cyan" aria-hidden />
                  {doc}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-mv-slate">{content.checklistNote}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

export function VisaCountries({ content }: { content: VisaPageContent['countries'] }) {
  return (
    <section id="ho-so-theo-nuoc" className="section-py-lg scroll-mt-40 bg-white">
      <div className="container-mv">
        <SectionTitle eyebrow={content.eyebrow} title={content.title} description={content.description} />

        <div className="mt-10 space-y-12">
          {content.regions.map((region) => {
            const countries = content.items.filter((country) => country.region === region.id)
            if (countries.length === 0) return null
            return (
              <div key={region.id}>
                <h3 className="flex items-center gap-2 font-display text-xl font-bold text-mv-deep-navy">
                  <span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-mv-sky-cyan to-mv-journey-blue" aria-hidden />
                  {region.title}
                </h3>
                <ul className="mt-5 grid gap-5 lg:grid-cols-2">
                  {countries.map((country) => (
                    <li
                      key={country.id}
                      id={`visa-${country.id}`}
                      className="group flex scroll-mt-40 flex-col overflow-hidden rounded-3xl border border-mv-border-soft bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-[0_24px_48px_-24px_rgb(22_119_210/0.45)]"
                    >
                      <div className={cn('relative h-48 overflow-hidden sm:h-56', !country.image && cn('bg-gradient-to-br', POSTCARD_TINT[country.tint ?? 'ngoc']))}>
                        {country.image ? (
                          <Image
                            src={country.image.src}
                            alt={country.image.alt}
                            fill
                            sizes="(min-width: 1024px) 600px, 100vw"
                            className="object-cover transition duration-700 group-hover:scale-105"
                          />
                        ) : (
                          <div aria-hidden className="absolute inset-0">
                            <div className="absolute -right-10 -top-10 size-56 rounded-full bg-white/20" />
                            <div className="absolute -bottom-16 left-10 size-48 rounded-full bg-white/15" />
                            <Plane className="absolute right-8 top-8 size-16 -rotate-12 text-white/70" />
                            <svg
                              className="absolute left-0 top-16 h-24 w-full"
                              viewBox="0 0 600 100"
                              fill="none"
                              preserveAspectRatio="none"
                            >
                              <path
                                d="M0 80 C 150 20, 300 90, 600 10"
                                stroke="white"
                                strokeOpacity="0.6"
                                strokeWidth="2.5"
                                strokeDasharray="3 10"
                                strokeLinecap="round"
                              />
                            </svg>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 text-white">
                          <div>
                            <h4 className="font-display text-2xl font-bold drop-shadow sm:text-3xl">Visa {country.name}</h4>
                            <p className="mt-0.5 text-sm font-medium text-white/90">{country.visaType}</p>
                          </div>
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/90 text-mv-ticket-orange shadow">
                            <Stamp className="size-5" aria-hidden />
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-1 flex-col p-6 pt-5">
                        <p className="text-sm leading-relaxed text-mv-slate">{country.howToApply}</p>

                        <ul className="mt-4 space-y-2">
                          {country.keyFacts.map((fact) => (
                            <li key={fact} className="flex items-start gap-2 text-sm text-mv-deep-navy">
                              <Info className="mt-0.5 size-4 shrink-0 text-mv-ticket-orange" aria-hidden />
                              {fact}
                            </li>
                          ))}
                        </ul>

                        <details className="group/docs mt-5 rounded-2xl bg-white ring-1 ring-mv-border-soft">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-mv-brand-blue [&::-webkit-details-marker]:hidden">
                            <span className="inline-flex items-center gap-2">
                              <FileText className="size-4" aria-hidden />
                              Giấy tờ tham khảo ({country.documents.length})
                            </span>
                            <ArrowRight className="size-4 transition group-open/docs:rotate-90" aria-hidden />
                          </summary>
                          <ul className="space-y-2 px-4 pb-4">
                            {country.documents.map((doc) => (
                              <li key={doc} className="flex items-start gap-2 text-sm leading-relaxed text-mv-slate">
                                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-mv-sky-cyan" aria-hidden />
                                {doc}
                              </li>
                            ))}
                          </ul>
                        </details>

                        <div className="mt-auto pt-5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-mv-slate/80">Nguồn chính thức</p>
                          <ul className="mt-2 space-y-1">
                            {country.sources.map((source) => (
                              <li key={source.url}>
                                <a
                                  href={source.url}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow"
                                  className="inline-flex items-start gap-1.5 text-sm text-mv-journey-blue hover:underline"
                                >
                                  <ExternalLink className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                                  {source.label}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>

        <p className="mt-10 rounded-2xl bg-mv-ice-blue px-5 py-4 text-sm text-mv-slate">
          {content.moreNote}{' '}
          <a href="#tat-ca-visa" className="font-semibold text-mv-journey-blue hover:underline">
            {content.moreLink}
          </a>
          .
        </p>
      </div>
    </section>
  )
}

export function VisaAseanBand({ content }: { content: VisaPageContent['asean'] }) {
  return (
    <section className="section-py-md bg-white">
      <div className="container-mv">
        <div className="overflow-hidden rounded-[2rem] bg-gradient-to-r from-[#fff4e6] via-[#fffaf0] to-[#e9f7ff] p-6 ring-1 ring-mv-border-soft sm:p-10">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:items-center">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-semibold text-mv-ticket-orange shadow-sm">
                <Plane className="size-4" aria-hidden />
                {content.eyebrow}
              </p>
              <h2 className="mt-4 font-display text-3xl font-bold leading-tight text-mv-deep-navy sm:text-4xl">
                {content.title}
              </h2>
              <p className="mt-3 text-mv-slate">{content.description}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href={content.primary.href} className={ctaPrimary}>
                  <ShieldCheck className="size-5" aria-hidden />
                  {content.primary.label}
                </Link>
                <Link href={content.secondary.href} className={ctaSecondary}>
                  {content.secondary.label}
                </Link>
              </div>
            </div>
            <ul className="grid grid-cols-3 gap-3 sm:gap-4">
              {content.places.map((place, index) => (
                <li
                  key={place.name}
                  className={cn(
                    'relative aspect-[3/4] overflow-hidden rounded-3xl shadow-lg ring-4 ring-white',
                    index === 1 && 'sm:-translate-y-4',
                  )}
                >
                  <Image
                    src={place.image.src}
                    alt={place.image.alt}
                    fill
                    sizes="(min-width: 1024px) 240px, 33vw"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <span className="absolute bottom-3 left-3 right-3 font-display text-sm font-bold text-white sm:text-lg">
                    {place.name}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

const CROSS_SELL_ICONS = [ShieldCheck, Plane, Users]

export function VisaCrossSell({ content }: { content: VisaPageContent['crossSell'] }) {
  const items = content.items.map((item, index) => ({ ...item, icon: CROSS_SELL_ICONS[index] ?? Plane }))
  return (
    <section className="section-py-md bg-white">
      <div className="container-mv">
        <SectionTitle eyebrow={content.eyebrow} title={content.title} />
        <ul className="mt-8 grid gap-5 md:grid-cols-3">
          {items.map(({ icon: Icon, image, title, text, href, cta }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex h-full flex-col overflow-hidden rounded-3xl border border-mv-border-soft bg-white transition hover:-translate-y-1 hover:shadow-[0_20px_40px_-24px_rgb(22_119_210/0.45)]"
              >
                <span className="relative block h-44 overflow-hidden">
                  <Image
                    src={image.src}
                    alt={image.alt}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover transition duration-700 group-hover:scale-105"
                  />
                  <span className="absolute left-4 top-4 flex size-11 items-center justify-center rounded-2xl bg-white/95 text-mv-journey-blue shadow">
                    <Icon className="size-5" aria-hidden />
                  </span>
                </span>
                <span className="flex flex-1 flex-col p-6">
                  <span className="text-lg font-bold text-mv-deep-navy">{title}</span>
                  <span className="mt-2 flex-1 text-sm leading-relaxed text-mv-slate">{text}</span>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-mv-journey-blue">
                    {cta}
                    <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function VisaSupportServices({ content, items }: { content: VisaPageContent['supportServices']; items: VisaSupportService[] }) {
  return (
    <section className="section-py-md bg-white">
      <div className="container-mv">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-mv-journey-blue to-mv-sky-cyan p-8 text-white sm:p-12">
          <div aria-hidden className="absolute -right-16 -top-16 size-72 rounded-full bg-white/10" />
          <div aria-hidden className="absolute -bottom-24 right-40 size-56 rounded-full bg-white/10" />
          <div className="relative">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
              <Users className="size-4" aria-hidden />
              {content.eyebrow}
            </p>
            <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold leading-tight sm:text-4xl">{content.title}</h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((item) => (
                <li key={item.title} className="rounded-2xl bg-white/12 p-5 ring-1 ring-white/25 backdrop-blur-sm">
                  <p className="font-display text-lg font-bold">{item.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/90">{item.text}</p>
                </li>
              ))}
            </ul>
            <a
              href={`#${VISA_FORM_ID}`}
              className="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 font-semibold text-mv-brand-blue transition hover:bg-mv-mist-blue"
            >
              {content.cta}
              <ArrowRight className="size-5" aria-hidden />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
