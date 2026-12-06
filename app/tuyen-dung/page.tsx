import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CheckCircle2, MessageCircle, Phone, Send, Sparkles } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { PageHero } from '@/components/site/page-hero'
import { Reveal } from '@/components/mv/reveal'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { getCareersPage } from '@/lib/careers/get-careers-page'
import { isCareersLive } from '@/lib/careers/careers-page-content'
import { parsePolicyBody } from '@/lib/support/policy-pages'

export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const content = await getCareersPage()
  if (!isCareersLive(content)) return { title: 'Không tìm thấy trang | Minh Việt Travel', robots: { index: false } }
  return { title: content.seo.title, description: content.seo.description, alternates: { canonical: '/tuyen-dung' } }
}

/**
 * Tuyển dụng (brief mục 17). Every word from Admin → Nội dung trang →
 * Tuyển dụng; hotline and Zalo from Admin → Cài đặt → Công ty. 404 while
 * switched off or without a post.
 */
export default async function CareersPage() {
  const [content, site] = await Promise.all([getCareersPage(), getSiteInfo()])
  if (!isCareersLive(content)) notFound()
  const { page, posts, apply } = content

  return (
    <SiteChrome>
      <PageHero eyebrow={page.eyebrow} title={page.title} description={page.intro} breadcrumb={page.eyebrow} image={page.image.src} />

      <section className="bg-gradient-to-b from-mv-ice-blue via-white to-white py-14 lg:py-20">
        <div className="container-mv grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
          <div className="space-y-8">
            {posts.map((post) => (
              <Reveal key={post.title}>
                <article className="overflow-hidden rounded-3xl bg-white shadow-[0_24px_50px_-30px_rgb(22_119_210/0.35)] ring-1 ring-mv-border-soft">
                  <header className="bg-gradient-to-br from-mv-sky-cyan/15 via-white to-mv-gold/10 p-6 sm:p-10">
                    {post.tag && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-mv-gold/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-mv-gold-deep">
                        <Sparkles className="size-3.5" aria-hidden /> {post.tag}
                      </span>
                    )}
                    <h2 className="mt-4 text-balance font-display text-2xl font-extrabold leading-tight text-mv-deep-navy sm:text-3xl">{post.title}</h2>
                    <p className="mt-3 max-w-2xl text-pretty text-base leading-relaxed text-mv-slate sm:text-lg">{post.summary}</p>
                  </header>
                  <div className="grid gap-5 p-6 sm:grid-cols-2 sm:p-10">
                    {post.sections.map((s) => (
                      <section key={s.heading} className="rounded-2xl bg-mv-mist-blue/60 p-5 sm:p-6">
                        <h3 className="font-display text-lg font-bold text-mv-deep-navy">{s.heading}</h3>
                        <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-mv-slate">
                          {parsePolicyBody(s.body).map((block, j) =>
                            block.kind === 'p' ? (
                              <p key={j}>{block.text}</p>
                            ) : (
                              <ul key={j} className="space-y-2">
                                {block.items.map((item, k) => (
                                  <li key={k} className="flex gap-2.5">
                                    <CheckCircle2 className="mt-1 size-4 shrink-0 text-mv-sky-cyan" aria-hidden />
                                    <span>{item}</span>
                                  </li>
                                ))}
                              </ul>
                            ),
                          )}
                        </div>
                      </section>
                    ))}
                  </div>
                </article>
              </Reveal>
            ))}
          </div>

          <aside id="dang-ky" className="scroll-mt-28 lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-3xl bg-mv-brand-blue p-6 text-white shadow-soft-lg sm:p-7">
              <p className="font-display text-xl font-bold">{apply.title}</p>
              {apply.note && <p className="mt-2 text-sm leading-relaxed text-white/85">{apply.note}</p>}
              <div className="mt-5 flex flex-col gap-3">
                <Link
                  href={apply.formHref}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-mv-gold px-5 py-3 text-sm font-bold text-mv-deep-navy transition-colors hover:bg-mv-gold/90"
                >
                  <Send className="size-4" aria-hidden /> {apply.formLabel}
                </Link>
                {site.zaloChatUrl && (
                  <a
                    href={site.zaloChatUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-mv-brand-blue transition-colors hover:bg-white/90"
                  >
                    <MessageCircle className="size-4" aria-hidden /> {apply.zaloLabel}
                  </a>
                )}
                <a
                  href={`tel:${site.hotline.tel}`}
                  className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white ring-1 ring-white/40 transition-colors hover:bg-white/10"
                >
                  <Phone className="size-4" aria-hidden /> {apply.hotlineLabel} {site.hotline.display}
                </a>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </SiteChrome>
  )
}
