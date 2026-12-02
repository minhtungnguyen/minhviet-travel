import type { Metadata } from 'next'
import Image from 'next/image'
import { ShieldCheck, Target, Compass } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { PageHero } from '@/components/site/page-hero'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import { WhyChoose } from '@/components/site/why-choose'
import { Partners } from '@/components/site/partners'
import { FinalCTA } from '@/components/site/final-cta'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { legalNameOnly } from '@/lib/seo/organization-schema'
import { CapabilityProfileButton } from '@/components/site/capability-profile-button'
import { getHomepageContent } from '@/lib/cms/client'
import { yearOf } from '@/lib/site-info/site-info'

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getCmsPageContent('about')
  return { title: seo.title, description: seo.description, alternates: { canonical: '/about' } }
}

const PILLAR_ICONS = [Target, Compass, ShieldCheck]

export default async function AboutPage() {
  const [content, site, home] = await Promise.all([getCmsPageContent('about'), getSiteInfo(), getHomepageContent()])
  const { hero, story, pillars, milestones, whyChoose, leadership } = content
  const { company } = site
  const facts = [
    { when: company.foundedDate, label: milestones.foundedLabel, detail: legalNameOnly(site.legalName) },
    { when: `Năm ${company.brandSinceYear}`, label: milestones.brandLabel, detail: '' },
    ...(company.travelLicenseDate ? [{ when: company.travelLicenseDate, label: milestones.licenseLabel, detail: '' }] : []),
  ]
  return (
    <SiteChrome>
      <PageHero
        eyebrow={hero.eyebrow}
        title={hero.title}
        description={hero.description}
        breadcrumb="Giới thiệu"
        image={hero.image.src}
      />

      {/* Story */}
      <section className="bg-background py-20 lg:py-28">
        <div className="container-mv grid gap-12 lg:grid-cols-2 lg:items-center lg:gap-16">
          <Reveal>
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl shadow-soft-lg">
              <Image src={story.image.src} alt={story.image.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            </div>
          </Reveal>
          <Reveal delay={100}>
            <SectionHeader eyebrow={story.eyebrow} title={story.title} description={story.description} />
            <div className="mt-10 grid gap-6 sm:grid-cols-3">
              {pillars.map((p, i) => {
                const Icon = PILLAR_ICONS[i] ?? Target
                return (
                  <div key={p.title} className="border-t border-border pt-4">
                    <Icon className="size-5 text-primary" strokeWidth={1.75} />
                    <p className="mt-3 font-display text-base font-bold text-foreground">{p.title}</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{p.desc}</p>
                  </div>
                )
              })}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Company milestones: dates from Admin → Cài đặt → Công ty, labels from the CMS */}
      <section className="border-t border-border bg-mv-cream/40 py-16 lg:py-20">
        <div className="container-mv">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <SectionHeader eyebrow={milestones.eyebrow} title={milestones.title} className="max-w-2xl" />
            <CapabilityProfileButton className="self-start md:self-auto" />
          </div>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {facts.map((f) => (
              <li key={f.label} className="rounded-2xl border border-mv-border-soft bg-background p-6 shadow-soft">
                <p className="font-display text-2xl font-extrabold tracking-tight text-mv-brand-blue">{f.when}</p>
                <p className="mt-2 text-sm font-semibold text-mv-deep-navy">{f.label}</p>
                {f.detail && <p className="mt-1 text-sm text-muted-foreground">{f.detail}</p>}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Capability stats */}
      <WhyChoose
        content={whyChoose}
        stats={[
          // Founding year from Admin → Cài đặt → Công ty, as a plain year.
          { ...home.hero.proofStat, value: Number(yearOf(company.foundedDate)) || home.hero.proofStat.value },
          ...home.trustStrip.stats,
        ]}
      />

      {/* Leadership */}
      <section className="bg-background py-20 lg:py-28">
        <div className="container-mv grid gap-12 lg:grid-cols-2 lg:items-center lg:gap-16">
          <Reveal>
            <SectionHeader eyebrow={leadership.eyebrow} title={leadership.title} description={leadership.description} />
          </Reveal>
          <Reveal delay={100}>
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-soft-lg">
              <Image src={leadership.image.src} alt={leadership.image.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Clients & partners */}
      <Partners />

      <FinalCTA />
    </SiteChrome>
  )
}
