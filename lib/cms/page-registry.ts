import { RELATED_TOURS_CMS_KEY, relatedToursContentSchema, relatedToursContentSeed, relatedToursSectionLabels } from '@/lib/related-tours/content'
import { BRAND_COVER_CMS_KEY, brandCoverContentSchema, brandCoverContentSeed, brandCoverSectionLabels } from '@/lib/brand-cover/cover-content'
import type { z } from 'zod'
import { homepageContentSchema } from '@/lib/cms/schema'
import { homepageContentSeed } from '@/lib/cms/content/homepage.seed'
import { visaPageContentSchema, visaPageContentSeed } from '@/lib/visa/visa-page-content'
import { insuranceLandingContentSchema } from '@/lib/insurance/insurance-schema'
import { insuranceContentSeed } from '@/lib/insurance/insurance-content-seed'
import { SHOWROOM_CMS_PAGES } from '@/lib/showroom/cms-pages'
import { cruisePageContentSchema, cruisePageContentSeed } from '@/lib/showroom/cruise-page-content'
import { HOTEL_SPEC_CMS_KEY, hotelSpecContentSchema, hotelSpecContentSeed, hotelSpecSectionLabels } from '@/lib/showroom/hotel-spec-content'
import { GROUP_TOUR_CMS_PAGES } from '@/lib/group-tours/cms-content'
import { SCHEDULED_COMBO_CMS_PAGE } from '@/lib/scheduled-combos/cms-content'
import { AUDIENCE_CMS_PAGES } from '@/lib/audience-tours/cms-pages'
import { siteMenuSchema, siteMenuSeed } from '@/lib/site-menu/site-menu'
import { aboutPageContentSchema, aboutPageContentSeed } from '@/lib/about/about-page-content'
import { studentToursContentSchema, studentToursSectionLabels, STUDENT_PROGRAMS_ADMIN_PATH, STUDENT_TOURS_PATH } from '@/lib/student-tours/student-tours-content'
import { studentToursContentSeed } from '@/lib/student-tours/student-tours-seed'
import { toursHubContentSchema, toursHubContentSeed, toursHubSectionLabels } from '@/lib/tours-hub/tours-hub-content'
import { customTourContentSchema, customTourContentSeed, customTourSectionLabels } from '@/lib/custom-tour/custom-tour-content'
import { SAMPLE_PROGRAMS_PATH, sampleProgramsContentSchema, sampleProgramsSectionLabels } from '@/lib/custom-tour/sample-programs-content'
import { sampleProgramsContentSeed } from '@/lib/custom-tour/sample-programs-seed'
import { micePageContentSchema, micePageContentSeed, miceSectionLabels } from '@/lib/mice/mice-page-content'
import { capabilityProfileContentSchema, capabilityProfileContentSeed } from '@/lib/capability-profile/capability-profile-content'
import { haiPhongContentSchema, haiPhongContentSeed } from '@/lib/hai-phong/hai-phong-content'
import { siteFooterSchema, siteFooterSeed } from '@/lib/site-footer/site-footer'
import { faqHubContentSchema, faqHubContentSeed } from '@/lib/support/faq-hub-content'
import { POLICY_PAGES, POLICY_SECTION_LABELS, policyPageSchema } from '@/lib/support/policy-pages'
import { careersPageContentSchema, careersPageContentSeed } from '@/lib/careers/careers-page-content'
import { contactPageContentSchema, contactPageContentSeed } from '@/lib/contact/contact-page-content'
import { carRentalContentSchema, carRentalSectionLabels } from '@/lib/car-rental/car-rental-content'
import { carRentalSeed } from '@/lib/car-rental/car-rental-seed'
import {
  BUSINESS_ACCOUNT_PATH,
  businessAccountContentSchema,
  businessAccountContentSeed,
  businessAccountSectionLabels,
} from '@/lib/business-account/business-account-content'
import { COMMENT_CMS_KEY, commentContentSchema, commentContentSeed, commentSectionLabels } from '@/lib/comments/comment-content'
import { CONSENT_CMS_KEY, consentContentSchema, consentContentSeed, consentSectionLabels } from '@/lib/consent/consent-content'
import { MASCOT_CMS_KEY, mascotContentSchema, mascotContentSeed, mascotSectionLabels } from '@/lib/mascot/mascot-content'
import { flightPageContentSchema, flightPageContentSeed, flightPageSectionLabels } from '@/lib/flight/flight-page-content'
import {
  SERVICE_TOPIC_BLOCK_CMS_KEY,
  serviceTopicBlockContentSchema,
  serviceTopicBlockContentSeed,
  serviceTopicBlockSectionLabels,
} from '@/lib/content/service-topic-block-content'
import { SHARE_KIT_CMS_KEY, shareKitContentSchema, shareKitContentSeed, shareKitSectionLabels } from '@/lib/share-kit/share-kit-content'
import {
  PIPELINE_GUIDE_CMS_KEY,
  pipelineGuideContentSchema,
  pipelineGuideContentSeed,
  pipelineGuideSectionLabels,
} from '@/lib/pipelines/guide-content'
import { SALES_ASSISTANT_CMS_KEY, salesAssistantContentSchema, salesAssistantContentSeed, salesAssistantSectionLabels } from '@/lib/sales-assistant/assistant-content'
import { AI_ASSISTANT_CMS_KEY, aiAssistantContentSchema, aiAssistantContentSeed, aiAssistantSectionLabels } from '@/lib/ai-marketing/assistant-content'

/**
 * Every page whose text and images are edited in Admin → Nội dung trang.
 *
 * A page = one `cms_pages` row (slug = key) on the main website. Each
 * top-level key of its schema = one `cms_sections` row with one block
 * holding that slice as JSON. The code seed is what the page shows until
 * something is published, and stays the fallback for any invalid section.
 *
 * Adding a page: give it a Zod schema + seed and a seam function that calls
 * `getCmsPageContent(key)`, then add it here. No database change needed.
 */

export type CmsPageType = 'HOME' | 'SERVICE_HUB' | 'LANDING_PAGE' | 'STATIC_PAGE' | 'CONTACT' | 'POLICY'

export interface CmsPageDefinition<S extends z.ZodObject = z.ZodObject> {
  key: string
  label: string
  /** Public URL, for "Xem trang" and cache revalidation. */
  path: string
  pageType: CmsPageType
  schema: S
  seed: z.infer<S>
  /** Section labels shown in the editor (top-level key → Vietnamese name). */
  sectionLabels?: Record<string, string>
  /** Product/rate data or settings owned elsewhere: shown read-only, never saved from this editor. */
  readOnlyKeys?: string[]
  /** Sections edited on their own Admin screen: this editor links there and never overwrites them. */
  managedKeys?: Record<string, { label: string; href: string }>
}

const definePage = <S extends z.ZodObject>(def: CmsPageDefinition<S>) => def

export const CMS_PAGES = {
  home: definePage({
    key: 'home',
    label: 'Trang chủ',
    path: '/',
    pageType: 'HOME',
    schema: homepageContentSchema,
    seed: homepageContentSeed as z.infer<typeof homepageContentSchema>,
    sectionLabels: {
      seo: 'SEO (tiêu đề, mô tả khi chia sẻ)',
      hero: 'Ảnh bìa đầu trang (ảnh, video, tiêu đề, nút)',
      trustStrip: 'Dải số liệu & đối tác',
      coreServices: 'Dịch vụ cốt lõi',
      enterpriseMice: 'Doanh nghiệp & MICE',
      aiAdvisor: 'Khối tư vấn hành trình',
      featuredJourneys: 'Hành trình nổi bật',
      destinations: 'Điểm đến',
      brandCenter: 'Hành trình & năng lực',
      deals: 'Ưu đãi đang chạy (chữ tiêu đề; ưu đãi lấy từ mục Ưu đãi)',
      spotlight: 'Banner động (dưới Khám phá Hải Phòng, cạnh form tư vấn)',
      finalCta: 'Khối tư vấn: biểu mẫu (2 nhóm khách)',
    },
  }),
  visa: definePage({
    key: 'visa',
    label: 'Visa',
    path: '/visa',
    pageType: 'SERVICE_HUB',
    schema: visaPageContentSchema,
    seed: visaPageContentSeed,
    sectionLabels: {
      seo: 'SEO',
      hero: 'Ảnh bìa đầu trang',
      highlights: 'Điểm nổi bật',
      scope: 'Phạm vi dịch vụ',
      process: 'Quy trình',
      countries: 'Nước nổi bật',
      catalog: 'Danh mục visa (tiêu đề)',
      supportServices: 'Dịch vụ hỗ trợ',
      asean: 'Miễn visa ASEAN',
      consultation: 'Khối tư vấn',
      faq: 'Hỏi đáp (tiêu đề)',
      crossSell: 'Dịch vụ liên quan',
      finalCta: 'Kêu gọi cuối trang',
    },
  }),
  insurance: definePage({
    key: 'insurance',
    label: 'Bảo hiểm du lịch',
    path: '/insurance',
    pageType: 'SERVICE_HUB',
    schema: insuranceLandingContentSchema,
    seed: insuranceContentSeed,
    sectionLabels: {
      seo: 'SEO',
      hero: 'Ảnh bìa đầu trang',
      whyBuy: 'Vì sao nên mua',
      zones: 'Vùng bảo hiểm',
      calculator: 'Tính phí (tiêu đề)',
      process: 'Quy trình mua & bồi thường',
      benefits: 'Quyền lợi (tiêu đề)',
      compare: 'So sánh gói (tiêu đề)',
      faqSection: 'Hỏi đáp (tiêu đề)',
      articles: 'Bài kiến thức (tiêu đề)',
      finalCta: 'Kêu gọi cuối trang',
      eligibility: 'Điều kiện tham gia',
      plans: 'Các gói bảo hiểm',
      benefitRows: 'Bảng quyền lợi',
      premiumRates: 'Biểu phí',
      faqs: 'Câu hỏi thường gặp',
      provider: 'Nhà bảo hiểm',
    },
    // Rates and benefits come from the insurer's official table: not editorial copy.
    readOnlyKeys: ['plans', 'benefitRows', 'premiumRates', 'eligibility', 'provider', 'faqs'],
  }),
  about: definePage({
    key: 'about',
    label: 'Giới thiệu',
    path: '/about',
    pageType: 'STATIC_PAGE',
    schema: aboutPageContentSchema,
    seed: aboutPageContentSeed,
    sectionLabels: {
      seo: 'SEO',
      hero: 'Ảnh bìa đầu trang',
      story: 'Câu chuyện Minh Việt',
      milestones: 'Các mốc chính (ngày lấy từ Cài đặt → Công ty)',
      whyChoose: 'Vì sao chọn Minh Việt (số liệu lấy từ Trang chủ → Dải số liệu)',
      leadership: 'Tiêu đề khối Lãnh đạo (thông điệp và ảnh sửa ở Trang chủ → Hành trình & năng lực → Thông điệp từ lãnh đạo; Tầm nhìn, sứ mệnh sửa ở Hồ sơ năng lực)',
      team: 'Đội ngũ (bật "Hiện trên website" khi đã có danh sách được duyệt; tắt thì link chân trang tự ẩn)',
      mediaMentions: 'Xuất hiện trên (báo, đài, hiệp hội, danh bạ nói về Minh Việt; tắt hoặc trống thì tự ẩn)',
    },
  }),
  // Vé máy bay: only the hero images for now (rest of the copy is in code).
  've-may-bay': definePage({
    key: 've-may-bay',
    label: 'Vé máy bay',
    path: '/ve-may-bay',
    pageType: 'SERVICE_HUB',
    schema: flightPageContentSchema,
    seed: flightPageContentSeed,
    sectionLabels: flightPageSectionLabels,
  }),
  // Brief mục 23: Thuê xe (routes, vehicle groups, prices, own hotline).
  'car-rental': definePage({
    key: 'car-rental',
    label: 'Thuê xe',
    path: '/car-rental',
    pageType: 'SERVICE_HUB',
    schema: carRentalContentSchema,
    seed: carRentalSeed,
    sectionLabels: carRentalSectionLabels,
  }),
  // Brief mục 17: footer "Tuyển dụng".
  'tuyen-dung': definePage({
    key: 'tuyen-dung',
    label: 'Tuyển dụng',
    path: '/tuyen-dung',
    pageType: 'STATIC_PAGE',
    schema: careersPageContentSchema,
    seed: careersPageContentSeed,
    sectionLabels: {
      seo: 'SEO (tiêu đề, mô tả khi chia sẻ)',
      page: 'Đầu trang (tắt "Hiện trên website" thì trang và link chân trang cùng ẩn)',
      posts: 'Bài tuyển dụng (không ghi con số hoa hồng, thu nhập)',
      apply: 'Khối đăng ký (hotline, Zalo lấy từ Cài đặt → Công ty)',
    },
  }),
  'ho-so-nang-luc': definePage({
    key: 'ho-so-nang-luc',
    label: 'Hồ sơ năng lực',
    path: '/ho-so-nang-luc',
    pageType: 'STATIC_PAGE',
    schema: capabilityProfileContentSchema,
    seed: capabilityProfileContentSeed,
    sectionLabels: {
      seo: 'SEO',
      entryButton: 'Nút "Xem Hồ Sơ Năng Lực" ở trang chủ và Giới thiệu',
      hero: 'Ảnh bìa đầu trang',
      download: 'Nút tải PDF (link và chữ trên nút ở Cài đặt → Công ty)',
      facts: 'Dải số liệu (năm thành lập, năm thương hiệu lấy từ Cài đặt)',
      letter: 'Thư ngỏ',
      vision: 'Tầm nhìn, sứ mệnh, giá trị cốt lõi',
      whyUs: 'Lý do chọn Minh Việt',
      services: 'Dịch vụ cung cấp',
      destinations: 'Tuyến điểm nổi bật',
      enterprise: 'Sản phẩm cho doanh nghiệp',
      leisure: 'Sản phẩm cho cá nhân, gia đình',
      process: 'Quy trình 6 bước',
      strengths: 'Năng lực & lợi thế',
      clients: 'Khách hàng (ảnh và bảng logo khách hàng)',
      partners: 'Đối tác (logo lấy từ Admin → Đối tác)',
      commitment: 'Cam kết',
      closing: 'Lời cảm ơn & liên hệ',
    },
  }),
  mice: definePage({
    key: 'mice',
    label: 'Sự kiện & MICE',
    path: '/mice',
    pageType: 'LANDING_PAGE',
    schema: micePageContentSchema,
    seed: micePageContentSeed,
    sectionLabels: miceSectionLabels,
  }),
  // Work order 13/12 mục I: /tours = cổng chọn 3 loại tour.
  tours: definePage({
    key: 'tours',
    label: 'Tour (cổng chọn loại tour)',
    path: '/tours',
    pageType: 'LANDING_PAGE',
    schema: toursHubContentSchema,
    seed: toursHubContentSeed,
    sectionLabels: toursHubSectionLabels,
  }),
  'tour-thiet-ke': definePage({
    key: 'tour-thiet-ke',
    label: 'Tour thiết kế trọn gói',
    path: '/tour-thiet-ke',
    pageType: 'LANDING_PAGE',
    schema: customTourContentSchema,
    seed: customTourContentSeed,
    sectionLabels: customTourSectionLabels,
  }),
  'chuong-trinh-mau': definePage({
    key: 'chuong-trinh-mau',
    label: 'Chương trình mẫu tour đoàn',
    path: SAMPLE_PROGRAMS_PATH,
    pageType: 'LANDING_PAGE',
    schema: sampleProgramsContentSchema,
    seed: sampleProgramsContentSeed,
    sectionLabels: sampleProgramsSectionLabels,
    managedKeys: { programs: { label: 'Tour đoàn thiết kế riêng', href: '/admin/tour-doan' } },
  }),
  'hai-phong': definePage({
    key: 'hai-phong',
    label: 'Khám phá Hải Phòng',
    path: '/kham-pha-hai-phong',
    pageType: 'LANDING_PAGE',
    schema: haiPhongContentSchema,
    seed: haiPhongContentSeed,
    sectionLabels: {
      seo: 'SEO',
      teaser: 'Khối giới thiệu ở trang chủ (cột phải khối tư vấn)',
      hero: 'Ảnh bìa đầu trang',
      decor: 'Hình 3D trang trí ở góc các khối (dùng ảnh PNG/WebP nền trong suốt; ô trống = không hiện)',
      intro: 'Lời giới thiệu chuyên đề',
      heritage: 'Di sản thế giới trên hành trình',
      routes: 'Ba lối khám phá',
      programs: 'Hành trình gợi ý (chữ của khối; từng tour sửa ở Dịch vụ → Tour đoàn thiết kế riêng)',
      videos: 'Video Hải Phòng (dán link YouTube; chưa có link thì khối tự ẩn)',
      news: 'Tin tức Hải Phòng (sau video)',
      business: 'Doanh nghiệp & chuyên gia nước ngoài',
      consult: 'Biểu mẫu tư vấn cuối trang',
    },
  }),
  contact: definePage({
    key: 'contact',
    label: 'Liên hệ',
    path: '/contact',
    pageType: 'CONTACT',
    schema: contactPageContentSchema,
    seed: contactPageContentSeed,
    sectionLabels: {
      seo: 'SEO',
      hero: 'Đầu trang',
      infoCard: 'Thẻ thông tin (địa chỉ, hotline, email lấy từ Cài đặt → Công ty)',
      channels: 'Kết nối nhanh (Zalo, QR lấy từ Cài đặt)',
      map: 'Bản đồ văn phòng',
    },
  }),
  // Brief mục 18 (giai đoạn 1, phương án A): yêu cầu cấp tài khoản doanh
  // nghiệp + chữ trang Đăng nhập nội bộ. No portal features are promised.
  'tai-khoan-doanh-nghiep': definePage({
    key: 'tai-khoan-doanh-nghiep',
    label: 'Tài khoản doanh nghiệp',
    path: BUSINESS_ACCOUNT_PATH,
    pageType: 'STATIC_PAGE',
    schema: businessAccountContentSchema,
    seed: businessAccountContentSeed,
    sectionLabels: businessAccountSectionLabels,
  }),
  // Brief mục 19: chữ khu Hỏi đáp/Bình luận + nút Chia sẻ (trang tour và bài viết).
  'binh-luan-chia-se': definePage({
    key: COMMENT_CMS_KEY,
    label: 'Bình luận & Chia sẻ (trang tour, bài viết)',
    path: '/tin-tuc',
    pageType: 'STATIC_PAGE',
    schema: commentContentSchema,
    seed: commentContentSeed,
    sectionLabels: commentSectionLabels,
  }),
  // Brief "chủ đề dịch vụ": chữ của khối bài viết trên trang dịch vụ (bài nào hiện do "Chủ đề dịch vụ liên quan" ở Admin → Tin tức).
  'bai-viet-theo-dich-vu': definePage({
    key: SERVICE_TOPIC_BLOCK_CMS_KEY,
    label: 'Bài viết theo trang dịch vụ',
    path: '/ve-may-bay',
    pageType: 'STATIC_PAGE',
    schema: serviceTopicBlockContentSchema,
    seed: serviceTopicBlockContentSeed,
    sectionLabels: serviceTopicBlockSectionLabels,
  }),
  // Tour của Minh Việt đến nơi bài viết nói tới (owner 22/12/2026).
  'tour-theo-bai-viet': definePage({
    key: RELATED_TOURS_CMS_KEY,
    label: 'Tour theo địa danh dưới bài viết',
    path: '/tin-tuc',
    pageType: 'STATIC_PAGE',
    schema: relatedToursContentSchema,
    seed: relatedToursContentSeed,
    sectionLabels: relatedToursSectionLabels,
  }),
  // Trợ lý truyền thông AI (PR3): công tắc chạy 06:00 và quy tắc viết; Admin only.
  'tro-ly-truyen-thong': definePage({
    key: AI_ASSISTANT_CMS_KEY,
    label: 'Trợ lý truyền thông AI (chạy tự động, quy tắc viết)',
    path: '/admin/ai-hub/truyen-thong',
    pageType: 'STATIC_PAGE',
    schema: aiAssistantContentSchema,
    seed: aiAssistantContentSeed,
    sectionLabels: aiAssistantSectionLabels,
  }),
  // Trợ lý bán hàng AI: giọng văn, tin mẫu, câu kết và chữ ký; Admin only.
  'tro-ly-ban-hang': definePage({
    key: SALES_ASSISTANT_CMS_KEY,
    label: 'Trợ lý bán hàng AI (cách viết tin trả lời khách)',
    path: '/admin/ai-hub/ban-hang',
    pageType: 'STATIC_PAGE',
    schema: salesAssistantContentSchema,
    seed: salesAssistantContentSeed,
    sectionLabels: salesAssistantSectionLabels,
  }),
  // Ảnh bìa thương hiệu (22/12/2026): 2 mẫu tự vẽ + Kho ảnh bìa gắn nhãn địa danh; Admin only.
  'anh-bia-thuong-hieu': definePage({
    key: BRAND_COVER_CMS_KEY,
    label: 'Ảnh bìa thương hiệu (kho ảnh bìa bài viết)',
    path: '/admin/ai-hub/truyen-thong',
    pageType: 'STATIC_PAGE',
    schema: brandCoverContentSchema,
    seed: brandCoverContentSeed,
    sectionLabels: brandCoverSectionLabels,
  }),
  // Marketing tháng 1: mẫu caption + hashtag của Admin → Chia sẻ MXH (Share Kit).
  'chia-se-mxh': definePage({
    key: SHARE_KIT_CMS_KEY,
    label: 'Chia sẻ mạng xã hội (mẫu caption, hashtag)',
    path: '/tin-tuc',
    pageType: 'STATIC_PAGE',
    schema: shareKitContentSchema,
    seed: shareKitContentSeed,
    sectionLabels: shareKitSectionLabels,
  }),
  // Admin only: "Việc tiếp theo" + "Hướng dẫn bước này" on the Pipeline card (bài viết, Nhập bằng AI).
  'huong-dan-quy-trinh': definePage({
    key: PIPELINE_GUIDE_CMS_KEY,
    label: 'Hướng dẫn quy trình (Admin: bài viết, Nhập bằng AI)',
    path: '/admin/tin-tuc',
    pageType: 'STATIC_PAGE',
    schema: pipelineGuideContentSchema,
    seed: pipelineGuideContentSeed,
    sectionLabels: pipelineGuideSectionLabels,
  }),
  // Mascot Phượng: nút trợ lý góc phải, bảng chào, 404, danh sách trống, sau khi gửi form.
  'tro-ly-phuong': definePage({
    key: MASCOT_CMS_KEY,
    label: 'Trợ lý Phượng (mọi trang)',
    path: '/',
    pageType: 'STATIC_PAGE',
    schema: mascotContentSchema,
    seed: mascotContentSeed,
    sectionLabels: mascotSectionLabels,
  }),
  // Luật 91/2025: thanh hỏi đồng ý cookie thống kê (Google Analytics / Tag Manager chỉ chạy khi khách đồng ý).
  'dong-y-cookie': definePage({
    key: CONSENT_CMS_KEY,
    label: 'Thanh đồng ý cookie (mọi trang)',
    path: '/',
    pageType: 'STATIC_PAGE',
    schema: consentContentSchema,
    seed: consentContentSeed,
    sectionLabels: consentSectionLabels,
  }),
  // Footer "Hỗ trợ" (brief mục 12).
  'hoi-dap': definePage({
    key: 'hoi-dap',
    label: 'Hỏi đáp (trang chung)',
    path: '/hoi-dap',
    pageType: 'STATIC_PAGE',
    schema: faqHubContentSchema,
    seed: faqHubContentSeed,
    sectionLabels: {
      seo: 'SEO',
      hero: 'Ảnh bìa đầu trang',
      topics: 'Tên và mô tả từng nhóm (câu hỏi sửa ở Admin → Hỏi đáp)',
      contact: 'Khối liên hệ cuối trang',
    },
  }),
  'dieu-khoan': definePage({
    key: 'dieu-khoan',
    label: POLICY_PAGES['dieu-khoan'].label,
    path: POLICY_PAGES['dieu-khoan'].path,
    pageType: 'POLICY',
    schema: policyPageSchema,
    seed: POLICY_PAGES['dieu-khoan'].seed,
    sectionLabels: POLICY_SECTION_LABELS,
  }),
  'chinh-sach-bao-mat': definePage({
    key: 'chinh-sach-bao-mat',
    label: POLICY_PAGES['chinh-sach-bao-mat'].label,
    path: POLICY_PAGES['chinh-sach-bao-mat'].path,
    pageType: 'POLICY',
    schema: policyPageSchema,
    seed: POLICY_PAGES['chinh-sach-bao-mat'].seed,
    sectionLabels: POLICY_SECTION_LABELS,
  }),
  'huong-dan-thanh-toan': definePage({
    key: 'huong-dan-thanh-toan',
    label: POLICY_PAGES['huong-dan-thanh-toan'].label,
    path: POLICY_PAGES['huong-dan-thanh-toan'].path,
    pageType: 'POLICY',
    schema: policyPageSchema,
    seed: POLICY_PAGES['huong-dan-thanh-toan'].seed,
    sectionLabels: POLICY_SECTION_LABELS,
  }),
  'giai-quyet-khieu-nai': definePage({
    key: 'giai-quyet-khieu-nai',
    label: POLICY_PAGES['giai-quyet-khieu-nai'].label,
    path: POLICY_PAGES['giai-quyet-khieu-nai'].path,
    pageType: 'POLICY',
    schema: policyPageSchema,
    seed: POLICY_PAGES['giai-quyet-khieu-nai'].seed,
    sectionLabels: POLICY_SECTION_LABELS,
  }),
  'chinh-sach-gia': definePage({
    key: 'chinh-sach-gia',
    label: POLICY_PAGES['chinh-sach-gia'].label,
    path: POLICY_PAGES['chinh-sach-gia'].path,
    pageType: 'POLICY',
    schema: policyPageSchema,
    seed: POLICY_PAGES['chinh-sach-gia'].seed,
    sectionLabels: POLICY_SECTION_LABELS,
  }),
  'dieu-kien-dich-vu': definePage({
    key: 'dieu-kien-dich-vu',
    label: POLICY_PAGES['dieu-kien-dich-vu'].label,
    path: POLICY_PAGES['dieu-kien-dich-vu'].path,
    pageType: 'POLICY',
    schema: policyPageSchema,
    seed: POLICY_PAGES['dieu-kien-dich-vu'].seed,
    sectionLabels: POLICY_SECTION_LABELS,
  }),
  'doi-huy-hoan-tien': definePage({
    key: 'doi-huy-hoan-tien',
    label: POLICY_PAGES['doi-huy-hoan-tien'].label,
    path: POLICY_PAGES['doi-huy-hoan-tien'].path,
    pageType: 'POLICY',
    schema: policyPageSchema,
    seed: POLICY_PAGES['doi-huy-hoan-tien'].seed,
    sectionLabels: POLICY_SECTION_LABELS,
  }),
  'ho-tro-khach-hang': definePage({
    key: 'ho-tro-khach-hang',
    label: POLICY_PAGES['ho-tro-khach-hang'].label,
    path: POLICY_PAGES['ho-tro-khach-hang'].path,
    pageType: 'POLICY',
    schema: policyPageSchema,
    seed: POLICY_PAGES['ho-tro-khach-hang'].seed,
    sectionLabels: POLICY_SECTION_LABELS,
  }),
  // Brief item 15. Ships and areas (vịnh, tuyến sông) stay in Admin → Showroom.
  cruises: definePage({
    key: 'cruises',
    label: 'Du thuyền',
    path: '/cruises',
    pageType: 'SERVICE_HUB',
    schema: cruisePageContentSchema,
    seed: cruisePageContentSeed,
    sectionLabels: {
      seo: 'SEO (tiêu đề, mô tả khi chia sẻ)',
      hero: 'Đầu trang (số tàu, số vùng tự đếm từ Showroom)',
      seaGroup: 'Nhóm Du thuyền biển & vịnh',
      riverGroup: 'Nhóm Du thuyền sông (thẻ tuyến chưa có tàu)',
      guide: 'Chọn vịnh',
      audiences: 'Tàu nào hợp với ai',
      steps: 'Quy trình đặt tàu',
      faqs: 'Hỏi đáp',
    },
  }),
  ...SHOWROOM_CMS_PAGES,
  // Combo có lịch và giá (22/12/2026): text around the data of Admin → Combo du lịch.
  'combo-co-lich': definePage(SCHEDULED_COMBO_CMS_PAGE),
  // Thẻ thông số khách sạn (15/12/2026): tile labels, section titles, notes, /hotels filters.
  [HOTEL_SPEC_CMS_KEY]: definePage({
    key: HOTEL_SPEC_CMS_KEY,
    label: 'Khách sạn: thẻ thông số, bộ lọc và form báo giá',
    path: '/hotels',
    pageType: 'SERVICE_HUB',
    schema: hotelSpecContentSchema,
    seed: hotelSpecContentSeed,
    sectionLabels: hotelSpecSectionLabels,
  }),
  // Not a page of its own: the header menu on every page. Publishing it
  // expires `cms-page:site-menu`, which the root layout reads with.
  'site-menu': definePage({
    key: 'site-menu',
    label: 'Menu đầu trang (mọi trang)',
    path: '/',
    pageType: 'STATIC_PAGE',
    schema: siteMenuSchema,
    seed: siteMenuSeed,
    sectionLabels: {
      utility: 'Thanh trên cùng (máy tính)',
      main: 'Các mục menu chính',
      cta: 'Nút liên hệ bên phải',
    },
  }),
  // Not a page either: the footer on every page, read in the root layout.
  'site-footer': definePage({
    key: 'site-footer',
    label: 'Chân trang (mọi trang)',
    path: '/',
    pageType: 'STATIC_PAGE',
    schema: siteFooterSchema,
    seed: siteFooterSeed,
    sectionLabels: {
      newsletter: 'Dải đăng ký bản tin',
      brand: 'Câu giới thiệu dưới logo (tên công ty lấy từ Cài đặt)',
      columns: 'Các cột liên kết (link tới trang chưa bật sẽ tự ẩn)',
      contact: 'Tiêu đề cột liên hệ (địa chỉ, hotline lấy từ Cài đặt)',
      bottom: 'Dòng cuối trang',
      bctBadge: 'Logo Bộ Công Thương (chỉ dán khi Bộ đã duyệt)',
    },
  }),
  ...GROUP_TOUR_CMS_PAGES,
  // Brief mục 16: Tour doanh nghiệp, Tour gia đình, Team Building.
  ...AUDIENCE_CMS_PAGES,
  // Owner 21/12/2026: chuyên đề "Học qua trải nghiệm", dòng sản phẩm chủ lực.
  'tour-hoc-sinh-sinh-vien': definePage({
    key: 'tour-hoc-sinh-sinh-vien',
    label: 'Tour học sinh, sinh viên',
    path: STUDENT_TOURS_PATH,
    pageType: 'LANDING_PAGE',
    schema: studentToursContentSchema,
    seed: studentToursContentSeed,
    sectionLabels: studentToursSectionLabels,
    managedKeys: { programs: { label: 'Tour học sinh, sinh viên', href: STUDENT_PROGRAMS_ADMIN_PATH } },
  }),
} satisfies Record<string, CmsPageDefinition>

export type CmsPageKey = keyof typeof CMS_PAGES

export function isCmsPageKey(value: string): value is CmsPageKey {
  return Object.prototype.hasOwnProperty.call(CMS_PAGES, value)
}

export const cmsPageCacheTag = (key: string) => `cms-page:${key}`
