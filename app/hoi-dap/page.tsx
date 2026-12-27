import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ChevronDown, FerrisWheel, Headphones, Phone, Plane, ShieldCheck, Stamp, type LucideIcon } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { PageHero } from '@/components/site/page-hero'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getPublicFaqGroups, type PublicFaqGroup } from '@/lib/faq/public-faq'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { generalFaqGroups } from '@/lib/support/general-faq'
import { flightFaqGroups } from '@/lib/flight/flight-service-content'
import { visaFaqGroups } from '@/lib/visa/visa-service-content'
import { insuranceFaqGroups } from '@/lib/insurance/insurance-service-content'
import { getShowroomPage } from '@/lib/showroom/catalog-repository'
import { SITE_URL } from '@/constants/seo'
import type { FaqHubContent } from '@/lib/support/faq-hub-content'
import { jsonLdText } from '@/lib/seo/json-ld-text'

export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = (await getCmsPageContent('hoi-dap')) as FaqHubContent
  return { title: seo.title, description: seo.description, alternates: { canonical: '/hoi-dap' } }
}

type TopicKey = keyof FaqHubContent['topics']

const TOPIC_STYLE: Record<TopicKey, { icon: LucideIcon; href: string; tint: string; chip: string }> = {
  general: { icon: Headphones, href: '/#lead-form', tint: 'from-[#fff4e5] to-white', chip: 'bg-[#ff9f1c] text-white' },
  flight: { icon: Plane, href: '/ve-may-bay#hoi-dap', tint: 'from-[#e6f6ff] to-white', chip: 'bg-mv-sky-cyan text-white' },
  tickets: { icon: FerrisWheel, href: '/ve-vui-choi#hoi-dap', tint: 'from-[#fdeef4] to-white', chip: 'bg-[#ec4899] text-white' },
  visa: { icon: Stamp, href: '/visa', tint: 'from-[#eef0ff] to-white', chip: 'bg-[#5b5bd6] text-white' },
  insurance: { icon: ShieldCheck, href: '/insurance', tint: 'from-[#e8f8f0] to-white', chip: 'bg-[#16a36a] text-white' },
}

/**
 * Câu hỏi thường gặp (footer "Hỗ trợ", brief mục 12). Questions come from
 * Admin → Hỏi đáp: "Hỏi đáp chung" plus the Vé máy bay, Visa and Bảo hiểm
 * lists already shown on those pages, so an answer is written once. Each
 * list falls back to the copy in code until the CMS has rows. Vé vui chơi
 * reuses the Hỏi đáp of /ve-vui-choi (Admin → Nội dung trang → Vé vui chơi).
 */
export default async function FaqHubPage() {
  const [content, site, general, flight, tickets, visa, insurance] = await Promise.all([
    getCmsPageContent('hoi-dap') as Promise<FaqHubContent>,
    getSiteInfo(),
    getPublicFaqGroups('chung'),
    getPublicFaqGroups('ve-may-bay'),
    getShowroomPage('ve-vui-choi')
      .then((page) => page.faqGroups as PublicFaqGroup[])
      .catch(() => [] as PublicFaqGroup[]),
    getPublicFaqGroups('visa'),
    getPublicFaqGroups('insurance'),
  ])

  const allTopics: { key: TopicKey; groups: PublicFaqGroup[] }[] = [
    { key: 'general', groups: general ?? generalFaqGroups },
    { key: 'flight', groups: flight ?? flightFaqGroups },
    { key: 'tickets', groups: tickets },
    { key: 'visa', groups: visa ?? visaFaqGroups },
    { key: 'insurance', groups: insurance ?? insuranceFaqGroups },
  ]
  // A service list that is empty (e.g. its page failed to load) is left out.
  const topics = allTopics.filter((t) => t.key === 'general' || t.groups.some((g) => g.items.length > 0))

  // Structured data only for the general questions: the service ones are
  // already marked up on their own pages.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url: `${SITE_URL}/hoi-dap`,
    mainEntity: topics[0].groups.flatMap((g) =>
      g.items.map((item) => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })),
    ),
  }

  return (
    <SiteChrome>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }} />
      <PageHero
        eyebrow={content.hero.eyebrow}
        title={content.hero.title}
        description={content.hero.description}
        image={content.hero.image.src}
        breadcrumb={content.hero.title}
      />

      {/* Topic cards */}
      <section className="bg-white pt-10 pb-4 lg:pt-14">
        <div className="container-mv grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {topics.map(({ key, groups }) => {
            const topic = content.topics[key]
            const style = TOPIC_STYLE[key]
            const Icon = style.icon
            const count = groups.reduce((n, g) => n + g.items.length, 0)
            return (
              <a
                key={key}
                href={`#${key}`}
                className={`group flex flex-col rounded-2xl bg-gradient-to-br ${style.tint} p-4 shadow-[0_18px_40px_-24px_rgb(13_42_92/0.45)] ring-1 ring-mv-border-soft transition hover:-translate-y-0.5 hover:ring-mv-sky-cyan sm:p-5`}
              >
                <span className={`grid size-11 place-items-center rounded-xl ${style.chip}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="mt-3 font-display text-base font-bold text-mv-deep-navy sm:text-lg">{topic.title}</span>
                <span className="mt-1 hidden text-sm leading-snug text-mv-slate sm:block">{topic.description}</span>
                <span className="mt-auto pt-3 text-xs font-semibold text-mv-journey-blue">{count} câu hỏi</span>
              </a>
            )
          })}
        </div>
      </section>

      <section className="bg-gradient-to-b from-white to-mv-ice-blue py-12 lg:py-16">
        <div className="container-mv mx-auto max-w-3xl space-y-16">
          {topics.map(({ key, groups }) => {
            const topic = content.topics[key]
            const style = TOPIC_STYLE[key]
            const Icon = style.icon
            return (
              <div key={key} id={key} className="scroll-mt-28">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 className="flex items-center gap-3 font-display text-2xl font-bold text-mv-deep-navy">
                    <span className={`grid size-10 place-items-center rounded-xl ${style.chip}`}>
                      <Icon className="size-5" aria-hidden />
                    </span>
                    {topic.title}
                  </h2>
                  <Link href={style.href} className="inline-flex items-center gap-1 text-sm font-semibold text-mv-brand-blue hover:underline">
                    {topic.linkLabel} <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
                <div className={key === 'general' ? 'mt-6 space-y-8' : 'mt-6 space-y-3'}>
                  {groups.map((group) => {
                    const list = (
                      <div className="mt-3 divide-y divide-mv-border-soft overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-mv-border-soft">
                        {group.items.map((item) => (
                          <details key={item.id} className="group/faq">
                            <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-5 py-4 text-left font-semibold text-mv-deep-navy transition hover:bg-mv-ice-blue [&::-webkit-details-marker]:hidden">
                              <span className="text-base">{item.question}</span>
                              <ChevronDown className="mt-0.5 size-5 shrink-0 text-mv-journey-blue transition group-open/faq:rotate-180" aria-hidden />
                            </summary>
                            <p className="whitespace-pre-line px-5 pb-5 text-[15px] leading-relaxed text-mv-slate">{item.answer}</p>
                          </details>
                        ))}
                      </div>
                    )
                    // Liên hệ & dịch vụ is open; the long service lists start
                    // folded by sub-topic so the page stays short (all text is
                    // still in the HTML for search engines).
                    return key === 'general' ? (
                      <div key={group.id}>
                        <h3 className="text-sm font-semibold uppercase tracking-wide text-mv-journey-blue">{group.title}</h3>
                        {list}
                      </div>
                    ) : (
                      <details key={group.id} className="group/topic">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold uppercase tracking-wide text-mv-journey-blue ring-1 ring-mv-border-soft hover:ring-mv-sky-cyan [&::-webkit-details-marker]:hidden">
                          <span>
                            {group.title} <span className="font-normal normal-case text-mv-slate">· {group.items.length} câu hỏi</span>
                          </span>
                          <ChevronDown className="size-5 shrink-0 transition group-open/topic:rotate-180" aria-hidden />
                        </summary>
                        {list}
                      </details>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="bg-mv-ice-blue pb-16 lg:pb-24">
        <div className="container-mv">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-mv-brand-blue to-mv-royal-deep p-8 text-center text-white shadow-soft-lg sm:p-12">
            <div aria-hidden className="absolute -right-12 -top-12 size-56 rounded-full bg-[radial-gradient(circle,rgb(53_169_224/0.45),transparent_70%)]" />
            <h2 className="relative font-display text-2xl font-bold sm:text-3xl">{content.contact.title}</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-white/85">{content.contact.description}</p>
            <div className="relative mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <a href={`tel:${site.hotline.tel}`} className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-mv-brand-blue">
                <Phone className="size-4" aria-hidden /> {site.hotline.display}
              </a>
              <Link href="/#lead-form" className="inline-flex items-center justify-center gap-2 rounded-full bg-[#ff9f1c] px-6 py-3 font-semibold text-white">
                {content.contact.formLabel}
              </Link>
              <Link href="/contact" className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold text-white ring-1 ring-white/50 hover:bg-white/10">
                {content.contact.contactLabel}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
