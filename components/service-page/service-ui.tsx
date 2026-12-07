import Link from 'next/link'
import { FaqSideRails } from '@/components/promo/faq-side-rails'
import { ChevronDown, MapPin, MessageCircle, Phone } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  MV_HOTLINE_DISPLAY,
  MV_HOTLINE_TEL,
  MV_OFFICE_ADDRESS,
  MV_ZALO_HREF,
  type ServiceFaqGroup,
} from '@/lib/service-page/contact'

/**
 * Building blocks for the bright service pages (/visa, /insurance), using
 * the same look as the /ve-may-bay page: sky-blue to white backgrounds,
 * orange primary CTA, journey-blue accents.
 */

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
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-mv-journey-blue">{eyebrow}</p>
      <Heading className="mt-2 font-display text-3xl font-bold leading-tight text-mv-deep-navy sm:text-4xl">{title}</Heading>
      {description && <p className="mt-3 text-base leading-relaxed text-mv-slate sm:text-lg">{description}</p>}
    </div>
  )
}

/** Soft sky background used behind every hero on these pages. */
export function SkyBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute -top-24 right-[-10%] size-[520px] rounded-full bg-[radial-gradient(circle,rgb(255_214_140/0.55),transparent_65%)]" />
      <div className="absolute top-40 -left-24 h-40 w-96 rounded-full bg-white/80 blur-2xl" />
      <div className="absolute bottom-10 right-1/3 h-32 w-80 rounded-full bg-white/70 blur-2xl" />
    </div>
  )
}

export function Breadcrumb({ current }: { current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-5 text-sm text-mv-slate">
      <Link href="/" className="hover:text-mv-journey-blue">
        Trang chủ
      </Link>
      <span className="mx-2 text-mv-slate/50">/</span>
      <span className="font-medium text-mv-deep-navy">{current}</span>
    </nav>
  )
}

export type Highlight = { icon: LucideIcon; title: string; text: string }

export function HighlightsStrip({ items }: { items: Highlight[] }) {
  return (
    <section className="relative z-10 bg-white">
      <div className="container-mv">
        <ul className="-mt-4 grid gap-4 rounded-3xl bg-white p-4 shadow-[0_20px_50px_-24px_rgb(7_29_58/0.25)] ring-1 ring-mv-border-soft sm:grid-cols-2 sm:p-6 lg:-mt-10 lg:grid-cols-4">
          {items.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 rounded-2xl p-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-mv-sky-cyan to-mv-journey-blue text-white">
                <Icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-semibold text-mv-deep-navy">{title}</span>
                <span className="mt-0.5 block text-sm text-mv-slate">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export type Step = { title: string; text: string }

export function StepList({ steps }: { steps: Step[] }) {
  return (
    <ol className="space-y-4">
      {steps.map((step, index) => (
        <li key={step.title} className="flex gap-4 rounded-2xl border border-mv-border-soft bg-white p-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mv-ticket-orange font-display text-lg font-bold text-white">
            {index + 1}
          </span>
          <span>
            <span className="block font-semibold text-mv-deep-navy">{step.title}</span>
            <span className="mt-1 block text-sm leading-relaxed text-mv-slate">{step.text}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

/**
 * Native <details>/<summary>: every answer is in the server HTML (search
 * engines read it even when collapsed) and works without JavaScript. The
 * same text feeds the page's FAQPage JSON-LD.
 */
export function ServiceFaq({
  groups,
  eyebrow = 'Hỏi đáp',
  title,
  description,
  path,
}: {
  /** Page path, for the side banners beside the Q&A (Admin → Banner quảng cáo). */
  path: string
  groups: ServiceFaqGroup[]
  eyebrow?: string
  title: string
  description?: string
}) {
  return (
    <section id="hoi-dap" className="section-py-lg scroll-mt-40 bg-gradient-to-b from-white to-[#f0f9ff]">
      <div className="container-mv">
        <SectionTitle eyebrow={eyebrow} title={title} description={description} center />

        {groups.length > 1 && (
          <nav aria-label="Chủ đề hỏi đáp" className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-2">
            {groups.map((group) => (
              <a
                key={group.id}
                href={`#hoi-dap-${group.id}`}
                className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-mv-brand-blue shadow-sm ring-1 ring-mv-border-soft transition hover:ring-mv-sky-cyan"
              >
                {group.title}
              </a>
            ))}
          </nav>
        )}

        <FaqSideRails path={path} className="mx-auto mt-10 max-w-3xl space-y-10">
          {groups.map((group) => (
            <div key={group.id} id={`hoi-dap-${group.id}`} className="scroll-mt-40">
              <h3 className="flex items-center gap-2 font-display text-xl font-bold text-mv-deep-navy">
                <span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-mv-sky-cyan to-mv-journey-blue" aria-hidden />
                {group.title}
              </h3>
              <div className="mt-4 divide-y divide-mv-border-soft overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-mv-border-soft">
                {group.items.map((item) => (
                  <details key={item.id} id={item.id} className="group/faq">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-5 py-4 text-left font-semibold text-mv-deep-navy transition hover:bg-mv-ice-blue [&::-webkit-details-marker]:hidden">
                      <h4 className="text-base">{item.question}</h4>
                      <ChevronDown
                        className="mt-0.5 size-5 shrink-0 text-mv-journey-blue transition group-open/faq:rotate-180"
                        aria-hidden
                      />
                    </summary>
                    <p className="whitespace-pre-line px-5 pb-5 text-[15px] leading-relaxed text-mv-slate">{item.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </FaqSideRails>
      </div>
    </section>
  )
}

/** Bright closing card: primary action + Zalo + hotline, same as /ve-may-bay. */
export function ServiceFinalCta({
  icon: Icon,
  title,
  description,
  primary,
}: {
  icon: LucideIcon
  title: string
  description: string
  primary: { label: string; href: string }
}) {
  return (
    <section className="section-py-lg bg-[#f0f9ff]">
      <div className="container-mv">
        <div className="relative overflow-hidden rounded-[2rem] bg-white p-8 text-center shadow-[0_30px_60px_-30px_rgb(22_119_210/0.35)] ring-1 ring-mv-border-soft sm:p-14">
          <div aria-hidden className="absolute -left-10 -top-10 size-48 rounded-full bg-[radial-gradient(circle,rgb(255_214_140/0.5),transparent_70%)]" />
          <Icon className="mx-auto size-10 text-mv-sky-cyan" aria-hidden />
          <h2 className="mt-4 font-display text-3xl font-bold text-mv-deep-navy sm:text-4xl">{title}</h2>
          <p className="mx-auto mt-3 max-w-xl text-mv-slate">{description}</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a href={primary.href} className={ctaPrimary}>
              {primary.label}
            </a>
            <a href={MV_ZALO_HREF} target="_blank" rel="noopener noreferrer" className={ctaSecondary}>
              <MessageCircle className="size-5" aria-hidden />
              Nhắn Zalo
            </a>
            <a href={MV_HOTLINE_TEL} className={ctaSecondary}>
              <Phone className="size-5" aria-hidden />
              Gọi {MV_HOTLINE_DISPLAY}
            </a>
          </div>
          <p className="mt-6 inline-flex items-center gap-2 text-sm text-mv-slate">
            <MapPin className="size-4 shrink-0" aria-hidden />
            {MV_OFFICE_ADDRESS}
          </p>
        </div>
      </div>
    </section>
  )
}
