import type { ShowroomFaq, ShowroomKind } from '@/lib/showroom/schema'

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
  seo: {
    title: 'Vé vui chơi Cát Bà, Hạ Long, Sun World, VinWonders | Minh Việt Travel',
    description:
      'Đặt vé cáp treo Cát Hải – Phù Long, Sun World Hạ Long, Fansipan, Bà Nà, VinWonders Vũ Yên, Phú Quốc, Nha Trang qua Minh Việt Travel Hải Phòng. Báo giá theo ngày, vé đoàn, hotline 0934 368 132.',
    ogImage: '/images/combo/cat-ba.jpg',
  },
  hero: {
    pill: 'Vé vui chơi · Minh Việt Travel Hải Phòng',
    titleLead: 'Vé cáp treo, công viên, show diễn',
    titleAccent: 'báo giá nhanh theo ngày đi',
    description:
      'Từ cáp treo vượt biển ra Cát Bà, Sun World Hạ Long đến VinWonders và Fansipan. Chọn điểm bạn muốn đi, Minh Việt kiểm tra lịch mở cửa và gửi giá vé lẻ hoặc vé đoàn cho bạn.',
    image: { src: '/images/combo/cat-ba.jpg', alt: 'Vịnh Lan Hạ, Cát Bà nhìn từ trên cao' },
    sideImage: { src: '/images/combo/ha-long-sunset.jpg', alt: 'Hoàng hôn trên vịnh Hạ Long' },
    chipLabel: 'Vé lẻ & vé đoàn',
  },
  listing: {
    eyebrow: 'Showroom vé',
    title: 'Chọn vé theo điểm đến',
    description: 'Ưu tiên các điểm gần Hải Phòng trước. Bấm vào từng vé để xem thông tin chi tiết và nhận báo giá.',
  },
  benefits: [
    { title: 'Kiểm tra lịch trước khi chốt', text: 'Công viên nước, show đêm, cáp treo đều có ngày nghỉ hoặc dừng vì thời tiết. Minh Việt kiểm tra trước để bạn không đến nơi rồi mới biết.' },
    { title: 'Vé đoàn cho doanh nghiệp, trường học', text: 'Báo giá theo số lượng, ghép xe đưa đón và bữa ăn trong một đầu mối.' },
    { title: 'Ghép thêm khách sạn, xe, vé máy bay', text: 'Muốn đi trọn gói? Minh Việt ghép vé vào combo có khách sạn và phương tiện.' },
    { title: 'Văn phòng tại Hải Phòng', text: 'Thanh toán, nhận tư vấn trực tiếp tại 464 Lạch Tray.' },
  ],
  steps: [
    { title: 'Chọn vé', text: 'Xem thông tin từng điểm vui chơi trên trang này.' },
    { title: 'Gửi yêu cầu', text: 'Điền form, nhắn Zalo hoặc gọi hotline với ngày đi và số khách.' },
    { title: 'Nhận báo giá', text: 'Minh Việt kiểm tra lịch mở cửa và gửi giá vé người lớn, trẻ em.' },
    { title: 'Thanh toán, nhận vé', text: 'Chuyển khoản hoặc trả tại văn phòng, nhận vé hoặc mã vào cổng.' },
  ],
  faqGroups: [
    {
      id: 'dat-ve',
      title: 'Đặt vé với Minh Việt',
      items: [
        {
          id: 'dat-ve-o-dau',
          question: 'Đặt vé vui chơi ở Hải Phòng ở đâu?',
          answer: `Bạn có thể đặt qua Minh Việt Travel: gọi ${SHOWROOM_HOTLINE_DISPLAY}, nhắn Zalo, điền form trên trang này hoặc đến văn phòng tại ${SHOWROOM_OFFICE_ADDRESS}. Minh Việt báo giá cả vé lẻ và vé đoàn.`,
        },
        {
          id: 've-doan',
          question: 'Đặt vé đoàn cho công ty, trường học có được giá tốt hơn không?',
          answer: 'Các khu vui chơi thường có chính sách riêng cho đoàn. Bạn cho biết số người lớn, trẻ em và ngày đi, Minh Việt sẽ hỏi chính sách đoàn và báo giá kèm xe đưa đón nếu cần.',
        },
        ...commonBookingFaqs('vé'),
      ],
    },
    {
      id: 'su-dung-ve',
      title: 'Dùng vé và lưu ý',
      items: [
        {
          id: 've-tre-em',
          question: 'Trẻ em mua vé thế nào?',
          answer: 'Sun World và VinWonders thường tính vé trẻ em theo chiều cao, mỗi khu một mốc khác nhau. Bạn cho Minh Việt biết chiều cao của bé để báo đúng loại vé.',
        },
        {
          id: 'doi-ngay',
          question: 'Có đổi ngày hoặc hủy vé được không?',
          answer: 'Tùy loại vé và quy định của từng khu. Minh Việt ghi rõ điều kiện đổi, hủy trong báo giá để bạn biết trước khi thanh toán.',
        },
        {
          id: 'thoi-tiet',
          question: 'Nếu cáp treo hoặc show tạm dừng vì thời tiết thì sao?',
          answer: 'Cáp treo và show trên biển có thể dừng khi gió lớn hoặc biển động. Khi đó Minh Việt hỗ trợ đổi ngày hoặc làm thủ tục hoàn theo chính sách của nhà cung cấp.',
        },
        {
          id: 'cat-ba-di-the-nao',
          question: 'Từ Hải Phòng ra Cát Bà đi thế nào nhanh nhất?',
          answer: 'Đi xe ra ga cáp treo Cát Hải rồi đi cáp treo Cát Hải – Phù Long sang đảo, mỗi lượt cabin khoảng 10 đến 15 phút theo Sun World. Minh Việt có thể đặt cả xe và vé cáp treo cho bạn.',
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
    titleLead: 'Combo khách sạn, xe và vé vui chơi',
    titleAccent: 'gọn trong một báo giá',
    description:
      'Minh Việt ghép sẵn những phần mất công nhất của chuyến đi: chỗ ở, đi lại và vé tham quan. Bạn chọn combo gần ý mình nhất, chúng tôi chỉnh theo ngày, số người và ngân sách.',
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
