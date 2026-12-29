import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, ChevronRight } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { MVButton } from '@/components/mv/mv-button'
import { SampleProgramsBrowser } from '@/components/custom-tour/sample-programs-browser'
import { SampleProgramForm } from '@/components/custom-tour/sample-program-form'
import { getSamplePrograms } from '@/lib/custom-tour/programs-public'
import { SAMPLE_PROGRAMS_PATH, toProgramCard, visiblePrograms } from '@/lib/custom-tour/sample-programs-content'
import { SITE_URL } from '@/constants/seo'

/** Programmes: Admin → Tour đoàn thiết kế riêng. Page copy: Admin → Nội dung trang → "Chương trình mẫu tour đoàn". */
export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getSamplePrograms()
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: SAMPLE_PROGRAMS_PATH },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `${SITE_URL}${SAMPLE_PROGRAMS_PATH}`,
      locale: 'vi_VN',
      type: 'website',
      images: [{ url: shareImage(seo.ogImage) }],
    },
  }
}

export default async function SampleProgramsPage() {
  const c = await getSamplePrograms()
  const programs = visiblePrograms(c).map(toProgramCard)
  return (
    <SiteChrome>
      <section className="relative overflow-hidden bg-deep">
        <div className="absolute inset-0">
          <Image src={c.hero.image.src} alt={c.hero.image.alt} fill priority sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-deep/92 via-deep/70 to-deep/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-deep/80 via-transparent to-deep/40" />
        </div>
        <div className="container-mv relative pt-28 pb-14 sm:pt-32 lg:pt-40 lg:pb-20">
          <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-paper/60" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-paper">
              Trang chủ
            </Link>
            <ChevronRight className="size-3.5" />
            <Link href="/tour-thiet-ke" className="hover:text-paper">
              Tour thiết kế trọn gói
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="text-paper/90">{c.hero.eyebrow}</span>
          </nav>
          <div className="max-w-2xl">
            <p className="eyebrow flex items-center gap-3 text-[11px] font-semibold text-mv-sky-cyan">
              <span className="h-px w-10 bg-mv-sky-cyan/50" />
              {c.hero.eyebrow}
            </p>
            <h1 className="mt-5 text-balance font-display text-4xl leading-[1.12] font-extrabold tracking-tight text-paper sm:text-5xl">{c.hero.title}</h1>
            <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-paper/85">{c.hero.description}</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <MVButton href={c.hero.primaryCta.href} variant="gold" size="lg">
                {c.hero.primaryCta.label} <ArrowUpRight className="size-5" />
              </MVButton>
              <MVButton href={c.hero.secondaryCta.href} variant="outline-light" size="lg">
                {c.hero.secondaryCta.label}
              </MVButton>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-gradient-to-b from-mv-ice-blue to-mv-warm-white py-12 lg:py-16">
        <div className="container-mv">
          <SampleProgramsBrowser programs={programs} listing={c.listing} />
        </div>
      </section>

      <SampleProgramForm content={c.form} />
    </SiteChrome>
  )
}
