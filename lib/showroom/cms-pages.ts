import { showroomCmsSchema, showroomCmsSeed } from '@/lib/showroom/cms-content'

/**
 * Entries for Admin → Nội dung trang. Spread into `CMS_PAGES` in
 * lib/cms/page-registry.ts (`...SHOWROOM_CMS_PAGES`) where that editor exists.
 * Same shape as its `CmsPageDefinition`; publish expires `cms-page:<key>`,
 * the tag the showroom pages read with.
 */
const sectionLabels = {
  seo: 'SEO (tiêu đề, mô tả khi chia sẻ)',
  hero: 'Ảnh bìa đầu trang',
  listing: 'Tiêu đề danh sách',
  benefits: 'Vì sao đặt qua Minh Việt',
  steps: 'Quy trình',
  faqGroups: 'Hỏi đáp',
  destinations: 'Điểm đến (thêm, sửa, xóa)',
}

export const SHOWROOM_CMS_PAGES = {
  combo: {
    key: 'combo',
    label: 'Combo du lịch',
    path: '/combo',
    pageType: 'SERVICE_HUB' as const,
    schema: showroomCmsSchema,
    seed: showroomCmsSeed('combo'),
    sectionLabels: { ...sectionLabels, products: 'Các combo (tên, ảnh, điểm đến, nội dung)' },
  },
  've-vui-choi': {
    key: 've-vui-choi',
    label: 'Vé vui chơi',
    path: '/ve-vui-choi',
    pageType: 'SERVICE_HUB' as const,
    schema: showroomCmsSchema,
    seed: showroomCmsSeed('ve-vui-choi'),
    sectionLabels: { ...sectionLabels, products: 'Khu vui chơi (tên, ảnh, logo, màu, link đặt vé)' },
  },
}
