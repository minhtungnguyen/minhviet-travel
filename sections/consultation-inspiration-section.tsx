import { getHomepageContent } from '@/lib/cms/client'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import { HaiPhongTeaser } from '@/components/hai-phong/hai-phong-teaser'

/**
 * Homepage consultation section (brief item 09): the lead form on the left,
 * the entry to the Hải Phòng chuyên đề on the right (item 06), whose text
 * and images are edited in Admin → Nội dung trang → Khám phá Hải Phòng.
 * Below `lg` it is one column with the form first.
 */
export async function ConsultationInspirationSection() {
  const [{ finalCta }, haiPhong] = await Promise.all([getHomepageContent(), getCmsPageContent('hai-phong')])

  return (
    <section id="lead-form" className="scroll-mt-20 bg-gradient-mv-consultation py-16 lg:py-20">
      <div className="container-mv">
        <div className="grid gap-10 lg:grid-cols-[0.46fr_0.54fr] lg:items-start lg:gap-9 [&>*]:min-w-0">
          <ConsultationTabs content={finalCta} serviceOptions={finalCta.corporate.serviceOptions} homepageFields />
          <HaiPhongTeaser teaser={haiPhong.teaser} routes={haiPhong.routes} />
        </div>
      </div>
    </section>
  )
}
