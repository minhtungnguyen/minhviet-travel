import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { getHomepageContent } from '@/lib/cms/client'
import { SectionHeading } from '@/components/homepage/section-heading'
import { SERVICE_COLORS, SERVICE_ICONS } from '@/components/homepage/icon-map'
import { Reveal } from '@/components/homepage/reveal'
import { cn } from '@/lib/utils'
import { MascotHeading } from '@/components/mascot/mascot-heading'

/**
 * Brief mục 13: the full service catalog as a bright icon grid. Left, the
 * two services Minh Việt designs per request (Tour đoàn, Sự kiện & MICE);
 * right, the nine travel services, each with its own colour. Names, order
 * and links match the "Dịch vụ du lịch" menu and the footer, and all of it
 * is edited in Admin → Nội dung trang → Trang chủ → Dịch vụ cốt lõi.
 */
export async function CoreServicesSection() {
  const { coreServices } = await getHomepageContent()
  const [bespoke, travel] = coreServices.groups

  return (
    <section id="dich-vu" className="section-py-md scroll-mt-24 border-t border-border bg-background">
      <div className="container-mv">
        <MascotHeading spot="spotCommitment" className="mb-6">
          <SectionHeading title={coreServices.title} className="max-w-2xl" />
        </MascotHeading>

        <Reveal className="grid gap-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:gap-8">
          {bespoke && (
            <div className="flex flex-col">
              <p className="eyebrow mb-3 text-[11px] font-semibold text-mv-gold-deep">{bespoke.label}</p>
              <div className="grid flex-1 grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-1">
                {bespoke.services.map((service, i) => {
                  const Icon = SERVICE_ICONS[service.icon]
                  return (
                    <Link
                      key={service.id}
                      href={service.href}
                      className={cn(
                        'group relative flex min-h-32 flex-col justify-between gap-4 overflow-hidden rounded-2xl p-5 text-white shadow-soft transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:min-h-0 lg:flex-row lg:items-center',
                        i === 0 ? 'bg-gradient-mv-brand' : 'bg-mv-royal-deep',
                      )}
                    >
                      <span aria-hidden className="absolute -right-10 -top-10 size-36 rounded-full bg-white/10" />
                      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25 sm:size-14">
                          <Icon className={cn('size-6 sm:size-7', i === 1 && 'text-mv-mice-gold')} strokeWidth={1.6} />
                        </span>
                        <span>
                          <span className="block font-display text-lg font-bold leading-tight sm:text-2xl">{service.title}</span>
                          {service.note && <span className="mt-1 block text-xs text-white/80 sm:text-sm">{service.note}</span>}
                        </span>
                      </div>
                      <ArrowUpRight
                        aria-hidden
                        className={cn(
                          'relative hidden size-5 shrink-0 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1 sm:block',
                          i === 1 ? 'text-mv-mice-gold' : 'text-white/85',
                        )}
                      />
                    </Link>
                  )
                })}
              </div>
            </div>
          )}

          {travel && (
            <div>
              <p className="eyebrow mb-3 text-[11px] font-semibold text-mv-journey-blue">{travel.label}</p>
              <ul className="grid grid-cols-3 gap-2.5 sm:gap-4">
                {travel.services.map((service) => {
                  const Icon = SERVICE_ICONS[service.icon]
                  const color = SERVICE_COLORS[service.color ?? 'blue']
                  return (
                    <li key={service.id}>
                      <Link
                        href={service.href}
                        className={cn(
                          'group flex h-full min-h-28 flex-col items-center justify-start gap-2.5 rounded-2xl border border-transparent px-2 py-4 text-center transition duration-mv-normal hover:-translate-y-0.5 hover:shadow-soft sm:min-h-36 sm:gap-3 sm:px-4 sm:py-6',
                          color.tile,
                          color.ring,
                        )}
                      >
                        <span
                          className={cn(
                            'grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-[0_8px_18px_-8px_rgba(15,23,42,0.45)] ring-1 ring-white/40 transition-transform duration-mv-normal group-hover:scale-105 sm:size-14',
                            color.badge,
                          )}
                        >
                          <Icon className="size-6 sm:size-7" strokeWidth={1.7} />
                        </span>
                        <span className="text-[13px] font-semibold leading-snug text-mv-deep-navy sm:text-[15px]">{service.title}</span>
                        {service.note && <span className="-mt-1.5 text-[11px] leading-tight text-muted-foreground sm:text-xs">{service.note}</span>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </Reveal>
      </div>
    </section>
  )
}
