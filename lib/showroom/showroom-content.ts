import type { ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'

/**
 * Editorial blocks around the showroom grid: general guidance that does
 * not depend on one ship's specs (those live in the seed / database).
 * Wording stays general on purpose ("thường", "tùy hãng") where policies
 * differ by supplier, so nothing here promises a figure we cannot back.
 */

export interface ShowroomGuideCard {
  title: string
  subtitle: string
  points: string[]
  /** Area slug the card links to (#anchor on the listing). */
  areaSlug?: string
}

export interface ShowroomAudience {
  title: string
  description: string
  /** Item slug suggested for this audience, only when a stored fact supports it. */
  suggestSlug?: string
  suggestReason?: string
}

export interface ShowroomFaq {
  question: string
  answer: string
}

export interface ShowroomEditorial {
  guideTitle?: string
  guideIntro?: string
  guides: ShowroomGuideCard[]
  audienceTitle: string
  audiences: ShowroomAudience[]
  steps: { title: string; description: string }[]
  faqs: ShowroomFaq[]
}

export const SHOWROOM_EDITORIAL: Record<ShowroomKind, ShowroomEditorial> = {
  CRUISE: {
    guideTitle: 'Nên chọn vịnh Hạ Long hay vịnh Lan Hạ?',
    guideIntro:
      'Hai vịnh nằm cạnh nhau và từ năm 2023 cùng thuộc di sản thế giới "Vịnh Hạ Long – Quần đảo Cát Bà". Cảnh đều đẹp, khác nhau chủ yếu ở nhịp chuyến đi.',
    guides: [
      {
        title: 'Vịnh Hạ Long',
        subtitle: 'Quảng Ninh · đón khách ở Bãi Cháy hoặc Tuần Châu',
        points: [
          'Có các hang lớn nổi tiếng như Sửng Sốt, hang Luồn, và đảo Ti Tốp',
          'Nhiều tàu và nhiều lựa chọn lịch trình nhất',
          'Hợp với khách lần đầu đi vịnh và đoàn muốn xem điểm "kinh điển"',
        ],
        areaSlug: 'vinh-ha-long',
      },
      {
        title: 'Vịnh Lan Hạ',
        subtitle: 'Hải Phòng · đón ở Tuần Châu hoặc từ đảo Cát Bà',
        points: [
          'Ít tàu hơn, nhiều bãi tắm nhỏ và điểm chèo kayak',
          'Kết hợp được làng Việt Hải, vườn quốc gia Cát Bà',
          'Hợp với khách thích yên tĩnh, tắm biển, đi trong ngày từ Cát Bà',
        ],
        areaSlug: 'vinh-lan-ha',
      },
    ],
    audienceTitle: 'Tàu nào hợp với ai?',
    audiences: [
      {
        title: 'Gia đình có trẻ nhỏ',
        description: 'Ưu tiên tàu có bể bơi an toàn, khu chơi cho bé hoặc cabin nối thông. Chuyến trong ngày đỡ mệt cho bé nhỏ.',
        suggestSlug: 'catba-dream-cruise',
        suggestReason: 'có bể bơi trẻ em và khu chơi riêng',
      },
      {
        title: 'Cặp đôi, tuần trăng mật',
        description: 'Chọn cabin có ban công riêng hoặc hạng suite, đi lịch 2 ngày 1 đêm để ngắm hoàng hôn và bình minh trên vịnh.',
        suggestSlug: 'halora-kairos-cruise',
        suggestReason: 'cabin ban công, bồn tắm nhìn ra vịnh, có Honeymoon Suite',
      },
      {
        title: 'Đoàn doanh nghiệp, tiệc tri ân',
        description: 'Cần tàu có nhà hàng lớn, đủ cabin cho cả đoàn, có thể tổ chức gala hoặc thuê trọn tàu vào mùa thấp điểm. Nếu chỉ cần một buổi tiệc, tàu ăn tối không phải ngủ lại.',
        suggestSlug: 'ambassador-dinner-cruise',
        suggestReason: 'tàu tiệc tối có sân khấu, ban nhạc sống, pháo hoa cuối tuần',
      },
      {
        title: 'Khách chỉ có một ngày',
        description: 'Du thuyền ngày xuất phát từ Cát Bà, đi khoảng 6–7 tiếng, có bữa trưa hải sản, kayak và tắm biển.',
        suggestSlug: 'panorama-cat-ba',
        suggestReason: 'có chuyến cả ngày và chuyến chiều',
      },
    ],
    steps: [
      { title: 'Gửi ngày đi và số khách', description: 'Qua form, Zalo hoặc hotline. Ghi thêm nếu có trẻ em hay cần xe đón.' },
      { title: 'Nhận 2–3 lựa chọn kèm báo giá', description: 'Minh Việt so sánh các tàu còn chỗ ngày đó, ghi rõ giá đã gồm và chưa gồm những gì.' },
      { title: 'Giữ chỗ', description: 'Chốt tàu và hạng cabin, đặt cọc theo chính sách của từng hãng.' },
      { title: 'Nhận xác nhận và lên đường', description: 'Minh Việt gửi xác nhận, giờ đón, bến lên tàu và theo dõi đến khi đoàn về.' },
    ],
    faqs: [
      {
        question: 'Vì sao trang không ghi giá du thuyền?',
        answer:
          'Giá du thuyền thay đổi theo mùa, ngày trong tuần, hạng cabin và số khách, có khi chênh nhau nhiều. Minh Việt báo giá theo đúng ngày bạn đi để không bị sai, thường trong ngày làm việc.',
      },
      {
        question: 'Giá du thuyền thường bao gồm những gì?',
        answer:
          'Thường gồm cabin (với chuyến ngủ đêm), các bữa ăn theo chương trình, hoạt động trong lịch trình như kayak, tham quan hang và vé vào vịnh. Đồ uống, spa và xe đón thường tính riêng. Mỗi hãng một khác, nên báo giá của Minh Việt luôn ghi rõ từng mục.',
      },
      {
        question: 'Nên đi trong ngày hay ngủ đêm trên vịnh?',
        answer:
          'Nếu có thời gian, chuyến 2 ngày 1 đêm đáng giá hơn vì được ngắm hoàng hôn, bình minh và đi những điểm xa hơn. Chuyến trong ngày hợp với khách đang ở Cát Bà hoặc Hạ Long và chỉ có một ngày.',
      },
      {
        question: 'Có xe đón từ Hà Nội hoặc Hải Phòng không?',
        answer: 'Có. Minh Việt sắp xếp xe limousine hoặc xe riêng cho đoàn từ Hà Nội, Hải Phòng ra bến tàu và đưa về.',
      },
      {
        question: 'Thời tiết xấu thì sao?',
        answer:
          'Khi có bão hoặc gió lớn, cơ quan quản lý có thể tạm dừng tàu ra vịnh. Khi đó Minh Việt hỗ trợ đổi ngày hoặc hoàn tiền theo chính sách của hãng tàu, và báo bạn sớm nhất có thể.',
      },
      {
        question: 'Doanh nghiệp có thuê trọn tàu được không?',
        answer:
          'Nhiều tàu nhận thuê trọn cho đoàn, nhất là ngoài mùa cao điểm, và có thể tổ chức gala, hội nghị nhỏ hoặc tiệc tri ân trên tàu. Gửi số khách và ngày dự kiến để Minh Việt kiểm tra tàu phù hợp.',
      },
    ],
  },
  HOTEL: {
    guides: [],
    audienceTitle: 'Chọn nơi ở theo nhu cầu',
    audiences: [
      { title: 'Nghỉ dưỡng gia đình', description: 'Ưu tiên resort sát biển, có câu lạc bộ trẻ em, bể bơi và phòng gia đình hoặc căn 2 phòng ngủ.' },
      { title: 'Hội nghị, sự kiện doanh nghiệp', description: 'Cần phòng họp đủ sức chứa, sảnh tiệc cho gala và đủ phòng cùng hạng cho cả đoàn.' },
      { title: 'Công tác ngắn ngày', description: 'Khách sạn gần trung tâm hoặc gần nơi làm việc, có xuất hóa đơn và thanh toán tập trung cho công ty.' },
    ],
    steps: [
      { title: 'Gửi ngày ở, số phòng, số khách', description: 'Qua form, Zalo hoặc hotline.' },
      { title: 'Nhận báo giá và các lựa chọn', description: 'Minh Việt kiểm tra phòng trống và gửi giá, kèm giá đoàn nếu đặt nhiều phòng.' },
      { title: 'Xác nhận đặt phòng', description: 'Nhận xác nhận từ khách sạn và hóa đơn cho doanh nghiệp nếu cần.' },
    ],
    faqs: [
      {
        question: 'Vì sao trang không ghi giá phòng?',
        answer:
          'Giá phòng thay đổi theo ngày, mùa và số phòng đặt. Minh Việt báo giá theo đúng ngày bạn ở, kèm giá đoàn cho doanh nghiệp.',
      },
      {
        question: 'Minh Việt có xuất hóa đơn cho công ty không?',
        answer: 'Có. Minh Việt xuất hóa đơn và hỗ trợ thanh toán tập trung cho đoàn công tác, hội nghị.',
      },
      {
        question: 'Không thấy khách sạn tôi cần trong danh sách?',
        answer: 'Danh sách này là những nơi Minh Việt hay đặt. Minh Việt vẫn đặt được các khách sạn khác, chỉ cần gửi tên và ngày ở.',
      },
    ],
  },
}
