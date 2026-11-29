import type { Metadata } from 'next'
import { Stamp } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { ServicePageJsonLd } from '@/components/seo/service-page-json-ld'
import { ServiceFaq, ServiceFinalCta } from '@/components/service-page/service-ui'
import { ServiceConsultation } from '@/components/service-page/service-consultation'
import {
  VISA_FORM_ID,
  VisaAseanBand,
  VisaCountries,
  VisaCrossSell,
  VisaHero,
  VisaHighlights,
  VisaProcess,
  VisaScope,
  VisaSupportServices,
} from '@/components/visa/visa-service-sections'
import { VisaCatalogSection } from '@/components/visa/visa-catalog-section'
import { visaCatalogRegions } from '@/lib/visa/visa-catalog'
import { getPublicVisaCatalog } from '@/lib/visa/visa-catalog-repository'
import { SITE_URL } from '@/constants/seo'
import { getPublicFaqGroups } from '@/lib/faq/public-faq'
import { visaFaqGroups, visaServiceSeo } from '@/lib/visa/visa-service-content'

/** Re-read the CMS (Hỏi đáp, Danh mục visa) every 5 minutes; Admin edits also revalidate this path. */
export const revalidate = 300

export const metadata: Metadata = {
  title: visaServiceSeo.title,
  description: visaServiceSeo.description,
  alternates: { canonical: visaServiceSeo.canonicalPath },
  openGraph: {
    title: visaServiceSeo.title,
    description: visaServiceSeo.description,
    url: `${SITE_URL}${visaServiceSeo.canonicalPath}`,
    locale: 'vi_VN',
    type: 'website',
    images: [{ url: visaServiceSeo.ogImage }],
  },
  twitter: {
    card: 'summary_large_image',
    title: visaServiceSeo.title,
    description: visaServiceSeo.description,
    images: [visaServiceSeo.ogImage],
  },
}

/**
 * Visa service page: introduction, process, document checklists by
 * country (each with its official source), Q&A and a "Nhận tư vấn" form.
 * Content: lib/visa/visa-service-content.ts; catalogue from Admin → Danh mục
 * visa with lib/visa/visa-catalog.ts as fallback. Facts still to be confirmed:
 * docs/visa/VISA-SERVICE-PAGE.md.
 */
export default async function VisaPage() {
  const faqGroups = (await getPublicFaqGroups('visa')) ?? visaFaqGroups
  const catalog = await getPublicVisaCatalog()

  return (
    <SiteChrome>
      <ServicePageJsonLd
        path={visaServiceSeo.canonicalPath}
        title={visaServiceSeo.title}
        description={visaServiceSeo.description}
        image={visaServiceSeo.ogImage}
        breadcrumbName="Visa"
        serviceName="Tư vấn và chuẩn bị hồ sơ visa"
        serviceType="Dịch vụ hỗ trợ thị thực"
        faqGroups={faqGroups}
      />
      <VisaHero />
      <VisaHighlights />
      <VisaScope />
      <VisaProcess />
      <VisaCountries />
      <VisaCatalogSection countries={catalog.countries} regions={visaCatalogRegions} quoteHref={`#${VISA_FORM_ID}`} />
      <VisaSupportServices items={catalog.supportServices} />
      <VisaAseanBand />
      <ServiceConsultation
        id={VISA_FORM_ID}
        title="Nhận báo giá visa cho hồ sơ của bạn"
        description="Để lại nước đến, ngày dự kiến đi và số người. Chuyên viên gọi lại, tư vấn loại visa và gửi checklist giấy tờ cho bạn."
        service={{ value: 'visa', label: 'Visa' }}
        prefill={{ source: 'VISA_LANDING', landingIntent: 'VISA', serviceType: 'VISA' }}
      />
      <ServiceFaq
        groups={faqGroups}
        title="Câu hỏi thường gặp về visa"
        description="Giải đáp về thời gian, chi phí, hồ sơ, từng nước và visa đoàn doanh nghiệp. Chưa thấy câu trả lời? Gọi hotline để được hỗ trợ."
      />
      <VisaCrossSell />
      <ServiceFinalCta
        icon={Stamp}
        title="Sẵn sàng chuẩn bị hồ sơ visa?"
        description="Gửi yêu cầu để nhận checklist theo hồ sơ của bạn, hoặc nhắn Zalo, gọi hotline để chuyên viên tư vấn ngay."
        primary={{ label: 'Nhận tư vấn visa', href: `#${VISA_FORM_ID}` }}
      />
    </SiteChrome>
  )
}
