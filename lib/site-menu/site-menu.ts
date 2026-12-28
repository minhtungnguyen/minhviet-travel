import { z } from 'zod'

/**
 * Header menu shown on every public page (desktop bar + phone drawer).
 *
 * Edited in Admin → Nội dung trang → "Menu đầu trang". The seed below is
 * what the site shows until something is published there, and the
 * fallback if the CMS cannot be read — like the printed map at a mall
 * entrance: staff can repaint it, but there is always one on the wall.
 *
 * Shape: each main item is either a plain link (no columns) or a group
 * that opens a panel of columns. A group's own `href` becomes the
 * "Xem tất cả" link at the bottom of its panel, because the top-level
 * entry itself is a button (opens with mouse, Enter/Space or tap).
 *
 * Structure follows the brief (mục 01, 13, 16): Tour · Sự kiện & MICE ·
 * Dịch vụ du lịch · Điểm đến · Ưu đãi · Tin tức · Về chúng tôi, plus a
 * "Liên hệ" button. Tin tức is its own top-level link (owner, 07/12/2026),
 * no longer inside the "Về chúng tôi" drop-down. Mục 13/16 later only change targets and add pages, not this
 * shape. Mục 13: the "Dịch vụ du lịch" panel uses the same names, order
 * and links as the homepage service grid (lib/cms/content/homepage.seed.ts)
 * and the footer "Dịch vụ" column; site-menu.test.ts checks they match.
 */

const href = z.string().trim().min(1, 'Cần đường dẫn').max(300)
const label = z.string().trim().min(1, 'Cần nhập chữ').max(60)

export const siteMenuLinkSchema = z.object({
  label,
  href,
  desc: z.string().trim().max(90).optional(),
})

export const siteMenuColumnSchema = z.object({
  heading: z.string().trim().max(60),
  links: z.array(siteMenuLinkSchema).min(1).max(10),
})

export const siteMenuItemSchema = z.object({
  label,
  /** Plain item: where it goes. Group: target of the "Xem tất cả" link in its panel. */
  href,
  /** Shown in Offer Red to stand out (Tour, Ưu đãi). */
  highlight: z.boolean(),
  /** Chữ link "Xem tất cả" cuối bảng (để trống = không hiện). */
  viewAllLabel: z.string().trim().max(60).optional(),
  /** Empty = plain link; one or more = drop-down group. */
  columns: z.array(siteMenuColumnSchema).max(4),
})

export const siteMenuSchema = z.object({
  utility: z.object({
    /** Short service keywords centered in the thin top bar (desktop only). */
    taglines: z.array(z.string().trim().min(1).max(40)).max(4),
    /**
     * Brief mục 18: one "Tài khoản doanh nghiệp" link to the account
     * request page. (Name kept from when it showed Đăng nhập / Đăng ký, so
     * a saved menu still loads.) Staff sign in at /login, not linked here.
     */
    showAccountLinks: z.boolean(),
    accountLinkLabel: z.string().trim().min(1).max(40).optional(),
  }),
  main: z.object({
    items: z.array(siteMenuItemSchema).min(1).max(8),
  }),
  cta: z.object({
    label,
    href,
  }),
})

export type SiteMenu = z.infer<typeof siteMenuSchema>
export type SiteMenuItem = z.infer<typeof siteMenuItemSchema>
export type SiteMenuLink = z.infer<typeof siteMenuLinkSchema>

export const siteMenuSeed: SiteMenu = {
  utility: {
    taglines: ['Tour thiết kế trọn gói', 'MICE', 'Tour ghép quốc tế'],
    showAccountLinks: true,
    accountLinkLabel: 'Tài khoản doanh nghiệp',
  },
  main: {
    items: [
      {
        label: 'Tour',
        href: '/tours',
        highlight: true,
        viewAllLabel: 'Xem và so sánh 3 loại tour',
        columns: [
          {
            heading: 'Tour ghép có lịch khởi hành',
            links: [
              { label: 'Tour ghép quốc tế', href: '/tour-ghep-quoc-te', desc: 'Khởi hành cố định, ghép đoàn' },
              { label: 'Tour ghép trong nước', href: '/tour-ghep-trong-nuoc', desc: 'Khởi hành hằng ngày, hằng tuần' },
            ],
          },
          {
            heading: 'Tour đoàn thiết kế riêng',
            links: [
              { label: 'Tour doanh nghiệp', href: '/tour-doanh-nghiep', desc: 'Công tác, khảo sát, khen thưởng' },
              { label: 'Tour học sinh, sinh viên', href: '/tour-hoc-sinh-sinh-vien', desc: 'Trải nghiệm, hướng nghiệp cho đoàn trường' },
              { label: 'Tour gia đình', href: '/tour-gia-dinh', desc: 'Một hoặc nhiều gia đình đi chung' },
              { label: 'Tour thiết kế trọn gói', href: '/tour-thiet-ke', desc: 'Mọi đoàn, mọi dịp: lễ đầu năm, hè, biển' },
            ],
          },
        ],
      },
      {
        label: 'Sự kiện & MICE',
        href: '/mice',
        highlight: false,
        viewAllLabel: 'Xem giải pháp cho doanh nghiệp',
        columns: [
          {
            heading: 'Sự kiện & MICE',
            links: [
              { label: 'MICE & Sự kiện', href: '/mice', desc: 'Hội nghị, hội thảo, gala, khen thưởng' },
              { label: 'Team Building', href: '/team-building', desc: 'Bãi biển, resort, trong nhà' },
            ],
          },
          {
            heading: 'Cho doanh nghiệp',
            links: [
              { label: 'Quy trình triển khai', href: '/mice#quy-trinh-mice' },
              { label: 'Gửi yêu cầu báo giá', href: '/mice#mice-form', desc: 'Chuyên viên liên hệ lại' },
            ],
          },
        ],
      },
      {
        label: 'Dịch vụ du lịch',
        href: '/contact',
        highlight: false,
        viewAllLabel: 'Cần tư vấn dịch vụ khác?',
        columns: [
          {
            heading: 'Đặt dịch vụ',
            links: [
              { label: 'Vé máy bay', href: '/ve-may-bay' },
              { label: 'Du thuyền cao cấp', href: '/cruises' },
              { label: 'Khách sạn & resort', href: '/hotels' },
              { label: 'Vé vui chơi giải trí', href: '/ve-vui-choi' },
              { label: 'Combo du lịch', href: '/combo' },
            ],
          },
          {
            heading: 'Giấy tờ & di chuyển',
            links: [
              { label: 'Visa', href: '/visa' },
              { label: 'Bảo hiểm du lịch', href: '/insurance' },
              { label: 'Thuê xe', href: '/car-rental', desc: 'Xe ghép, bao xe, sân bay, tự lái' },
            ],
          },
        ],
      },
      {
        label: 'Điểm đến',
        href: '/#diem-den',
        highlight: false,
        viewAllLabel: 'Xem tất cả điểm đến',
        columns: [
          {
            heading: 'Chuyên đề',
            links: [
              { label: 'Khám phá Hải Phòng', href: '/kham-pha-hai-phong', desc: 'Dòng chảy di sản, nhịp sống phố cảng' },
              { label: 'Tin tức Hải Phòng', href: '/tin-tuc/hai-phong', desc: 'Sự kiện, ẩm thực, Cát Bà, đền chùa' },
            ],
          },
        ],
      },
      { label: 'Ưu đãi', href: '/uu-dai', highlight: true, columns: [] },
      { label: 'Tin tức', href: '/tin-tuc', highlight: false, columns: [] },
      {
        label: 'Về chúng tôi',
        href: '/about',
        highlight: false,
        columns: [
          {
            heading: 'Minh Việt Travel',
            links: [
              { label: 'Giới thiệu', href: '/about' },
              { label: 'Hồ sơ năng lực', href: '/ho-so-nang-luc' },
              { label: 'Liên hệ', href: '/contact' },
            ],
          },
        ],
      },
    ],
  },
  cta: { label: 'Liên hệ tư vấn', href: '/contact' },
}
