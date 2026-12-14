import { getPublicProductTags } from '@/lib/product-tags/public'
import { productTagKey } from '@/lib/product-tags/product-ref'
import Image from 'next/image'
import Link from 'next/link'
import { BadgeCheck, Building2, CalendarCheck, MapPin, MessageCircle, Phone, Ticket, Users } from 'lucide-react'
import { getHomepageContent } from '@/lib/cms/client'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import type { ShowroomGroup } from '@/lib/showroom/catalog-repository'
import type { ShowroomPageContent } from '@/lib/showroom/page-content'
import { SHOWROOM_HOTLINE_DISPLAY, SHOWROOM_HOTLINE_TEL, SHOWROOM_OFFICE_ADDRESS, SHOWROOM_ZALO_HREF } from '@/lib/showroom/page-content'
import { Breadcrumbs, ContactButtons, DestinationThumb, FaqList, ProductCard, SectionTitle } from '@/components/showroom/showroom-ui'

export const QUOTE_ANCHOR = 'bao-gia'

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

export function ShowroomHero({ content, groups }: { content: ShowroomPageContent; groups: ShowroomGroup[] }) {
  const productCount = groups.reduce((n, g) => n + g.products.length, 0)
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#dff2ff] via-[#f0f9ff] to-white">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 right-[-10%] size-[520px] rounded-full bg-[radial-gradient(circle,rgb(255_214_140/0.55),transparent_65%)]" />
        <div className="absolute top-40 -left-24 h-40 w-96 rounded-full bg-white/80 blur-2xl" />
        <div className="absolute bottom-10 right-1/3 h-32 w-80 rounded-full bg-white/70 blur-2xl" />
      </div>

      <div className="container-mv relative grid items-center gap-12 pb-16 pt-36 lg:grid-cols-[1.05fr_1fr] lg:pb-20 lg:pt-52">
        <div>
          <Breadcrumbs items={[{ label: 'Trang chủ', href: '/' }, { label: content.label }]} />
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-mv-journey-blue shadow-sm ring-1 ring-mv-journey-blue/15">
            <Ticket className="size-4" aria-hidden />
            {content.hero.pill}
          </p>
          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.1] text-mv-deep-navy sm:text-5xl lg:text-[3.3rem]">
            {content.hero.titleLead},{' '}
            <span className="bg-gradient-to-r from-mv-journey-blue to-mv-sky-cyan bg-clip-text text-transparent">{content.hero.titleAccent}</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-mv-slate">{content.hero.description}</p>
          <ContactButtons quoteHref={`#${QUOTE_ANCHOR}`} className="mt-8" />

          <div className="mt-8">
            <p className="text-sm font-semibold text-mv-deep-navy">
              {productCount} lựa chọn tại {groups.length} điểm đến
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {groups.map(({ destination, products }) => (
                <li key={destination.slug}>
                  <a
                    href={`#${destination.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-mv-brand-blue shadow-sm ring-1 ring-mv-border-soft transition hover:ring-mv-sky-cyan"
                  >
                    <MapPin className="size-3.5 text-mv-sky-cyan" aria-hidden />
                    {destination.name}
                    <span className="text-mv-slate/70">({products.length})</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-[0_30px_60px_-20px_rgb(22_119_210/0.35)] ring-8 ring-white">
            <Image src={content.hero.image.src} alt={content.hero.image.alt} fill priority sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
          </div>
          <div className="absolute -bottom-8 -left-4 w-40 overflow-hidden rounded-2xl shadow-xl ring-4 ring-white sm:-left-10 sm:w-52">
            <div className="relative aspect-square">
              <Image src={content.hero.sideImage.src} alt={content.hero.sideImage.alt} fill sizes="208px" className="object-cover" />
            </div>
          </div>
          <div className="absolute -top-5 right-3 flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-lg backdrop-blur sm:-right-6">
            <span className="flex size-10 items-center justify-center rounded-full bg-mv-ticket-orange/10 text-mv-ticket-orange">
              <Phone className="size-5" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block text-xs text-mv-slate">Hotline báo giá</span>
              <span className="block font-display text-lg font-bold text-mv-deep-navy">{SHOWROOM_HOTLINE_DISPLAY}</span>
            </span>
          </div>
          <div className="absolute -bottom-6 right-4 hidden items-center gap-2 rounded-full bg-mv-journey-blue px-4 py-2 text-sm font-semibold text-white shadow-lg sm:flex">
            <BadgeCheck className="size-4" aria-hidden />
            {content.hero.chipLabel}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Benefits strip                                                      */
/* ------------------------------------------------------------------ */

const benefitIcons = [CalendarCheck, Users, Ticket, Building2]

export function ShowroomBenefits({ content }: { content: ShowroomPageContent }) {
  return (
    <section className="bg-white py-12">
      <div className="container-mv grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {content.benefits.map((b, i) => {
          const Icon = benefitIcons[i % benefitIcons.length]
          return (
            <div key={b.title} className="rounded-2xl bg-[#fff8ec] p-5 ring-1 ring-[#E1BC6E]/40">
              <span className="flex size-11 items-center justify-center rounded-xl bg-white text-mv-journey-blue shadow-sm">
                <Icon className="size-5" aria-hidden />
              </span>
              <h2 className="mt-4 font-display text-base font-bold text-mv-deep-navy">{b.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">{b.text}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Listing grouped by destination                                      */
/* ------------------------------------------------------------------ */

export async function ShowroomListing({ content, groups }: { content: ShowroomPageContent; groups: ShowroomGroup[] }) {
  // Real-data tags exist for parks only (combo has no product page tracking).
  const tags = content.basePath === '/ve-vui-choi' ? await getPublicProductTags() : {}
  return (
    <section id="danh-sach" className="scroll-mt-24 bg-gradient-to-b from-white via-[#f4faff] to-white py-16 lg:py-20">
      <div className="container-mv">
        <SectionTitle eyebrow={content.listing.eyebrow} title={content.listing.title} description={content.listing.description} />

        <nav aria-label="Điểm đến" className="sticky top-20 z-10 -mx-4 mt-8 overflow-x-auto px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <ul className="flex w-max gap-2 rounded-full bg-white/90 p-1.5 shadow-sm ring-1 ring-mv-border-soft backdrop-blur">
            {groups.map(({ destination }) => (
              <li key={destination.slug}>
                <a href={`#${destination.slug}`} className="block whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold text-mv-brand-blue transition hover:bg-mv-mist-blue">
                  {destination.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-10 space-y-16">
          {groups.map(({ destination, products }) => (
            <div key={destination.slug} id={destination.slug} className="scroll-mt-40">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex items-center gap-4">
                  <DestinationThumb destination={destination} />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#BA873D]">{destination.region}</p>
                    <h3 className="font-display text-2xl font-bold text-mv-deep-navy">{destination.name}</h3>
                    <p className="mt-0.5 text-sm text-mv-slate">{destination.tagline}</p>
                  </div>
                </div>
                <p className="text-sm font-medium text-mv-slate">{products.length} lựa chọn</p>
              </div>
              <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.slug} product={product} destination={destination} href={`${content.basePath}/${destination.slug}/${product.slug}`} bookable={Boolean(content.booking)} popularity={tags[productTagKey('park', product.slug)]} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* How it works                                                        */
/* ------------------------------------------------------------------ */

export function ShowroomSteps({ content }: { content: ShowroomPageContent }) {
  return (
    <section className="bg-white py-16 lg:py-20">
      <div className="container-mv">
        <SectionTitle eyebrow="Cách đặt" title="Bốn bước, không cần tài khoản" center />
        <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {content.steps.map((s, i) => (
            <li key={s.title} className="relative rounded-2xl bg-mv-ice-blue p-6 ring-1 ring-mv-border-soft">
              <span className="flex size-10 items-center justify-center rounded-full bg-mv-journey-blue font-display text-lg font-bold text-white">{i + 1}</span>
              <h3 className="mt-4 font-display text-lg font-bold text-mv-deep-navy">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

export function ShowroomFaq({ content }: { content: ShowroomPageContent }) {
  return (
    <section id="hoi-dap" className="scroll-mt-24 bg-gradient-to-b from-white to-[#f0f9ff] py-16 lg:py-20">
      <div className="container-mv grid gap-10 lg:grid-cols-[0.8fr_1.2fr] grid-cols-1">
        <div>
          <SectionTitle eyebrow="Hỏi đáp" title={`Câu hỏi thường gặp về ${content.label.toLowerCase()}`} />
          <p className="mt-4 text-mv-slate">
            Chưa thấy câu trả lời bạn cần? Gọi{' '}
            <a href={SHOWROOM_HOTLINE_TEL} className="font-semibold text-mv-journey-blue hover:underline">
              {SHOWROOM_HOTLINE_DISPLAY}
            </a>{' '}
            hoặc{' '}
            <a href={SHOWROOM_ZALO_HREF} target="_blank" rel="noopener noreferrer" className="font-semibold text-mv-journey-blue hover:underline">
              nhắn Zalo
            </a>
            .
          </p>
        </div>
        <div className="space-y-8">
          {content.faqGroups.map((group) => (
            <div key={group.id}>
              <h3 className="mb-3 font-display text-lg font-bold text-mv-brand-blue">{group.title}</h3>
              <FaqList items={group.items} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Quote form (shared lead pipeline)                                   */
/* ------------------------------------------------------------------ */

/**
 * Same lead path as every other form on the site (`ConsultationTabs` →
 * `submitLeadAction`), tagged so sales can see which page and product the
 * request came from. The product name travels in `aiContext`, which the
 * lead payload already carries.
 */
export async function ShowroomQuoteSection({
  content,
  productTitle,
}: {
  content: ShowroomPageContent
  productTitle?: string
}) {
  const { finalCta, coreServices } = await getHomepageContent()
  const ownOption = { value: content.serviceValue, label: content.label }
  const existing = coreServices.groups.flatMap((g) => g.services).map((s) => ({ value: s.id, label: s.title }))
  const serviceOptions = existing.some((o) => o.value === ownOption.value) ? existing : [ownOption, ...existing]
  const source = content.kind === 'combo' ? 'COMBO_SHOWROOM' : 'TICKET_SHOWROOM'

  return (
    <section id={QUOTE_ANCHOR} className="scroll-mt-20 bg-gradient-to-b from-[#f0f9ff] to-[#dff2ff] py-16 lg:py-20">
      <div className="container-mv grid items-start gap-10 lg:grid-cols-[0.9fr_1.1fr] grid-cols-1">
        <div>
          <SectionTitle
            eyebrow={content.booking ? 'Vé đoàn, doanh nghiệp' : 'Nhận báo giá'}
            title={
              content.booking
                ? 'Đặt vé cho đoàn đông? Nhận giá riêng'
                : productTitle
                  ? `Báo giá: ${productTitle}`
                  : `Nhận báo giá ${content.label.toLowerCase()}`
            }
            description={
              content.booking
                ? 'Trường học, công đoàn, doanh nghiệp đặt số lượng lớn: cho Minh Việt biết khu vui chơi, ngày đi và số khách để nhận báo giá kèm xe đưa đón.'
                : 'Cho Minh Việt biết ngày đi, số người lớn và trẻ em. Chuyên viên sẽ gọi lại hoặc nhắn Zalo với giá và các lựa chọn phù hợp.'
            }
          />
          <ul className="mt-8 space-y-3">
            <li>
              <a href={SHOWROOM_HOTLINE_TEL} className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-mv-border-soft transition hover:ring-mv-ticket-orange/50">
                <span className="flex size-11 items-center justify-center rounded-full bg-mv-ticket-orange/10 text-mv-ticket-orange">
                  <Phone className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block text-sm text-mv-slate">Hotline</span>
                  <span className="block font-display text-xl font-bold text-mv-deep-navy">{SHOWROOM_HOTLINE_DISPLAY}</span>
                </span>
              </a>
            </li>
            <li>
              <a href={SHOWROOM_ZALO_HREF} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-mv-border-soft transition hover:ring-mv-journey-blue/50">
                <span className="flex size-11 items-center justify-center rounded-full bg-mv-journey-blue/10 text-mv-journey-blue">
                  <MessageCircle className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block text-sm text-mv-slate">Zalo</span>
                  <span className="block font-semibold text-mv-deep-navy">Nhắn cùng số hotline</span>
                </span>
              </a>
            </li>
            <li className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-mv-border-soft">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#BA873D]/10 text-[#BA873D]">
                <Building2 className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm text-mv-slate">Văn phòng</span>
                <span className="block text-sm font-semibold text-mv-deep-navy">{SHOWROOM_OFFICE_ADDRESS}</span>
              </span>
            </li>
          </ul>
        </div>

        <div className="min-w-0 rounded-[2rem] bg-gradient-to-br from-mv-journey-blue to-[#1e4fa8] p-5 shadow-[0_30px_60px_-24px_rgb(22_119_210/0.55)] sm:p-8">
          <ConsultationTabs
            content={finalCta}
            serviceOptions={serviceOptions}
            defaultTab="individual"
            prefill={{
              source,
              landingIntent: content.kind === 'combo' ? 'COMBO' : 'ATTRACTION_TICKET',
              serviceType: content.kind === 'combo' ? 'COMBO' : 'ATTRACTION_TICKET',
              defaultServiceInterest: ownOption.value,
              aiContext: productTitle ? `Quan tâm: ${productTitle}` : undefined,
            }}
          />
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Internal links                                                      */
/* ------------------------------------------------------------------ */

export function ShowroomRelatedLinks({ current }: { current: string }) {
  const links = [
    { label: 'Combo du lịch', href: '/combo' },
    { label: 'Vé vui chơi', href: '/ve-vui-choi' },
    { label: 'Vé máy bay', href: '/ve-may-bay' },
    { label: 'Khách sạn', href: '/hotels' },
    { label: 'Du thuyền', href: '/cruises' },
    { label: 'Tour thiết kế riêng', href: '/tour-thiet-ke' },
    { label: 'MICE doanh nghiệp', href: '/mice' },
  ].filter((l) => l.href !== current)
  return (
    <div className="border-t border-mv-border-soft bg-white py-8">
      <div className="container-mv flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
        <span className="font-semibold text-mv-deep-navy">Dịch vụ khác:</span>
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="text-mv-journey-blue hover:underline">
            {l.label}
          </Link>
        ))}
      </div>
    </div>
  )
}
