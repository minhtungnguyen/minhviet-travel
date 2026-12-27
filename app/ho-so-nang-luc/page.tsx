import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Download,
  Mail,
  MapPin,
  Phone,
  Quote,
} from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { Reveal } from '@/components/mv/reveal'
import { MVButton } from '@/components/mv/mv-button'
import { PartnerLogoGroups } from '@/components/partners/partner-logo-strip'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { legalNameOnly } from '@/lib/seo/organization-schema'
import { cn } from '@/lib/utils'

/**
 * /ho-so-nang-luc: the company profile as a web page, so a client can read
 * it on a phone instead of opening a PDF. Every word and image comes from
 * Admin → Nội dung trang → Hồ sơ năng lực; dates, hotline, address and the
 * optional PDF link come from Admin → Cài đặt → Công ty.
 */

export async function generateMetadata(): Promise<Metadata> {
  const { seo, hero } = await getCmsPageContent('ho-so-nang-luc')
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: '/ho-so-nang-luc' },
    openGraph: { title: seo.title, description: seo.description, images: [{ url: shareImage(hero.image.src), alt: hero.image.alt }] },
  }
}

function Eyebrow({ children, light }: { children: React.ReactNode; light?: boolean }) {
  return (
    <p
      className={cn(
        'inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em]',
        light ? 'text-mv-sky-cyan' : 'text-mv-journey-blue',
      )}
    >
      <span className={cn('h-0.5 w-6 rounded-full', light ? 'bg-mv-sky-cyan' : 'bg-mv-gold')} />
      {children}
    </p>
  )
}

function Heading({ eyebrow, title, description, center, light }: { eyebrow: string; title: string; description?: string; center?: boolean; light?: boolean }) {
  return (
    <Reveal className={cn('flex flex-col gap-3', center && 'mx-auto max-w-3xl items-center text-center')}>
      <Eyebrow light={light}>{eyebrow}</Eyebrow>
      <h2 className={cn('text-balance font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl', light ? 'text-white' : 'text-mv-deep-navy')}>
        {title}
      </h2>
      {description && <p className={cn('max-w-2xl text-pretty text-base leading-relaxed', light ? 'text-white/80' : 'text-mv-slate')}>{description}</p>}
    </Reveal>
  )
}

function Photo({ src, alt, className, sizes }: { src: string; alt: string; className?: string; sizes: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-2xl bg-mv-ice-blue shadow-soft', className)}>
      <Image src={src} alt={alt} fill sizes={sizes} className="object-cover transition-transform duration-700 hover:scale-[1.04]" />
    </div>
  )
}

export default async function CapabilityProfilePage() {
  const [c, site] = await Promise.all([getCmsPageContent('ho-so-nang-luc'), getSiteInfo()])
  const { company } = site
  const foundedYear = company.foundedDate.split('/').pop() ?? company.foundedDate
  const pdfUrl = c.download.show ? company.capabilityProfileUrl : ''
  const facts = [
    { value: foundedYear, label: c.facts.foundedLabel },
    { value: company.brandSinceYear, label: c.facts.brandLabel },
    ...c.facts.items,
  ]
  const isExternal = (href: string) => /^https?:\/\//.test(href)

  return (
    <SiteChrome>
      {/* Hero: bright, photo on the right */}
      <section className="relative overflow-hidden bg-gradient-to-br from-mv-ice-blue via-white to-mv-cream pt-36 pb-14 lg:pt-48 lg:pb-20">
        <div className="pointer-events-none absolute -top-24 -right-24 size-[420px] rounded-full bg-mv-sky-cyan/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 -left-20 size-[320px] rounded-full bg-mv-gold/15 blur-3xl" />
        <div className="container-mv relative grid items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div>
            <nav className="mb-6 flex items-center gap-1.5 text-xs text-mv-slate" aria-label="Breadcrumb">
              <Link href="/" className="hover:text-mv-journey-blue">Trang chủ</Link>
              <ChevronRight className="size-3.5" />
              <span className="text-mv-deep-navy">{c.hero.eyebrow}</span>
            </nav>
            <Eyebrow>{c.hero.eyebrow}</Eyebrow>
            <h1 className="mt-4 text-balance font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-mv-deep-navy sm:text-5xl">
              {c.hero.title}
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-mv-slate sm:text-lg">{c.hero.description}</p>
            <p className="mt-3 text-sm font-semibold text-mv-brand-blue">{legalNameOnly(site.legalName)}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <MVButton href={c.hero.primaryCta.href} variant="accent" size="lg">
                {c.hero.primaryCta.label} <ArrowRight className="size-4" />
              </MVButton>
              <MVButton href={c.hero.secondaryCta.href} variant="outline" size="lg">
                {c.hero.secondaryCta.label}
              </MVButton>
              {pdfUrl && (
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener"
                  type="application/pdf"
                  className="inline-flex h-12 items-center gap-2 rounded-sm px-3 text-sm font-semibold text-mv-journey-blue hover:underline"
                >
                  <Download className="size-4" /> {company.capabilityProfileLabel}
                </a>
              )}
            </div>
            {pdfUrl && <p className="mt-2 text-xs text-mv-slate">{c.download.note}</p>}
          </div>
          <Reveal direction="scale">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-soft-lg ring-8 ring-white">
              <Image src={c.hero.image.src} alt={c.hero.image.alt} fill priority sizes="(min-width: 1024px) 48vw, 100vw" className="object-cover" />
            </div>
          </Reveal>
        </div>

        {/* Facts strip */}
        <div className="container-mv relative mt-12">
          <dl className="grid grid-cols-2 gap-3 rounded-3xl bg-white p-4 shadow-soft-lg sm:gap-4 sm:p-6 lg:grid-cols-5">
            {facts.map((f) => (
              <div key={f.label} className="rounded-2xl bg-mv-ice-blue/60 px-4 py-4 text-center">
                <dt className="font-display text-2xl font-extrabold tracking-tight text-mv-brand-blue sm:text-3xl">{f.value}</dt>
                <dd className="mt-1 text-xs leading-snug text-mv-slate sm:text-sm">{f.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Thư ngỏ */}
      <section id="thu-ngo" className="bg-white py-16 lg:py-24">
        <div className="container-mv grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <Reveal className="order-2 lg:order-1">
            <Photo src={c.letter.image.src} alt={c.letter.image.alt} className="aspect-[4/3]" sizes="(min-width: 1024px) 45vw, 100vw" />
          </Reveal>
          <div className="order-1 lg:order-2">
            <Heading eyebrow={c.letter.eyebrow} title={c.letter.title} />
            <div className="mt-6 space-y-4 text-pretty leading-relaxed text-mv-slate">
              {c.letter.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <p className="mt-6 font-display font-bold text-mv-deep-navy">{c.letter.signature}</p>
          </div>
        </div>
      </section>

      {/* Tầm nhìn, sứ mệnh, giá trị */}
      <section id="tam-nhin" className="bg-gradient-to-b from-mv-ice-blue/70 to-white py-16 lg:py-24">
        <div className="container-mv">
          <Heading eyebrow={c.vision.eyebrow} title={c.vision.title} center />
          <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_1fr_0.9fr]">
            <Reveal className="rounded-3xl bg-mv-brand-blue p-7 text-white shadow-soft-lg">
              <p className="font-display text-xl font-bold">{c.vision.visionTitle}</p>
              <p className="mt-3 leading-relaxed text-white/85">{c.vision.visionText}</p>
            </Reveal>
            <Reveal delay={80} className="rounded-3xl bg-white p-7 shadow-soft">
              <p className="font-display text-xl font-bold text-mv-deep-navy">{c.vision.missionTitle}</p>
              <ul className="mt-3 space-y-3">
                {c.vision.missionItems.map((m) => (
                  <li key={m} className="flex gap-2.5 leading-relaxed text-mv-slate">
                    <CheckCircle2 className="mt-1 size-4 shrink-0 text-mv-sky-cyan" />
                    {m}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={160}>
              <Photo src={c.vision.image.src} alt={c.vision.image.alt} className="aspect-[4/3] h-full min-h-56" sizes="(min-width: 1024px) 30vw, 100vw" />
            </Reveal>
          </div>
          <p className="mt-12 text-center font-display text-lg font-bold text-mv-deep-navy">{c.vision.valuesTitle}</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {c.vision.values.map((v, i) => (
              <Reveal key={v.title} delay={i * 60} className="rounded-2xl border border-mv-border-soft bg-white p-6 shadow-soft">
                <span className="grid size-10 place-items-center rounded-full bg-mv-gold/15 font-display font-extrabold text-mv-gold-deep">{i + 1}</span>
                <p className="mt-4 font-display text-lg font-bold text-mv-deep-navy">{v.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">{v.desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Lý do chọn */}
      <section id="ly-do" className="bg-white py-16 lg:py-24">
        <div className="container-mv grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <Heading eyebrow={c.whyUs.eyebrow} title={c.whyUs.title} description={c.whyUs.description} />
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {c.whyUs.points.map((p) => (
                <li key={p} className="flex gap-2.5 rounded-xl bg-mv-ice-blue/60 p-3.5 text-sm font-medium leading-snug text-mv-deep-navy">
                  <CheckCircle2 className="size-5 shrink-0 text-mv-journey-blue" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <Reveal>
            <figure>
              <Photo src={c.whyUs.image.src} alt={c.whyUs.image.alt} className="aspect-[3/2]" sizes="(min-width: 1024px) 45vw, 100vw" />
              <figcaption className="mt-3 text-sm italic text-mv-slate">{c.whyUs.caption}</figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      {/* Dịch vụ */}
      <section id="dich-vu" className="scroll-mt-24 bg-gradient-to-b from-mv-cream/60 to-white py-16 lg:py-24">
        <div className="container-mv">
          <Heading eyebrow={c.services.eyebrow} title={c.services.title} description={c.services.description} center />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {c.services.items.map((s, i) => (
              <Reveal key={s.title} delay={(i % 3) * 70}>
                <Link
                  href={s.href}
                  className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg"
                >
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <Image src={s.image.src} alt={s.image.alt} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <h3 className="font-display text-lg font-bold text-mv-deep-navy group-hover:text-mv-journey-blue">{s.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-mv-slate">{s.desc}</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-mv-journey-blue/90">{s.details}</p>
                    <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-mv-brand-blue">
                      Xem dịch vụ <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Tuyến điểm */}
      <section id="tuyen-diem" className="bg-white py-16 lg:py-24">
        <div className="container-mv">
          <Heading eyebrow={c.destinations.eyebrow} title={c.destinations.title} />
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {c.destinations.groups.map((g) => (
              <Reveal key={g.title} className="rounded-3xl border border-mv-border-soft bg-mv-ice-blue/40 p-6 sm:p-7">
                <p className="font-display text-lg font-bold text-mv-brand-blue">{g.title}</p>
                <dl className="mt-4 space-y-3">
                  {g.regions.map((r) => (
                    <div key={r.name} className="grid gap-1 sm:grid-cols-[130px_1fr] sm:gap-4">
                      <dt className="text-sm font-bold text-mv-deep-navy">{r.name}</dt>
                      <dd className="text-sm leading-relaxed text-mv-slate">{r.places}</dd>
                    </div>
                  ))}
                </dl>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-6 rounded-2xl bg-mv-gold/10 px-6 py-4 text-sm text-mv-deep-navy">
            <span className="font-bold">{c.destinations.specialTitle}: </span>
            {c.destinations.specialText}
          </Reveal>
          {c.destinations.images.length > 0 && (
            <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {c.destinations.images.map((img) => (
                <Photo key={img.src} src={img.src} alt={img.alt} className="aspect-[4/3]" sizes="(min-width: 1024px) 24vw, 50vw" />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Doanh nghiệp */}
      <section id="doanh-nghiep" className="relative overflow-hidden bg-gradient-to-br from-mv-brand-blue to-mv-journey-blue py-16 text-white lg:py-24">
        <div className="pointer-events-none absolute -right-32 -top-32 size-[460px] rounded-full bg-white/10 blur-3xl" />
        <div className="container-mv relative grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <Heading eyebrow={c.enterprise.eyebrow} title={c.enterprise.title} description={c.enterprise.description} light />
            <ul className="mt-8 space-y-3">
              {c.enterprise.items.map((it) => (
                <li key={it.title} className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
                  <p className="font-display font-bold">{it.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-white/80">{it.desc}</p>
                </li>
              ))}
            </ul>
            <p className="mt-6 flex gap-2 font-display text-lg font-semibold italic text-mv-gold-light">
              <Quote className="mt-1 size-4 shrink-0" /> {c.enterprise.quote}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 self-center sm:gap-4">
            {c.enterprise.images.map((img, i) => (
              <Reveal key={img.src} delay={i * 60} className={cn(i % 2 === 1 && 'translate-y-6')}>
                <Photo src={img.src} alt={img.alt} className="aspect-[4/5] ring-4 ring-white/20" sizes="(min-width: 1024px) 22vw, 50vw" />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Cá nhân, gia đình */}
      <section id="gia-dinh" className="bg-gradient-to-b from-white to-mv-cream/50 py-16 lg:py-24">
        <div className="container-mv">
          <Heading eyebrow={c.leisure.eyebrow} title={c.leisure.title} />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {c.leisure.groups.map((g, i) => (
              <Reveal key={g.title} delay={i * 70} className="rounded-3xl bg-white p-6 shadow-soft">
                <p className="font-display text-lg font-bold text-mv-deep-navy">{g.title}</p>
                <ul className="mt-4 space-y-2.5">
                  {g.lines.map((l) => (
                    <li key={l.label} className="text-sm leading-relaxed text-mv-slate">
                      <span className="font-semibold text-mv-journey-blue">{l.label}: </span>
                      {l.text}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
          {c.leisure.images.length > 0 && (
            <div className="mt-8 grid grid-cols-3 gap-3 sm:gap-4">
              {c.leisure.images.map((img) => (
                <Photo key={img.src} src={img.src} alt={img.alt} className="aspect-[3/4] sm:aspect-[4/3]" sizes="33vw" />
              ))}
            </div>
          )}
          <p className="mt-8 text-center font-display text-lg font-semibold italic text-mv-brand-blue">{c.leisure.quote}</p>
        </div>
      </section>

      {/* Quy trình */}
      <section id="quy-trinh" className="bg-white py-16 lg:py-24">
        <div className="container-mv">
          <Heading eyebrow={c.process.eyebrow} title={c.process.title} description={c.process.description} center />
          <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {c.process.steps.map((s, i) => (
              <Reveal as="li" key={s.title} delay={(i % 3) * 70} className="relative rounded-3xl border border-mv-border-soft bg-gradient-to-br from-white to-mv-ice-blue/60 p-6">
                <span className="font-display text-4xl font-extrabold text-mv-sky-cyan/70">{String(i + 1).padStart(2, '0')}</span>
                <p className="mt-2 font-display text-lg font-bold text-mv-deep-navy">{s.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">{s.desc}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* Năng lực */}
      <section id="nang-luc" className="bg-mv-ice-blue/50 py-16 lg:py-24">
        <div className="container-mv grid items-start gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div>
            <Heading eyebrow={c.strengths.eyebrow} title={c.strengths.title} description={c.strengths.description} />
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {c.strengths.items.map((it) => (
                <div key={it.title} className="rounded-2xl bg-white p-5 shadow-soft">
                  <p className="font-display font-bold text-mv-brand-blue">{it.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">{it.desc}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {c.strengths.images.map((img, i) => (
              <Photo key={img.src} src={img.src} alt={img.alt} className={cn('aspect-square', i === 0 && 'col-span-2 aspect-[16/9]')} sizes="(min-width: 1024px) 40vw, 100vw" />
            ))}
          </div>
        </div>
      </section>

      {/* Khách hàng */}
      <section id="khach-hang" className="bg-white py-16 lg:py-24">
        <div className="container-mv">
          <Heading eyebrow={c.clients.eyebrow} title={c.clients.title} description={c.clients.description} />
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {c.clients.photos.map((img) => (
              <Photo key={img.src} src={img.src} alt={img.alt} className="aspect-[4/3]" sizes="(min-width: 1024px) 24vw, 50vw" />
            ))}
          </div>
          {c.clients.showLogos && (
            <Reveal className="mt-10 rounded-3xl border border-mv-border-soft bg-white p-4 shadow-soft sm:p-8">
              <div className="relative aspect-[3/1]">
                <Image src={c.clients.logos.src} alt={c.clients.logos.alt} fill sizes="(min-width: 1024px) 1100px, 100vw" className="object-contain" />
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* Đối tác */}
      <section id="doi-tac" className="bg-gradient-to-b from-mv-cream/60 to-white py-16 lg:py-24">
        <div className="container-mv">
          <Heading eyebrow={c.partners.eyebrow} title={c.partners.title} description={c.partners.description} />
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {c.partners.photos.map((img) => (
              <Photo key={img.src} src={img.src} alt={img.alt} className="aspect-[4/3]" sizes="(min-width: 1024px) 24vw, 50vw" />
            ))}
          </div>
        </div>
        <div className="container-mv mt-10">
          <PartnerLogoGroups />
        </div>
      </section>

      {/* Cam kết */}
      <section id="cam-ket" className="bg-white py-16 lg:py-24">
        <div className="container-mv grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {c.commitment.images.map((img, i) => (
              <Photo key={img.src} src={img.src} alt={img.alt} className={cn('aspect-[3/4]', i === 1 && 'mt-10')} sizes="(min-width: 1024px) 22vw, 50vw" />
            ))}
          </div>
          <div>
            <Heading eyebrow={c.commitment.eyebrow} title={c.commitment.title} />
            <ul className="mt-6 space-y-4">
              {c.commitment.items.map((it) => (
                <li key={it.title} className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-mv-gold-deep" />
                  <div>
                    <p className="font-display font-bold text-mv-deep-navy">{it.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-mv-slate">{it.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-pretty leading-relaxed text-mv-slate">{c.commitment.closing}</p>
          </div>
        </div>
      </section>

      {/* Lời cảm ơn + liên hệ */}
      <section id="lien-he" className="bg-gradient-to-br from-mv-ice-blue via-white to-mv-cream py-16 lg:py-24">
        <div className="container-mv">
          <div className="grid gap-8 rounded-[2rem] bg-white p-6 shadow-soft-lg sm:p-10 lg:grid-cols-[1.2fr_1fr] lg:gap-12">
            <div>
              <Heading eyebrow={c.closing.eyebrow} title={c.closing.title} description={c.closing.text} />
              <div className="mt-8 flex flex-wrap gap-3">
                <MVButton href={c.closing.primaryCta.href} variant="accent" size="lg">
                  {c.closing.primaryCta.label} <ArrowRight className="size-4" />
                </MVButton>
                {isExternal(c.closing.secondaryCta.href) ? (
                  <a href={c.closing.secondaryCta.href} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center rounded-sm border border-foreground/25 px-6 text-sm font-semibold text-foreground hover:bg-foreground hover:text-background">
                    {c.closing.secondaryCta.label}
                  </a>
                ) : (
                  <MVButton href={c.closing.secondaryCta.href} variant="outline" size="lg">
                    {c.closing.secondaryCta.label}
                  </MVButton>
                )}
              </div>
            </div>
            <ul className="space-y-4 self-center rounded-3xl bg-mv-ice-blue/60 p-6">
              <li className="flex gap-3">
                <Phone className="mt-0.5 size-5 shrink-0 text-mv-journey-blue" />
                <a href={`tel:${site.hotline.tel}`} className="font-semibold text-mv-deep-navy hover:text-mv-journey-blue">
                  {site.hotline.display}
                </a>
              </li>
              {site.email && (
                <li className="flex gap-3">
                  <Mail className="mt-0.5 size-5 shrink-0 text-mv-journey-blue" />
                  <a href={`mailto:${site.email}`} className="break-all font-semibold text-mv-deep-navy hover:text-mv-journey-blue">
                    {site.email}
                  </a>
                </li>
              )}
              <li className="flex gap-3">
                <MapPin className="mt-0.5 size-5 shrink-0 text-mv-journey-blue" />
                <span className="text-sm leading-relaxed text-mv-deep-navy">{site.address}</span>
              </li>
              {pdfUrl && (
                <li className="flex gap-3">
                  <Download className="mt-0.5 size-5 shrink-0 text-mv-journey-blue" />
                  <a href={pdfUrl} target="_blank" rel="noopener" type="application/pdf" className="font-semibold text-mv-journey-blue hover:underline">
                    {company.capabilityProfileLabel}
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
