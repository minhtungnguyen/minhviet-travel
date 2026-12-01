import type { SeedDeal } from '@/lib/deals/deal-seed'

/**
 * SAMPLE cards for the "Ưu đãi từ đối tác" block (brief item 14).
 *
 * Shown ONLY when the database is unreachable (Preview without Supabase),
 * so the layout can be reviewed. They are never written to the database:
 * real partner offers are created in Admin → Ưu đãi → Thêm ưu đãi →
 * "Ưu đãi từ đối tác", once the partner has confirmed them in writing.
 *
 * The partner names come from the brief's list of partners to consider.
 * Every benefit, condition and deadline below is a placeholder in square
 * brackets: nothing here is a real offer and no discount is invented.
 */
export const SEED_PARTNER_DEALS: SeedDeal[] = [
  {
    slug: 'mau-doi-tac-hoc-vien-hpm',
    title: 'Học viện HPM: ưu đãi đào tạo cho doanh nghiệp đi cùng Minh Việt',
    excerpt: 'Thẻ mẫu cho ưu đãi đối tác dành cho doanh nghiệp và đoàn thể. Quyền lợi thật sẽ được cập nhật khi Học viện HPM xác nhận.',
    coverImagePath: '/images/combo/trip-planning.jpg',
    coverAlt: 'Lên kế hoạch cho chuyến đi',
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
        name: 'Học viện HPM',
        segment: 'doanh-nghiep-doan-the',
        audience: '[Doanh nghiệp, đoàn thể đáp ứng điều kiện của Học viện HPM]',
        howToClaim: ['Nhắn Zalo hoặc gọi Minh Việt Travel, báo tên ưu đãi', 'Minh Việt Travel kết nối doanh nghiệp với Học viện HPM'],
      },
    },
    body: [{ type: 'paragraph', text: 'Đây là thẻ mẫu để duyệt cách trình bày, chưa phải ưu đãi thật. Nội dung sẽ được thay bằng quyền lợi Học viện HPM xác nhận.' }],
  },
  {
    slug: 'mau-doi-tac-yen-sao-blue-nest',
    title: 'Yến Sào Blue Nest: quà tặng cho khách của Minh Việt Travel',
    excerpt: 'Thẻ mẫu cho ưu đãi đối tác dành cho khách lẻ và gia đình. Quyền lợi thật sẽ được cập nhật khi Blue Nest xác nhận.',
    coverImagePath: '/images/combo/resort-breakfast.jpg',
    coverAlt: 'Bữa sáng nghỉ dưỡng',
    isFeatured: false,
    deal: {
      group: 'khac',
      badge: 'Thẻ mẫu',
      tone: 'teal',
      endsAt: '2027-03-31T16:59:00.000Z',
      highlights: ['[Quyền lợi cụ thể do Yến Sào Blue Nest xác nhận]'],
      conditions: ['[Điều kiện áp dụng do Yến Sào Blue Nest xác nhận]'],
      ctaLabel: 'Nhận ưu đãi',
      isSample: true,
      partner: {
        name: 'Yến Sào Blue Nest',
        segment: 'khach-le-gia-dinh',
        audience: '[Khách đặt dịch vụ của Minh Việt Travel, theo xác nhận của Blue Nest]',
        howToClaim: ['Nhắn Zalo hoặc gọi Minh Việt Travel, báo tên ưu đãi', '[Cách nhận quyền lợi tại Blue Nest]'],
      },
    },
    body: [{ type: 'paragraph', text: 'Đây là thẻ mẫu để duyệt cách trình bày, chưa phải ưu đãi thật. Nội dung sẽ được thay bằng quyền lợi Yến Sào Blue Nest xác nhận.' }],
  },
  {
    slug: 'mau-doi-tac-fdi-work',
    title: 'FDI Work: ưu đãi cho doanh nghiệp FDI và chuyên gia nước ngoài',
    excerpt: 'Thẻ mẫu cho ưu đãi đối tác áp dụng cho mọi khách hàng. Quyền lợi thật sẽ được cập nhật khi FDI Work xác nhận.',
    coverImagePath: '/images/combo/khach-cong-tac.jpg',
    coverAlt: 'Khách công tác',
    isFeatured: false,
    deal: {
      group: 'khac',
      badge: 'Thẻ mẫu',
      tone: 'gold',
      endsAt: '2027-03-31T16:59:00.000Z',
      highlights: ['[Quyền lợi cụ thể do FDI Work xác nhận]'],
      conditions: ['[Điều kiện áp dụng do FDI Work xác nhận]'],
      ctaLabel: 'Nhận ưu đãi',
      isSample: true,
      partner: {
        name: 'FDI Work',
        segment: 'moi-khach-hang',
        audience: '[Đối tượng áp dụng do FDI Work xác nhận]',
        howToClaim: ['Nhắn Zalo hoặc gọi Minh Việt Travel, báo tên ưu đãi'],
      },
    },
    body: [{ type: 'paragraph', text: 'Đây là thẻ mẫu để duyệt cách trình bày, chưa phải ưu đãi thật. Nội dung sẽ được thay bằng quyền lợi FDI Work xác nhận.' }],
  },
]
