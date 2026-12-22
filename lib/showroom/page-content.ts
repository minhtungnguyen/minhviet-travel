import type { ShowroomFaq, ShowroomKind } from '@/lib/showroom/schema'
import { TICKET_BOOKING_SITE_NAME, ticketBookingHref } from '@/lib/showroom/booking'

export const SHOWROOM_HOTLINE_DISPLAY = '0934 368 132'
export const SHOWROOM_HOTLINE_TEL = 'tel:0934368132'
export const SHOWROOM_ZALO_HREF = 'https://zalo.me/0934368132'
export const SHOWROOM_OFFICE_ADDRESS = 'Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Gia Viên, Hải Phòng'

export type ShowroomFaqGroup = { id: string; title: string; items: (ShowroomFaq & { id: string })[] }

export type ShowroomPageContent = {
  kind: ShowroomKind
  basePath: string
  /** Label used in breadcrumbs and the lead form's service field. */
  label: string
  /** Value sent as `serviceInterest` with the lead. */
  serviceValue: string
  seo: { title: string; description: string; ogImage: string }
  hero: {
    pill: string
    titleLead: string
    titleAccent: string
    description: string
    image: { src: string; alt: string }
    sideImage: { src: string; alt: string }
    chipLabel: string
  }
  listing: { eyebrow: string; title: string; description: string }
  benefits: { title: string; text: string }[]
  steps: { title: string; text: string }[]
  faqGroups: ShowroomFaqGroup[]
  /**
   * Set when booking happens on an external site (Vé vui chơi → vevuichoi.vn).
   * Then the main CTA is "Đặt vé" (outbound link) and the lead form is only
   * for group / corporate requests. Unset → quote-based page (Combo).
   */
  booking?: { siteName: string; label: string; href: (placement: string, path?: string) => string }
}

/* ------------------------------------------------------------------ */
/* Shared answers (both tabs)                                          */
/* ------------------------------------------------------------------ */

const commonBookingFaqs = (noun: string): ShowroomFaqGroup['items'] => [
  {
    id: 'bao-gia-bao-lau',
    question: `Gửi yêu cầu xong thì bao lâu nhận được báo giá ${noun}?`,
    answer: `Trong giờ làm việc, chuyên viên Minh Việt thường gọi lại hoặc nhắn Zalo trong ngày. Nếu cần gấp, bạn gọi thẳng hotline ${SHOWROOM_HOTLINE_DISPLAY} để được báo giá ngay khi trao đổi.`,
  },
  {
    id: 'vi-sao-khong-co-gia',
    question: 'Vì sao trên website không ghi sẵn giá?',
    answer:
      'Giá thay đổi theo ngày đi, ngày thường hay cuối tuần, mùa cao điểm, số khách và chương trình khuyến mãi của từng nhà cung cấp. Ghi một con số cố định dễ làm bạn hiểu sai, nên Minh Việt báo giá đúng theo ngày và số người của bạn.',
  },
  {
    id: 'thanh-toan',
    question: 'Thanh toán bằng cách nào?',
    answer: `Bạn có thể chuyển khoản vào tài khoản công ty hoặc thanh toán trực tiếp tại văn phòng Minh Việt, ${SHOWROOM_OFFICE_ADDRESS}. Chuyên viên sẽ gửi thông tin thanh toán cùng báo giá.`,
  },
  {
    id: 'hoa-don',
    question: 'Doanh nghiệp có lấy được hóa đơn không?',
    answer: 'Có. Khi gửi yêu cầu, bạn ghi rõ thông tin xuất hóa đơn để Minh Việt tính vào báo giá và gửi hóa đơn sau khi hoàn tất dịch vụ.',
  },
  {
    id: 'kenh-lien-he',
    question: 'Tôi có thể liên hệ Minh Việt qua những kênh nào?',
    answer: `Gọi hotline ${SHOWROOM_HOTLINE_DISPLAY}, nhắn Zalo cùng số, điền form trên trang này, hoặc ghé văn phòng tại ${SHOWROOM_OFFICE_ADDRESS}.`,
  },
]

/* ------------------------------------------------------------------ */
/* Vé vui chơi                                                         */
/* ------------------------------------------------------------------ */

export const ticketPageContent: ShowroomPageContent = {
  kind: 've-vui-choi',
  basePath: '/ve-vui-choi',
  label: 'Vé vui chơi',
  serviceValue: 've-vui-choi',
  booking: { siteName: TICKET_BOOKING_SITE_NAME, label: 'Đặt vé', href: ticketBookingHref },
  seo: {
    title: 'Vé Sun World, VinWonders, cáp treo Cát Bà, Fansipan, Bà Nà | Minh Việt Travel',
    description:
      'Khám phá Sun World Hạ Long, cáp treo Cát Hải – Phù Long, Fansipan, Bà Nà Hills, VinWonders Vũ Yên, Phú Quốc, Nha Trang. Đặt vé trực tuyến trên vevuichoi.vn của Minh Việt Travel, vé đoàn gọi 0934 368 132.',
    ogImage: '/images/combo/cat-ba.jpg',
  },
  hero: {
    pill: 'Vé vui chơi · Đặt vé trên vevuichoi.vn',
    titleLead: 'Cáp treo vượt biển, công viên, show đêm',
    titleAccent: 'cả miền vui trong một lần đặt',
    description:
      'Sun World và VinWonders từ Cát Bà, Hạ Long đến Sa Pa, Bà Nà, Phú Quốc, Nha Trang. Xem từng khu, chọn trải nghiệm bạn thích rồi đặt vé trên vevuichoi.vn, website bán vé của Minh Việt.',
    image: { src: '/images/combo/cat-ba.jpg', alt: 'Vịnh Lan Hạ, Cát Bà nhìn từ trên cao' },
    sideImage: { src: '/images/combo/ha-long-sunset.jpg', alt: 'Hoàng hôn trên vịnh Hạ Long' },
    chipLabel: 'Sun World · VinWonders',
  },
  listing: {
    eyebrow: 'Các khu vui chơi',
    title: 'Chọn khu vui chơi theo điểm đến',
    description: 'Bắt đầu từ những nơi gần Hải Phòng. Bấm vào từng khu để xem trải nghiệm nổi bật và đặt vé.',
  },
  benefits: [
    { title: 'Đặt vé trực tuyến', text: 'Chọn ngày, loại vé và thanh toán trên vevuichoi.vn, website bán vé của Minh Việt.' },
    { title: 'Vé đoàn, doanh nghiệp', text: 'Trường học, công đoàn, công ty đặt số lượng lớn: gửi yêu cầu để nhận báo giá riêng và xe đưa đón.' },
    { title: 'Ghép thành combo', text: 'Muốn có cả khách sạn, xe, vé máy bay? Xem tab Combo hoặc nhờ Minh Việt thiết kế riêng.' },
    { title: 'Người thật hỗ trợ', text: 'Cần hỏi trước khi đặt, gọi 0934 368 132 hoặc ghé văn phòng 464 Lạch Tray, Hải Phòng.' },
  ],
  steps: [
    { title: 'Chọn khu vui chơi', text: 'Xem trải nghiệm, giờ hoạt động và lưu ý của từng khu trên trang này.' },
    { title: 'Bấm Đặt vé', text: 'Bạn được chuyển sang vevuichoi.vn, đúng khu vui chơi đã chọn.' },
    { title: 'Chọn ngày, loại vé', text: 'Chọn ngày đi, vé người lớn, trẻ em và thanh toán trên vevuichoi.vn.' },
    { title: 'Lên đường', text: 'Cần đổi ngày hay hỏi thêm, gọi hotline Minh Việt để được hỗ trợ.' },
  ],
  faqGroups: [
    {
      id: 'dat-ve',
      title: 'Đặt vé với Minh Việt',
      items: [
        {
          id: 'dat-ve-o-dau',
          question: 'Đặt vé Sun World, VinWonders ở đâu?',
          answer: `Bạn đặt trực tuyến trên vevuichoi.vn, website bán vé vui chơi của Minh Việt Travel. Trên trang này, mỗi khu vui chơi đều có nút "Đặt vé" dẫn thẳng sang đó. Cần hỗ trợ, gọi ${SHOWROOM_HOTLINE_DISPLAY} hoặc nhắn Zalo.`,
        },
        {
          id: 'vevuichoi-la-gi',
          question: 'vevuichoi.vn có phải website của Minh Việt không?',
          answer: 'Có. vevuichoi.vn là website bán vé vui chơi do Minh Việt Travel vận hành. minhviettravel.com giới thiệu các khu vui chơi, còn việc chọn ngày, loại vé và thanh toán diễn ra trên vevuichoi.vn.',
        },
        {
          id: 've-doan',
          question: 'Đặt vé đoàn cho công ty, trường học thì làm thế nào?',
          answer: 'Với đoàn đông, bạn gửi yêu cầu ở mục "Vé đoàn" cuối trang hoặc gọi hotline. Minh Việt báo giá theo số lượng, ngày đi và có thể ghép xe đưa đón, bữa ăn.',
        },
        {
          id: 'gia-ve',
          question: 'Vì sao trang này không ghi giá vé?',
          answer: 'Giá vé thay đổi theo ngày thường, cuối tuần, mùa cao điểm và chương trình của từng khu. Giá đúng theo ngày bạn chọn luôn hiển thị trên vevuichoi.vn khi đặt.',
        },
        {
          id: 'kenh-lien-he',
          question: 'Tôi có thể liên hệ Minh Việt qua những kênh nào?',
          answer: `Gọi hotline ${SHOWROOM_HOTLINE_DISPLAY}, nhắn Zalo cùng số, điền form vé đoàn trên trang này, hoặc ghé văn phòng tại ${SHOWROOM_OFFICE_ADDRESS}.`,
        },
      ],
    },
    {
      id: 'su-dung-ve',
      title: 'Dùng vé và lưu ý',
      items: [
        {
          id: 've-tre-em',
          question: 'Trẻ em mua vé thế nào?',
          answer: 'Sun World và VinWonders thường tính vé trẻ em theo chiều cao, mỗi khu một mốc khác nhau. Khi đặt trên vevuichoi.vn, bạn chọn loại vé theo chiều cao của bé.',
        },
        {
          id: 'doi-ngay',
          question: 'Có đổi ngày hoặc hủy vé được không?',
          answer: 'Tùy loại vé và quy định của từng khu. Điều kiện đổi, hủy được ghi ở từng loại vé khi đặt. Cần hỗ trợ, gọi hotline Minh Việt.',
        },
        {
          id: 'thoi-tiet',
          question: 'Nếu cáp treo hoặc show tạm dừng vì thời tiết thì sao?',
          answer: 'Cáp treo và show trên biển có thể dừng khi gió lớn hoặc biển động. Khi đó Minh Việt hỗ trợ đổi ngày hoặc làm thủ tục theo chính sách của khu vui chơi.',
        },
        {
          id: 'cat-ba-di-the-nao',
          question: 'Từ Hải Phòng ra Cát Bà đi thế nào nhanh nhất?',
          answer: 'Đi xe ra ga cáp treo Cát Hải rồi đi cáp treo Cát Hải – Phù Long sang đảo, mỗi lượt cabin khoảng 10 đến 15 phút theo Sun World.',
        },
        {
          id: 'gan-hai-phong',
          question: 'Gần Hải Phòng có những điểm vui chơi nào đi trong ngày?',
          answer: 'Gần nhất là VinWonders Vũ Yên ngay trong thành phố. Đi xa hơn một chút có cáp treo Cát Hải – Phù Long và Sun World Cát Bà, hoặc Sun World Hạ Long ở Bãi Cháy.',
        },
      ],
    },
  ],
}

/* ------------------------------------------------------------------ */
/* Combo                                                               */
/* ------------------------------------------------------------------ */

export const comboPageContent: ShowroomPageContent = {
  kind: 'combo',
  basePath: '/combo',
  label: 'Combo du lịch',
  serviceValue: 'combo',
  seo: {
    title: 'Combo du lịch Cát Bà, Hạ Long, Sa Pa, Phú Quốc từ Hải Phòng | Minh Việt Travel',
    description:
      'Combo du lịch trọn gói khách sạn, xe, vé máy bay và vé vui chơi: Cát Bà, Hạ Long, Sa Pa, Đà Nẵng, Phú Quốc, Nha Trang. Minh Việt Travel Hải Phòng báo giá theo ngày đi, hotline 0934 368 132.',
    ogImage: '/images/combo/cat-ba-kayak.jpg',
  },
  hero: {
    pill: 'Combo du lịch · Khởi hành từ Hải Phòng',
    titleLead: 'Combo vé máy bay, khách sạn, xe và vé vui chơi',
    titleAccent: 'gọn trong một báo giá',
    description:
      'Minh Việt ghép sẵn những phần mất công nhất của chuyến đi: vé máy bay, chỗ ở, xe đưa đón và vé tham quan. Bạn chọn combo gần ý mình nhất, chúng tôi chỉnh theo ngày, số người và ngân sách.',
    image: { src: '/images/combo/cat-ba-kayak.jpg', alt: 'Chèo kayak trên vịnh Lan Hạ, Cát Bà' },
    sideImage: { src: '/images/combo/resort-breakfast.jpg', alt: 'Bữa sáng tại resort trong chuyến nghỉ dưỡng' },
    chipLabel: 'Chỉnh theo ý bạn',
  },
  listing: {
    eyebrow: 'Showroom combo',
    title: 'Combo theo điểm đến',
    description: 'Bắt đầu từ những nơi gần Hải Phòng. Mỗi combo là một gợi ý, bạn có thể đổi khách sạn, thêm đêm hoặc bỏ bớt dịch vụ.',
  },
  benefits: [
    { title: 'Một đầu mối cho cả chuyến', text: 'Khách sạn, xe, vé máy bay và vé tham quan trong một báo giá, một lần thanh toán.' },
    { title: 'Chỉnh được từng phần', text: 'Đổi hạng khách sạn, thêm đêm, thêm vé. Combo chỉ là điểm xuất phát.' },
    { title: 'Kiểm tra lịch trước', text: 'Show đêm, công viên nước, tàu thăm vịnh có lịch riêng. Minh Việt xếp ngày cho khớp.' },
    { title: 'Vé máy bay cùng một nhà', text: 'Combo bay đặt vé qua Phòng vé Minh Việt, đổi giờ bay cũng chỉ cần một cuộc gọi.' },
  ],
  steps: [
    { title: 'Chọn combo', text: 'Xem gợi ý theo điểm đến và những gì combo bao gồm.' },
    { title: 'Gửi yêu cầu', text: 'Cho biết ngày đi, số người lớn, trẻ em và ngân sách dự kiến.' },
    { title: 'Nhận 2 đến 3 phương án', text: 'Minh Việt gửi các lựa chọn khách sạn, lịch trình và giá.' },
    { title: 'Chốt và lên đường', text: 'Thanh toán, nhận xác nhận dịch vụ và liên hệ hỗ trợ trong chuyến.' },
  ],
  faqGroups: [
    {
      id: 've-combo',
      title: 'Về combo du lịch',
      items: [
        {
          id: 'combo-la-gi',
          question: 'Combo du lịch khác tour trọn gói thế nào?',
          answer: 'Combo gồm các dịch vụ chính như khách sạn, xe hoặc vé máy bay và vé tham quan, còn thời gian trong ngày bạn tự do. Tour trọn gói có hướng dẫn viên đi cùng và lịch trình cố định. Nếu muốn có hướng dẫn viên, xem thêm mục Tour thiết kế riêng.',
        },
        {
          id: 'chinh-combo',
          question: 'Tôi có thể đổi khách sạn hoặc thêm đêm trong combo không?',
          answer: 'Được. Mỗi combo trên trang là một gợi ý. Bạn cho Minh Việt biết muốn đổi gì, chúng tôi báo lại giá theo phương án mới.',
        },
        {
          id: 'combo-gan-hai-phong',
          question: 'Combo nào gần Hải Phòng, đi cuối tuần là vừa?',
          answer: 'Cát Bà 2 ngày 1 đêm và Hạ Long 2 ngày 1 đêm là hai lựa chọn gần nhất. Gia đình ở Hà Nội có thể chọn combo cuối tuần Hải Phòng với VinWonders Vũ Yên.',
        },
        {
          id: 'combo-doan',
          question: 'Công ty muốn đặt combo cho cả đoàn thì sao?',
          answer: 'Minh Việt nhận đoàn doanh nghiệp, có thể thêm hội trường, gala, team building. Với chương trình lớn, xem thêm trang MICE hoặc gửi yêu cầu để được tư vấn riêng.',
        },
        ...commonBookingFaqs('combo'),
      ],
    },
    {
      id: 'luu-y',
      title: 'Lưu ý khi đặt combo',
      items: [
        {
          id: 'dat-som',
          question: 'Nên đặt combo trước bao lâu?',
          answer: 'Ngày thường có thể đặt trước vài ngày. Cuối tuần, lễ, Tết và mùa hè nên đặt sớm vì khách sạn đẹp và vé máy bay giá tốt hết nhanh.',
        },
        {
          id: 'tre-em',
          question: 'Trẻ em đi combo tính giá thế nào?',
          answer: 'Mỗi khách sạn, hãng bay và khu vui chơi có quy định riêng theo tuổi hoặc chiều cao. Bạn cho biết tuổi và chiều cao của bé, Minh Việt tính đúng trong báo giá.',
        },
        {
          id: 'huy-doi',
          question: 'Hủy hoặc đổi ngày combo có mất phí không?',
          answer: 'Tùy điều kiện của từng khách sạn, hãng bay và loại vé. Minh Việt ghi rõ điều kiện hủy, đổi trong báo giá trước khi bạn thanh toán.',
        },
        {
          id: 'thoi-tiet-bien',
          question: 'Đi biển đảo gặp thời tiết xấu thì sao?',
          answer: 'Tàu, cáp treo và show trên biển có thể tạm dừng khi có bão hoặc gió lớn. Minh Việt theo dõi thời tiết trước ngày đi và hỗ trợ đổi lịch theo chính sách của từng nhà cung cấp.',
        },
      ],
    },
  ],
}

export const showroomPageContent: Record<ShowroomKind, ShowroomPageContent> = {
  combo: comboPageContent,
  've-vui-choi': ticketPageContent,
}
