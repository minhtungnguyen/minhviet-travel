import type { SeedDeal } from '@/lib/deals/deal-seed'

/**
 * SAMPLE cards for the "Ưu đãi từ đối tác" block (brief item 14).
 *
 * Shown ONLY when the database is unreachable (Preview without Supabase),
 * so the layout can be reviewed. They are never written to the database:
 * real partner offers are created in Admin → Ưu đãi → Thêm ưu đãi →
 * "Ưu đãi từ đối tác", once the partner has confirmed them in writing.
 *
 * Cover images = voucher pictures Minh Việt Travel sent on 01/12/2026 as
 * temporary samples (public/images/uu-dai-doi-tac/). In Admin a real offer
 * gets its own image from Media; nothing here is hardcoded on a live page.
 *
 * HPM and Dr Green: benefits are placeholders in square brackets (the
 * education and dental pictures are stand-ins, not their vouchers).
 * FDI Work: wording copied from the printed FDI Work voucher only
 * (Giảm 50%, 4 services, valid until 31/12/2026); nothing added.
 */
export const SEED_PARTNER_DEALS: SeedDeal[] = [
  {
    slug: 'mau-doi-tac-hoc-vien-hpm',
    title: 'Học viện HPM: ưu đãi đào tạo cho doanh nghiệp đi cùng Minh Việt',
    excerpt: 'Thẻ mẫu cho ưu đãi đối tác dành cho doanh nghiệp và đoàn thể. Quyền lợi thật sẽ được cập nhật khi Học viện HPM xác nhận.',
    coverImagePath: '/images/uu-dai-doi-tac/mau-voucher-giao-duc.jpg',
    coverAlt: 'Ảnh voucher giáo dục mẫu',
    isFeatured: false,
    deal: {
      group: 'khac',
      badge: 'Thẻ mẫu',
      tone: 'blue',
      endsAt: '2027-06-30T16:59:00.000Z',
      highlights: ['[Quyền lợi cụ thể do Học viện HPM xác nhận]'],
      conditions: ['[Điều kiện áp dụng do Học viện HPM xác nhận]'],
      ctaLabel: 'Nhận ưu đãi',
      isSample: true,
      partner: {
        kind: 'doi-tac',
        name: 'Học viện HPM',
        segment: 'doanh-nghiep-doan-the',
        audience: '[Doanh nghiệp, đoàn thể đáp ứng điều kiện của Học viện HPM]',
        howToClaim: ['Nhắn Zalo hoặc gọi Minh Việt Travel, báo tên ưu đãi', 'Minh Việt Travel kết nối doanh nghiệp với Học viện HPM'],
      },
    },
    body: [{ type: 'paragraph', text: 'Đây là thẻ mẫu để duyệt cách trình bày, chưa phải ưu đãi thật. Nội dung sẽ được thay bằng quyền lợi Học viện HPM xác nhận.' }],
  },
  {
    slug: 'mau-doi-tac-dr-green',
    title: 'Dr Green: ưu đãi dành cho khách của Minh Việt Travel',
    excerpt: 'Thẻ mẫu cho ưu đãi đối tác dành cho khách lẻ và gia đình. Quyền lợi thật sẽ được cập nhật khi Dr Green xác nhận.',
    coverImagePath: '/images/uu-dai-doi-tac/mau-voucher-nha-khoa.jpg',
    coverAlt: 'Ảnh voucher chăm sóc răng miệng mẫu',
    isFeatured: false,
    deal: {
      group: 'khac',
      badge: 'Thẻ mẫu',
      tone: 'teal',
      endsAt: '2027-03-31T16:59:00.000Z',
      highlights: ['[Quyền lợi cụ thể do Dr Green xác nhận]'],
      conditions: ['[Điều kiện áp dụng do Dr Green xác nhận]'],
      ctaLabel: 'Nhận ưu đãi',
      isSample: true,
      partner: {
        kind: 'doi-tac',
        name: 'Dr Green',
        segment: 'khach-le-gia-dinh',
        audience: '[Khách đặt dịch vụ của Minh Việt Travel, theo xác nhận của Dr Green]',
        howToClaim: ['Nhắn Zalo hoặc gọi Minh Việt Travel, báo tên ưu đãi', '[Cách nhận quyền lợi tại Dr Green]'],
      },
    },
    body: [{ type: 'paragraph', text: 'Đây là thẻ mẫu để duyệt cách trình bày, chưa phải ưu đãi thật. Nội dung sẽ được thay bằng quyền lợi Dr Green xác nhận.' }],
  },
  {
    slug: 'mau-doi-tac-fdi-work',
    title: 'FDI Work: giảm 50% tất cả dịch vụ tuyển dụng',
    excerpt: 'Voucher FDI Work giảm 50% cho các dịch vụ tuyển dụng: mở tài khoản nhà tuyển dụng, đăng tin, tìm kiếm và sàng lọc ứng viên, săn nhân sự.',
    coverImagePath: '/images/uu-dai-doi-tac/mau-voucher-fdi-work.jpg',
    coverAlt: 'Voucher FDI Work giảm 50%',
    isFeatured: false,
    deal: {
      group: 'khac',
      badge: 'Giảm 50%',
      tone: 'gold',
      endsAt: '2026-12-31T16:59:00.000Z',
      highlights: [
        'Giảm 50% tất cả các dịch vụ của FDI Work',
        'Áp dụng: mở tài khoản nhà tuyển dụng, đăng tin tuyển dụng',
        'Áp dụng: tìm kiếm & sàng lọc ứng viên, săn nhân sự',
      ],
      conditions: ['Hạn sử dụng voucher đến 31/12/2026'],
      ctaLabel: 'Nhận voucher',
      isSample: true,
      partner: {
        kind: 'doi-tac',
        name: 'FDI Work',
        logo: '/images/uu-dai-doi-tac/mau-logo-fdi-work.jpg',
        website: 'https://fdiwork.com',
        segment: 'doanh-nghiep-doan-the',
        audience: 'Doanh nghiệp có nhu cầu tuyển dụng nhân sự',
        howToClaim: ['Nhắn Zalo hoặc gọi Minh Việt Travel để nhận voucher FDI Work', 'Dùng voucher khi đăng ký dịch vụ tại fdiwork.com'],
      },
    },
    body: [
      { type: 'paragraph', text: 'Voucher FDI Work giảm 50% tất cả các dịch vụ của FDI Work, hạn sử dụng đến 31/12/2026.' },
      { type: 'heading', level: 2, text: 'Dịch vụ áp dụng' },
      { type: 'list', ordered: false, items: ['Mở tài khoản nhà tuyển dụng', 'Đăng tin tuyển dụng', 'Tìm kiếm & sàng lọc ứng viên', 'Săn nhân sự'] },
    ],
  },
]
