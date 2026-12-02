import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { Phone, MessageCircle } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { PageHero } from '@/components/site/page-hero'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { getPolicyPage } from '@/lib/support/get-policy-page'
import { isPolicyLive, parsePolicyBody, type PolicyPageKey } from '@/lib/support/policy-pages'
import { slugifyVi } from '@/lib/faq/faq-pages'

export async function policyMetadata(key: PolicyPageKey): Promise<Metadata> {
  const content = await getPolicyPage(key)
  if (!isPolicyLive(content)) return { title: 'Không tìm thấy trang | Minh Việt Travel', robots: { index: false } }
  return { title: content.seo.title, description: content.seo.description, alternates: { canonical: `/${key}` } }
}

/**
 * One footer "Hỗ trợ" document (Điều khoản, Bảo mật, Thanh toán) from
 * Admin → Nội dung trang. 404 until Minh Việt switches it on with the
 * approved text (brief mục 12: no self-written legal terms).
 */
export async function PolicyDocumentPage({ pageKey }: { pageKey: PolicyPageKey }) {
  const [content, site] = await Promise.all([getPolicyPage(pageKey), getSiteInfo()])
  if (!isPolicyLive(content)) notFound()
  const { page } = content
  const sections = page.sections.map((s, i) => ({ ...s, id: `${i + 1}-${slugifyVi(s.heading)}` }))

  return (
    <SiteChrome>
      <PageHero eyebrow={page.eyebrow} title={page.title} description={page.intro} breadcrumb={page.title} />

      <section className="bg-gradient-to-b from-mv-ice-blue to-white py-14 lg:py-20">
        <div className="container-mv grid gap-10 lg:grid-cols-[260px_1fr] lg:gap-14">
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <nav aria-label="Mục lục" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-mv-border-soft">
              <p className="text-xs font-semibold uppercase tracking-wide text-mv-journey-blue">Mục lục</p>
              <ol className="mt-3 space-y-2 text-sm">
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="flex gap-2 text-mv-slate hover:text-mv-brand-blue">
                      <span className="font-semibold text-mv-journey-blue">{i + 1}.</span>
                      {s.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          <article className="min-w-0 rounded-3xl bg-white p-6 shadow-[0_24px_50px_-30px_rgb(22_119_210/0.35)] ring-1 ring-mv-border-soft sm:p-10">
            {page.effectiveNote && <p className="mb-6 text-sm font-medium text-mv-journey-blue">{page.effectiveNote}</p>}
            <div className="space-y-10">
              {sections.map((s, i) => (
                <section key={s.id} id={s.id} className="scroll-mt-28">
                  <h2 className="font-display text-xl font-bold text-mv-deep-navy sm:text-2xl">
                    {i + 1}. {s.heading}
                  </h2>
                  <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-mv-slate">
                    {parsePolicyBody(s.body).map((block, j) =>
                      block.kind === 'p' ? (
                        <p key={j}>{block.text}</p>
                      ) : (
                        <ul key={j} className="list-disc space-y-1.5 pl-5 marker:text-mv-sky-cyan">
                          {block.items.map((item, k) => (
                            <li key={k}>{item}</li>
                          ))}
                        </ul>
                      ),
                    )}
                  </div>
                </section>
              ))}
            </div>

            <div className="mt-12 flex flex-col gap-3 rounded-2xl bg-mv-mist-blue p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-mv-deep-navy">{page.contactNote}</p>
              <div className="flex flex-wrap gap-2">
                <a href={`tel:${site.hotline.tel}`} className="inline-flex items-center gap-2 rounded-full bg-mv-brand-blue px-4 py-2 text-sm font-semibold text-white">
                  <Phone className="size-4" aria-hidden /> {site.hotline.display}
                </a>
                <Link href="/contact" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-mv-brand-blue ring-1 ring-mv-border-soft">
                  <MessageCircle className="size-4" aria-hidden /> Liên hệ
                </Link>
              </div>
            </div>
          </article>
        </div>
      </section>
    </SiteChrome>
  )
}
