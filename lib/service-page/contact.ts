/**
 * Contact facts shared by the bright service pages (/visa, /insurance,
 * matching /ve-may-bay). Hotline and office address confirmed by the
 * business on 2026-11-29. Keep in sync with lib/flight/flight-service-content.ts.
 */
export const MV_HOTLINE_DISPLAY = '0934 368 132'
export const MV_HOTLINE_TEL = 'tel:0934368132'
export const MV_ZALO_HREF = 'https://zalo.me/0934368132'
export const MV_OFFICE_ADDRESS = 'Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Gia Viên, Hải Phòng'
export const MV_OFFICE_STREET = 'Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray'

/** One Q&A group, shaped like the CMS tables: faq_categories (slug, name) + faqs (question, answer, position). */
export type ServiceFaqItem = { id: string; question: string; answer: string }
export type ServiceFaqGroup = { id: string; title: string; items: ServiceFaqItem[] }
