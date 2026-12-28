import type { Metadata } from 'next'
import Image from 'next/image'
import { CheckCircle2, Compass, UserRound } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { PageHero } from '@/components/site/page-hero'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import { WhyChoose } from '@/components/site/why-choose'
import { Partners } from '@/components/site/partners'
import { MediaMentions } from '@/components/site/media-mentions'
import { FinalCTA } from '@/components/site/final-cta'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { legalNameOnly } from '@/lib/seo/organization-schema'
import { CapabilityProfileButton } from '@/components/site/capability-profile-button'
import { getHomepageContent } from '@/lib/cms/client'
import { yearOf } from '@/lib/site-info/site-info'
import { isTeamLive } from '@/lib/about/about-page-content'
import { LeaderMessageCard, isLeaderMessageLive } from '@/components/site/leader-message-card'

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getCmsPageContent('about')
  return { title: seo.title, description: seo.description, alternates: { canonical: '/about' } }
}

export default async function AboutPage() {
  const [content, site, home, profile] = await Promise.all([
    getCmsPageContent('about'),
    getSiteInfo(),
    getHomepageContent(),
    getCmsPageContent('ho-so-nang-luc'),
  ])
  const { hero, story, milestones, whyChoose, leadership, team } = content
  // One source with /ho-so-nang-luc: Admin → Nội dung trang → Hồ sơ năng lực → Tầm nhìn.
  const { vision } = profile
  const leader = home.brandCenter.leaderMessage
  const showTeam = isTeamLive(content)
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
          </Reveal>
        </div>
      </section>

      {/* Tầm nhìn, sứ mệnh, giá trị cốt lõi: footer "Tầm nhìn - Sứ mệnh" links to #vision */}
      <section id="vision" className="scroll-mt-24 bg-gradient-to-b from-mv-ice-blue/70 to-white py-16 lg:py-24">
        <div className="container-mv">
          <SectionHeader eyebrow={vision.eyebrow} title={vision.title} align="center" className="mx-auto max-w-3xl" />
          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            <Reveal className="rounded-3xl bg-mv-brand-blue p-7 text-white shadow-soft-lg sm:p-9">
              <Compass className="size-7 text-mv-sky-cyan" strokeWidth={1.75} aria-hidden />
              <p className="mt-4 font-display text-xl font-bold sm:text-2xl">{vision.visionTitle}</p>
              <p className="mt-3 text-pretty text-lg leading-relaxed text-white/90">{vision.visionText}</p>
            </Reveal>
            <Reveal delay={80} className="rounded-3xl bg-white p-7 shadow-soft ring-1 ring-mv-border-soft sm:p-9">
              <p className="font-display text-xl font-bold text-mv-deep-navy sm:text-2xl">{vision.missionTitle}</p>
              <ul className="mt-4 space-y-3">
                {vision.missionItems.map((m) => (
                  <li key={m} className="flex gap-2.5 leading-relaxed text-mv-slate">
                    <CheckCircle2 className="mt-1 size-4 shrink-0 text-mv-sky-cyan" aria-hidden />
                    {m}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
          <p className="mt-12 text-center font-display text-lg font-bold text-mv-deep-navy">{vision.valuesTitle}</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {vision.values.map((v, i) => (
              <Reveal key={v.title} delay={i * 60} className="rounded-2xl border border-mv-border-soft bg-white p-6 shadow-soft">
                <span className="grid size-10 place-items-center rounded-full bg-mv-gold/15 font-display font-extrabold text-mv-gold-deep">{i + 1}</span>
                <p className="mt-4 font-display text-lg font-bold text-mv-deep-navy">{v.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">{v.desc}</p>
              </Reveal>
            ))}
          </div>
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

      {/* Leadership: the approved CEO message, same source as the homepage */}
      {isLeaderMessageLive(leader) && (
        <section id="lanh-dao" className="scroll-mt-24 bg-background py-20 lg:py-28">
          <div className="container-mv">
            <SectionHeader eyebrow={leadership.eyebrow} title={leadership.title} description={leadership.description} />
            <LeaderMessageCard leader={leader} className="mt-10" />
          </div>
        </section>
      )}

      {/* Đội ngũ: hidden until switched on in Admin with an approved list */}
      {showTeam && (
        <section id="doi-ngu" className="scroll-mt-24 border-t border-border bg-mv-cream/40 py-16 lg:py-24">
          <div className="container-mv">
            <SectionHeader eyebrow={team.eyebrow} title={team.title} description={team.description} />
            <ul className="mt-10 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
              {team.members.map((m) => (
                <li key={m.name + m.role} className="overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-mv-border-soft">
                  <div className="relative aspect-[4/5] bg-mv-ice-blue">
                    {m.image ? (
                      <Image src={m.image.src} alt={m.image.alt} fill sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 50vw" className="object-cover object-[50%_25%]" />
                    ) : (
                      <UserRound className="absolute inset-0 m-auto size-12 text-mv-journey-blue/40" aria-hidden />
                    )}
                  </div>
                  <div className="p-4">
                    <p className="font-display font-bold text-mv-deep-navy">{m.name}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{m.role}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Báo, đài, danh bạ nói về Minh Việt: hidden when off or empty */}
      <MediaMentions content={content.mediaMentions} />

      {/* Clients & partners */}
      <Partners />

      <FinalCTA />
    </SiteChrome>
  )
}
