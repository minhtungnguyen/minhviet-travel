import type { Metadata } from 'next'
import { SiteChrome } from '@/components/site/site-chrome'
import { PageHero } from '@/components/site/page-hero'
import { Reveal } from '@/components/mv/reveal'
import { BusinessAccountForm } from '@/components/business-account/business-account-form'
import { getBusinessAccountContent } from '@/lib/business-account/get-business-account'
import { BUSINESS_ACCOUNT_PATH } from '@/lib/business-account/business-account-content'

export const revalidate = 300

const FORM_ANCHOR = 'yeu-cau'

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getBusinessAccountContent()
  return { title: seo.title, description: seo.description, alternates: { canonical: BUSINESS_ACCOUNT_PATH } }
}

/**
 * Brief mục 18, giai đoạn 1 (phương án A). Every word and the image from
 * Admin → Nội dung trang → Tài khoản doanh nghiệp. The form sends a lead;
 * no account is created and no portal feature is promised.
 */
export default async function BusinessAccountPage() {
  const { page, steps, form } = await getBusinessAccountContent()

  return (
    <SiteChrome>
      <PageHero
        eyebrow={page.eyebrow}
        title={page.title}
        description={page.intro}
        breadcrumb={page.eyebrow}
        image={page.image.src}
        ctas={[{ label: form.submitLabel, href: `#${FORM_ANCHOR}`, variant: 'gold' }]}
      />

      <section className="bg-gradient-to-b from-mv-ice-blue via-white to-white py-14 lg:py-20">
        <div className="container-mv grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
          <Reveal>
            <h2 className="font-display text-2xl font-extrabold text-mv-deep-navy sm:text-3xl">{steps.title}</h2>
            <ol className="mt-6 space-y-4">
              {steps.items.map((step, i) => (
                <li key={step.title} className="flex gap-4 rounded-2xl bg-white p-5 shadow-[0_18px_40px_-28px_rgb(22_119_210/0.45)] ring-1 ring-mv-border-soft">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-mv-journey-blue to-mv-sky-cyan font-display text-lg font-extrabold text-white">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-bold text-mv-deep-navy">{step.title}</h3>
                    <p className="mt-1 text-pretty text-[15px] leading-relaxed text-mv-slate">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>

          <div id={FORM_ANCHOR} className="scroll-mt-28">
            <BusinessAccountForm form={form} />
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
