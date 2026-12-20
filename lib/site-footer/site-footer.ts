import { z } from 'zod'

/**
 * Footer shown on every public page, edited in Admin → Nội dung trang →
 * "Chân trang (mọi trang)". Company name, address, hotline, email, social
 * links and QR codes are NOT here: they come from Admin → Cài đặt → Công
 * ty, so the footer can never disagree with the contact page.
 *
 * A link to Điều khoản / Bảo mật / Hướng dẫn thanh toán (brief mục 12),
 * Đội ngũ or Tuyển dụng (mục 17) is hidden automatically while that page
 * or block is not switched on, so the footer never sends a visitor to a 404.
 */

const label = z.string().trim().min(1, 'Cần nhập chữ').max(60)
const href = z.string().trim().min(1, 'Cần đường dẫn').max(300)

export const siteFooterSchema = z.object({
  newsletter: z.object({ title: label, description: z.string().trim().min(1).max(200) }),
  brand: z.object({
    /** Shown after the legal name from Cài đặt. */
    tagline: z.string().trim().min(1).max(200),
    /** Labels before the head office and tax code from Cài đặt → Công ty (hidden while those are empty). */
    headOfficeLabel: label.default('Trụ sở chính'),
    taxCodeLabel: label.default('Mã số thuế'),
    /** Shown before the office address in Liên hệ while a head office is set, so the two addresses are not confused. */
    officeLabel: label.default('Văn phòng giao dịch'),
  }),
  columns: z
    .array(
      z.object({
        heading: label,
        links: z.array(z.object({ label, href })).min(1).max(12),
        // Bật để cột này nằm ngay dưới cột trước nó (cùng một cột dọc), giữ hàng ngang ít cột.
        stackUnderPrevious: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(4),
  contact: z.object({ heading: label, channelsHeading: label }),
  bottom: z.object({ copyright: z.string().trim().min(1).max(120), note: z.string().trim().max(160).optional() }),
  /**
   * Logo "Đã thông báo Bộ Công Thương". Để trống cho tới khi Bộ duyệt hồ sơ:
   * gắn logo khi chưa được xác nhận là sai quy định. Khi được duyệt, dán link
   * ảnh và link xác nhận (online.gov.vn) do Bộ cấp; thiếu một trong hai = ẩn.
   */
  bctBadge: z
    .object({
      image: z.string().trim().max(500).default(''),
      href: z.string().trim().max(500).default(''),
      alt: z.string().trim().max(120).default('Đã thông báo Bộ Công Thương'),
    })
    .default({ image: '', href: '', alt: 'Đã thông báo Bộ Công Thương' }),
})

export type SiteFooter = z.infer<typeof siteFooterSchema>

/** What the root layout hands the footer: content + paths of switched-off pages. */
export type SiteFooterData = SiteFooter & { hiddenPaths: string[] }

export const siteFooterSeed: SiteFooter = {
  newsletter: {
    title: 'Đăng ký nhận bản tin',
    description: 'Nhận ưu đãi & thông tin du lịch mới nhất từ Minh Việt Travel.',
  },
  brand: {
    tagline: 'Đối tác tin cậy của doanh nghiệp và tổ chức.',
    headOfficeLabel: 'Trụ sở chính',
    taxCodeLabel: 'Mã số thuế',
    officeLabel: 'Văn phòng giao dịch',
  },
  columns: [
    {
      // Mục 17: Đội ngũ and Tuyển dụng hide themselves while switched off.
      heading: 'Về chúng tôi',
      links: [
        { label: 'Giới thiệu', href: '/about' },
        { label: 'Hồ sơ năng lực', href: '/ho-so-nang-luc' },
        { label: 'Tầm nhìn - Sứ mệnh', href: '/about#vision' },
        { label: 'Đội ngũ', href: '/about#doi-ngu' },
        { label: 'Tin tức', href: '/tin-tuc' },
        { label: 'Tuyển dụng', href: '/tuyen-dung' },
      ],
    },
    {
      heading: 'Hỗ trợ',
      stackUnderPrevious: true,
      links: [
        { label: 'Câu hỏi thường gặp', href: '/hoi-dap' },
        { label: 'Điều khoản & điều kiện', href: '/dieu-khoan' },
        { label: 'Liên hệ', href: '/contact' },
      ],
    },
    {
      heading: 'Dịch vụ',
      // Mục 13: same names and order as the homepage service grid.
      links: [
        { label: 'Tour đoàn', href: '/tour-thiet-ke' },
        { label: 'Sự kiện & MICE', href: '/mice' },
        { label: 'Vé máy bay', href: '/ve-may-bay' },
        { label: 'Du thuyền cao cấp', href: '/cruises' },
        { label: 'Tour du lịch trong và ngoài nước', href: '/tours' },
        { label: 'Khách sạn & resort', href: '/hotels' },
        { label: 'Vé vui chơi giải trí', href: '/ve-vui-choi' },
        { label: 'Combo nghỉ dưỡng', href: '/combo' },
        { label: 'Visa', href: '/visa' },
        { label: 'Bảo hiểm du lịch', href: '/insurance' },
        { label: 'Thuê xe', href: '/car-rental' },
      ],
    },
    {
      // Bộ 7 chính sách TMĐT (11/12/2026). Mỗi link tự ẩn khi trang tắt trong Admin.
      heading: 'Chính sách',
      links: [
        { label: 'Bảo vệ dữ liệu cá nhân', href: '/chinh-sach-bao-mat' },
        { label: 'Giải quyết khiếu nại', href: '/giai-quyet-khieu-nai' },
        { label: 'Chính sách giá', href: '/chinh-sach-gia' },
        { label: 'Chính sách thanh toán', href: '/huong-dan-thanh-toan' },
        { label: 'Điều kiện cung cấp dịch vụ', href: '/dieu-kien-dich-vu' },
        { label: 'Đổi, hủy và hoàn tiền', href: '/doi-huy-hoan-tien' },
        { label: 'Hỗ trợ khách hàng', href: '/ho-tro-khach-hang' },
      ],
    },
  ],
  contact: { heading: 'Liên hệ', channelsHeading: 'Kết nối với Minh Việt' },
  bctBadge: { image: '', href: '', alt: 'Đã thông báo Bộ Công Thương' },
  bottom: {
    copyright: 'Minh Việt Travel. All rights reserved.',
    note: 'Được vận hành và phát triển bởi Minh Việt Travel.',
  },
}

/**
 * Drops links to pages that are switched off, then columns left empty. A
 * hidden entry is a path ("/dieu-khoan" hides "/dieu-khoan#muc-1" too) or a
 * path + anchor ("/about#doi-ngu" hides only that block's link, not /about).
 */
export function visibleFooterColumns(columns: SiteFooter['columns'], hiddenPaths: ReadonlySet<string>) {
  const isHidden = (href: string) => {
    const path = href.split(/[?#]/)[0]
    const hash = href.includes('#') ? href.slice(href.indexOf('#')) : ''
    return hiddenPaths.has(path) || (hash !== '' && hiddenPaths.has(path + hash))
  }
  return columns
    .map((col) => ({ ...col, links: col.links.filter((l) => !isHidden(l.href)) }))
    .filter((col) => col.links.length > 0)
}

/**
 * Groups visible columns into the vertical stacks drawn side by side: a
 * column marked stackUnderPrevious goes under the one before it.
 */
export function stackFooterColumns<T extends { stackUnderPrevious?: boolean }>(columns: T[]): T[][] {
  const stacks: T[][] = []
  for (const col of columns) {
    const last = stacks[stacks.length - 1]
    if (col.stackUnderPrevious && last) last.push(col)
    else stacks.push([col])
  }
  return stacks
}
