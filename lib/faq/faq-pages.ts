/**
 * Pages whose Hỏi đáp is editable in Admin → Hỏi đáp.
 *
 * Content lives in the existing `faq_categories` / `faqs` tables
 * (database/migrations/0009_cms.sql). A page owns every category whose
 * slug starts with `<pageKey>--`, e.g. `ve-may-bay--dat-ve`. No schema
 * change is needed to add another page: add an entry here.
 */
export const FAQ_PAGES = {
  // General questions on /hoi-dap (footer "Hỗ trợ", brief mục 12). That
  // page also lists the three service pages' questions below.
  chung: { label: 'Hỏi đáp chung', path: '/hoi-dap' },
  've-may-bay': { label: 'Vé máy bay', path: '/ve-may-bay' },
  visa: { label: 'Visa', path: '/visa' },
  insurance: { label: 'Bảo hiểm du lịch', path: '/insurance' },
} as const

export type FaqPageKey = keyof typeof FAQ_PAGES

/** Main site (minhviettravel.com), see database/seeds/0002_organization.sql. */
export const MAIN_SITE_WEBSITE_ID = '00000000-0000-4000-8000-000000000003'
export const FAQ_LOCALE = 'vi'

export function isFaqPageKey(value: string): value is FaqPageKey {
  return Object.prototype.hasOwnProperty.call(FAQ_PAGES, value)
}

export function faqCategorySlug(pageKey: FaqPageKey, groupSlug: string) {
  return `${pageKey}--${groupSlug}`
}

export function faqCategoryPrefix(pageKey: FaqPageKey) {
  return `${pageKey}--`
}

/** Lowercase ASCII slug from a Vietnamese title: "Giá vé & thanh toán" → "gia-ve-thanh-toan". */
export function slugifyVi(input: string) {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}
