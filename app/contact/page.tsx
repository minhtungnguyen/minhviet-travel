import type { Metadata } from 'next'
import { Phone, Mail, MapPin, Clock, Building2, FileText } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { PageHero } from '@/components/site/page-hero'
import { ContactForm } from '@/components/site/contact-form'
import { Reveal } from '@/components/mv/reveal'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getHomepageContent } from '@/lib/cms/client'
import { ConnectChannels } from '@/components/site/connect-channels'
import { LazyOfficeMap } from '@/components/site/lazy-office-map'

export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getCmsPageContent('contact')
  return { title: seo.title, description: seo.description, alternates: { canonical: '/contact' } }
}

/**
 * Liên hệ (footer "Hỗ trợ", brief mục 11-12). Text from Admin → Nội dung
 * trang → Liên hệ; address, phones, email, hours, Zalo and QR from Admin →
 * Cài đặt → Công ty, the same source as the footer and contact bar.
 */
export default async function ContactPage() {
  const [site, content, { coreServices }] = await Promise.all([getSiteInfo(), getCmsPageContent('contact'), getHomepageContent()])
  const services = coreServices.groups.flatMap((g) => g.services).map((s) => ({ id: s.id, label: s.title }))
  const phones = [site.hotline, site.hotlineSecondary, site.landline].filter((p) => p !== null)
  const info = [
    { icon: MapPin, label: site.company.headOfficeAddress ? 'Văn phòng giao dịch' : 'Địa chỉ', value: site.address },
    ...(site.company.headOfficeAddress ? [{ icon: Building2, label: 'Trụ sở chính', value: site.company.headOfficeAddress }] : []),
    ...(site.company.taxCode ? [{ icon: FileText, label: 'Mã số thuế', value: site.company.taxCode }] : []),
    { icon: Phone, label: `Hotline ${site.supportHours}`, value: phones.map((p) => p.display).join(' · ') },
    { icon: Mail, label: 'Email', value: site.email },
    ...(site.officeHours ? [{ icon: Clock, label: 'Giờ làm việc', value: site.officeHours }] : []),
  ]
  return (
    <SiteChrome>
      <PageHero
        eyebrow={content.hero.eyebrow}
        title={content.hero.title}
        description={content.hero.description}
        image={content.hero.image?.src}
        breadcrumb={content.hero.eyebrow}
      />

      <section className="bg-background py-20 lg:py-28">
        <div className="container-mv grid gap-12 lg:grid-cols-[1fr_1.3fr] lg:gap-16">
          <Reveal>
            <div className="rounded-3xl bg-gradient-to-br from-navy to-deep p-8 shadow-soft-lg sm:p-9">
              <p className="eyebrow text-[11px] font-semibold text-gold">{content.infoCard.eyebrow}</p>
              <h2 className="mt-3 font-display text-xl font-bold text-paper">{site.legalName}</h2>
              <ul className="mt-7 space-y-6">
                {info.map((i) => {
                  const Icon = i.icon
                  return (
                    <li key={i.label} className="flex items-start gap-3.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10 text-gold">
                        <Icon className="size-4" />
                      </span>
                      <div>
                        <p className="text-xs text-paper/50">{i.label}</p>
                        <p className="mt-0.5 text-sm font-medium text-paper">{i.value}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div id="form-tu-van" className="scroll-mt-28">
              <ContactForm services={services} />
            </div>
          </Reveal>
        </div>

        <div className="container-mv mt-16 lg:mt-20">
          <h2 className="font-display text-2xl font-bold text-mv-deep-navy">{content.channels.title}</h2>
          <p className="mt-2 max-w-2xl text-sm text-mv-slate">{content.channels.description}</p>
          <ConnectChannels tone="light" className="mt-8" />
        </div>

        <div className="container-mv mt-16 lg:mt-20">
          <h2 className="font-display text-2xl font-bold text-mv-deep-navy">{content.map.title}</h2>
          <p className="mt-2 max-w-2xl text-sm text-mv-slate">{content.map.description}</p>
          <div className="mt-8">
            <LazyOfficeMap />
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
