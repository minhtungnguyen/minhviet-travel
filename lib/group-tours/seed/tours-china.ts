import type { GroupTour, GroupTourDeparture } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * Trung Quốc và Hong Kong, khởi hành từ Hải Phòng (Trùng Khánh: Hải Phòng
 * và Hà Nội). Transcribed from tour-nam-ninh.docx, tour-trung-khanh.docx,
 * tour-quang-chau-tham-quyen-4n3d.docx, tour-quang-chau-tham-quyen-5n4d.docx
 * and tour-hong-kong.docx (2026-11-30).
 */

type Prices = Pick<GroupTourDeparture, 'priceAdult' | 'priceChild' | 'priceInfant' | 'singleSupplement' | 'note'>

/** One price row of a supplier table applied to several dates. */
const dates = (isoDates: string[], prices: Prices = {}): GroupTourDeparture[] =>
  isoDates.map((departureDate) => ({ departureDate, status: 'OPEN' as const, ...prices }))

const CHINA_GROUP_VISA_NOTES = [
  'Visa đoàn Trung Quốc: gửi ảnh scan hộ chiếu trang 2 – 3 và ảnh 4 x 6 nền trắng (áo màu, không đeo kính) trước 10 ngày, dịp Tết Âm lịch trước 15 ngày',
  'Trẻ dưới 14 tuổi bổ sung giấy khai sinh; nếu không đi cùng bố mẹ cần giấy ủy quyền có dấu đỏ',
  'Bị từ chối visa đoàn vì lý do cá nhân: chịu phí hủy theo quy định',
  'Hộ chiếu còn hạn trên 6 tháng tính đến ngày kết thúc tour; mang theo CCCD (người lớn) hoặc giấy khai sinh (trẻ em)',
  'Khách nên tự kiểm tra nghĩa vụ thuế trước khi xuất cảnh',
  'Bảo hiểm áp dụng dưới 75 tuổi; từ 75 tuổi đóng thêm và cần người thân dưới 60 tuổi đi cùng; trên 80 tuổi không được cấp bảo hiểm',
  'Khách có visa dán, quốc tịch nước ngoài hoặc mang thai vui lòng liên hệ tư vấn trước khi đặt',
]

const CHINA_CHILD_POLICY = [
  'Em bé dưới 24 tháng: theo giá em bé, không có suất ăn và ghế ngồi',
  'Trẻ 2 – 11 tuổi: theo giá trẻ em, ngủ chung giường với bố mẹ; muốn ngủ riêng tính 100% giá tour',
  'Từ 11 tuổi trở lên tính như người lớn; tuổi tính theo năm sinh',
]

const CHINA_CANCELLATION = [
  'Báo hoãn, hủy sau khi đặt cọc: mất tiền cọc',
  'Báo hủy trong 16 – 11 ngày trước khởi hành (không tính thứ 7, chủ nhật): phạt 75% giá tour',
  'Báo hủy trong vòng 10 ngày trước khởi hành (không tính thứ 7, chủ nhật): phạt 100% giá tour. Dịp lễ, Tết: trước 14 ngày',
]

export const nanning: GroupTour = {
  id: 'a7900000-0000-4000-8000-000000000006',
  market: 'INTERNATIONAL',
  slug: 'nam-ninh-thai-binh-co-tran-tuong-tu-ho-tran',
  name: 'Nam Ninh: Thái Bình cổ trấn – Phong Vũ Minh Ca Hồ – Tương Tư Hồ Trấn',
  route: 'Hải Phòng – Nam Ninh – Thái Bình cổ trấn – Thanh Tú Sơn – Tương Tư Hồ Trấn – Hải Phòng',
  summary:
    'Bay thẳng Hải Phòng – Nam Ninh chỉ 1 giờ, tour không có điểm mua sắm. Khởi hành thứ 7 hằng tuần: Thái Bình cổ trấn về đêm, Thanh Tú Sơn, phố Tam Ngõ Nhị, lẩu sữa và ngỗng quay.',
  durationDays: 4,
  durationNights: 3,
  departureCities: ['Hải Phòng'],
  region: 'Trung Quốc & Hồng Kông',
  countries: ['Trung Quốc'],
  destinations: ['Nam Ninh', 'Thái Bình cổ trấn', 'Thanh Tú Sơn', 'Tương Tư Hồ Trấn'],
  themes: ['Không mua sắm', 'Ẩm thực', 'Tết Nguyên đán'],
  transportModes: ['FLIGHT', 'BUS'],
  carrier: 'Guangxi Beibu Gulf Airlines',
  transportLegs: [
    { code: 'GX8990', from: 'Hải Phòng (HPH)', to: 'Nam Ninh (NNG)', departTime: '15:05', arriveTime: '17:05', note: 'Ngày 1' },
    { code: 'GX8989', from: 'Nam Ninh (NNG)', to: 'Hải Phòng (HPH)', departTime: '14:00', arriveTime: '15:05', note: 'Ngày 4' },
  ],
  transportNote: 'Hành lý 20 kg ký gửi + 5 kg xách tay. Xe ô tô đời mới theo chương trình.',
  hotelStarsMin: 4,
  hotelStarsMax: 4,
  hotelNote: 'Khách sạn 4 sao, 2 người/phòng, lẻ nam/nữ ghép phòng 3.',
  groupSizeNote: 'Giá áp dụng với đoàn từ 30 người. Đoàn đủ 20 khách khởi hành theo lịch.',
  singleSupplementNote: 'Phụ thu phòng đơn 1.400.000đ/khách/tour.',
  highlights: [
    'Bay thẳng Hải Phòng – Nam Ninh, 1 giờ bay',
    'Không có điểm mua sắm (NO SHOPPING)',
    'Thái Bình cổ trấn về đêm, xem show Đả Thiết Hoa',
    'Thanh Tú Sơn, lá phổi xanh của Nam Ninh',
    'Phố Tam Ngõ Nhị và Phong Vũ Minh Ca Hồ',
    'Thưởng thức lẩu sữa và ngỗng quay',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hải Phòng – Nam Ninh – Nam Ninh Chi Dạ',
      meals: 'Tối',
      description:
        '13:05 hướng dẫn viên đón đoàn tại sân bay Cát Bi, bay GX8990 (15:05 – 17:05) đi Nam Ninh, nhập cảnh Trung Quốc.\nĂn tối tại nhà hàng có hồ cá, xem phong tục mời rượu của dân tộc Choang.\nTham quan Nam Ninh Chi Dạ (Nanning Everbright City), phố ẩm thực dài nhất thành phố. Hoặc tự túc về khách sạn.',
      overnight: 'Khách sạn 4 sao tại Nam Ninh',
    },
    {
      day: 2,
      title: 'Bảo tàng dân tộc Quảng Tây – Outlet – Thái Bình cổ trấn',
      meals: 'Sáng, trưa, tối',
      description:
        '- Bảo tàng dân tộc Quảng Tây, kiến trúc lấy cảm hứng từ trống đồng\n- Outlet Plaza, mua sắm đồ hiệu, thưởng thức trà sữa\nĂn trưa, đi Thái Bình cổ trấn ("tiểu Phượng Hoàng cổ trấn"), ngắm cổ trấn lên đèn; đi thuyền, thuê trang phục chụp ảnh tự túc.\nĂn tối tại cổ trấn, khoảng 20:30 – 21:00 về khách sạn.',
      overnight: 'Khách sạn tại Nam Ninh',
    },
    {
      day: 3,
      title: 'Thanh Tú Sơn – Tam Ngõ Nhị – Phong Vũ Minh Ca Hồ',
      meals: 'Sáng, trưa, tối',
      description:
        'Ăn sáng buffet, tham quan công viên Thanh Tú Sơn: tháp Long Tượng, chùa Quan Âm, tượng Phật Ngọc.\nĂn trưa ngỗng quay Hong Kong. Chiều mua sắm tại Tam Ngõ Nhị, "Thượng Hải thu nhỏ".\nĂn tối, tham quan Phong Vũ Minh Ca Hồ, sân khấu dân ca giữa lòng thành phố.',
      overnight: 'Khách sạn tại Nam Ninh',
    },
    {
      day: 4,
      title: 'Tương Tư Hồ Trấn – Hải Phòng',
      meals: 'Sáng, trưa',
      description:
        'Trả phòng, tham quan Tương Tư Hồ Trấn, phim trường chụp ảnh cổ trang (thuê trang phục tự túc).\nĂn trưa, ra sân bay Ngô Vũ, bay GX8989 (14:00 – 15:05) về Cát Bi, Hải Phòng.',
    },
  ],
  includes: [
    'Visa đoàn',
    'Vé máy bay khứ hồi Hải Phòng – Nam Ninh (20 kg ký gửi + 5 kg xách tay)',
    'Xe ô tô đời mới theo chương trình',
    'Vé tham quan 01 lần theo chương trình',
    'Các bữa ăn 30 – 60 tệ/khách; 1 bữa lẩu sữa, 1 bữa ngỗng quay',
    'Khách sạn 4 sao, 2 người/phòng',
    'Hướng dẫn viên từ Việt Nam và hướng dẫn viên bản địa',
    'Bảo hiểm du lịch, mũ du lịch, 1 chai nước/người/ngày',
    'Hóa đơn VAT',
  ],
  excludes: [
    'Phụ thu phòng đơn 1.400.000đ/khách/tour',
    'Chi phí cá nhân ngoài chương trình',
    'Lệ phí làm hộ chiếu',
    'Tip bắt buộc cho hướng dẫn viên, lái xe địa phương: 5 USD/khách/ngày (20 USD/4 ngày)',
  ],
  childPolicy: CHINA_CHILD_POLICY,
  notes: [
    'Giá áp dụng ngày thường, không áp dụng dịp lễ Tết, hội chợ (trừ các ngày đã ghi riêng)',
    'Khách được miễn visa hoặc có visa dán không được giảm trừ tiền tour',
    ...CHINA_GROUP_VISA_NOTES,
  ],
  cancellationPolicy: CHINA_CANCELLATION,
  priceOptions: [],
  gallery: [
    { src: '/images/tour-ghep/nam-ninh/02.webp', alt: 'Thái Bình cổ trấn nhìn từ trên cao lúc hoàng hôn' },
    { src: '/images/tour-ghep/nam-ninh/03.webp', alt: 'Tháp gỗ bên hồ ở Nam Ninh' },
    { src: '/images/tour-ghep/nam-ninh/04.webp', alt: 'Biểu diễn dân tộc ở phố đêm Nam Ninh' },
    { src: '/images/tour-ghep/nam-ninh/05.webp', alt: 'Kiến trúc cổ bên hồ ở Nam Ninh' },
    { src: '/images/tour-ghep/nam-ninh/06.webp', alt: 'Phố đêm Nam Ninh' },
  ],
  departures: [
    ...dates(['2026-11-21', '2026-11-28', '2026-12-05', '2026-12-12', '2026-12-19', '2026-12-26'], { priceAdult: 6_990_000, priceChild: 6_590_000, priceInfant: 3_590_000 }),
    ...dates(['2027-01-02', '2027-01-09', '2027-01-16', '2027-01-23', '2027-01-30'], { priceAdult: 6_990_000, priceChild: 6_590_000, priceInfant: 3_590_000 }),
    ...dates(['2027-02-06'], { priceAdult: 9_690_000, priceChild: 9_290_000, priceInfant: 4_990_000, note: 'Mùng 1 Tết Âm lịch' }),
    ...dates(['2027-02-13', '2027-02-20', '2027-02-27', '2027-03-06', '2027-03-13', '2027-03-20', '2027-03-27'], {
      priceAdult: 7_690_000,
      priceChild: 7_290_000,
      priceInfant: 3_890_000,
    }),
  ],
  internalNote: 'Nguồn: tour-nam-ninh.docx. Hai ngày 21 và 28/11/2026 đã qua, web tự ẩn.',
  sourceRef: 'tour-nam-ninh.docx',
  isFeatured: true,
  position: 6,
  status: 'PUBLISHED',
}

export const chongqing: GroupTour = {
  id: 'a7900000-0000-4000-8000-000000000007',
  market: 'INTERNATIONAL',
  slug: 'trung-khanh-gau-truc-hong-nhai-dong',
  name: 'Trùng Khánh: gấu trúc, Hồng Nhai Động, cổ trấn Từ Khí Khẩu',
  route: 'Hải Phòng – Hà Nội – Trùng Khánh – Hà Nội – Hải Phòng',
  summary:
    'Bay Vietravel Airlines từ Nội Bài, tặng xe đón tiễn Hải Phòng – Nội Bài. Ngắm gấu trúc ở Sở thú Trùng Khánh, ga tàu Lý Tử Bá, Hồng Nhai Động lên đèn, Giải Phóng Bi và cổ trấn Từ Khí Khẩu.',
  durationDays: 4,
  durationNights: 3,
  departureCities: ['Hải Phòng', 'Hà Nội'],
  region: 'Trung Quốc & Hồng Kông',
  countries: ['Trung Quốc'],
  destinations: ['Trùng Khánh'],
  themes: ['Đô thị', 'Ẩm thực', 'Tết Nguyên đán'],
  transportModes: ['FLIGHT', 'BUS'],
  carrier: 'Vietravel Airlines',
  transportLegs: [
    { code: 'VU656', from: 'Hà Nội (HAN)', to: 'Trùng Khánh (CKG)', departTime: '22:55', arriveTime: '02:00', note: 'Ngày 1, đến rạng sáng hôm sau' },
    { code: 'VU655', from: 'Trùng Khánh (CKG)', to: 'Hà Nội (HAN)', departTime: '03:00', arriveTime: '03:55', note: 'Ngày 4' },
  ],
  transportNote: 'Hành lý 23 kg ký gửi + 7 kg xách tay (em bé không có hành lý). Xe đón tiễn Hải Phòng – Nội Bài.',
  hotelStarsMin: 4,
  hotelStarsMax: 4,
  hotelNote: 'Khách sạn 4 sao tại Trùng Khánh, 2 người/phòng, lẻ nam/nữ ghép phòng 3.',
  groupSizeNote: 'Giá áp dụng với đoàn từ 30 người. Đoàn đủ 20 khách khởi hành theo lịch.',
  singleSupplementNote: 'Phụ thu phòng đơn 1.800.000đ/khách/tour.',
  highlights: [
    'Tặng xe đón tiễn Hải Phòng – Nội Bài',
    'Gặp gấu trúc tại Sở thú Trùng Khánh (tham quan buổi sáng, lúc gấu hoạt động nhiều)',
    'Ga tàu Lý Tử Bá, Hồng Nhai Động, Giải Phóng Bi',
    'Cổ trấn Từ Khí Khẩu và phố đi bộ Quan Âm Kiều',
    'Khách sạn 4 sao',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hải Phòng – Hà Nội – Trùng Khánh',
      meals: 'Suất ăn tối nhẹ',
      description:
        '16:45 tập trung tại Nhà hát lớn Hải Phòng, xe đưa ra sân bay Nội Bài. Khách Hà Nội tập trung tại Nội Bài lúc 19:55.\nĐáp chuyến bay VU656 (22:55 – 02:00) đi Trùng Khánh, nhập cảnh, về khách sạn nhận phòng.',
      overnight: 'Khách sạn 4 sao tại Trùng Khánh',
    },
    {
      day: 2,
      title: 'Sở thú – City walk',
      meals: 'Sáng, trưa, tối',
      description:
        'Sáng:\n- Sở thú Trùng Khánh, ngắm gấu trúc\n- Ga tàu Lý Tử Bá, tàu điện chạy xuyên tòa nhà dân cư (ngoại quan)\nChiều:\n- Phố đi bộ Giải Phóng Bi\n- Hồng Nhai Động bên sông Gia Lăng (ngoại quan), lên đèn khoảng 19:00 – 20:00\nTối tự túc đăng ký du thuyền Hai Sông nếu muốn.',
      overnight: 'Khách sạn 4 sao tại Trùng Khánh',
    },
    {
      day: 3,
      title: 'City walk',
      meals: 'Sáng, trưa',
      description:
        '- Cửa hàng thuốc Đông y / cửa hàng trang sức\n- Cổ trấn Từ Khí Khẩu, "Trùng Khánh thu nhỏ"\n- Đại lễ đường Nhân dân Trùng Khánh (ngoại quan)\n- Trung tâm Nghệ thuật Quốc Thái (ngoại quan)\n- Trung tâm thương mại The Ring với vườn thực vật trong nhà\n- Phố đi bộ Quan Âm Kiều\nLẩu Tỳ Bà Viên tự túc (280 NDT/khách) nếu muốn. 23:00 – 23:30 ra sân bay Giang Bắc.',
    },
    {
      day: 4,
      title: 'Trùng Khánh – Hà Nội – Hải Phòng',
      description: 'Bay VU655 (03:00 – 03:55) về Hà Nội. Khách Hà Nội chia tay tại sân bay; khách Hải Phòng được xe đưa về điểm đón ban đầu.',
    },
  ],
  includes: [
    'Visa đoàn',
    'Vé máy bay khứ hồi Hà Nội – Trùng Khánh (23 kg ký gửi + 7 kg xách tay)',
    'Xe ô tô đời mới theo chương trình, xe đón tiễn Hải Phòng – Nội Bài',
    'Vé tham quan 01 lần theo chương trình',
    'Các bữa ăn 40 tệ/khách',
    'Khách sạn 4 sao, 2 người/phòng',
    'Hướng dẫn viên từ Việt Nam và hướng dẫn viên bản địa',
    'Bảo hiểm du lịch 10.000 USD, mũ du lịch, 1 chai nước/người/ngày',
    'Hóa đơn VAT',
  ],
  excludes: [
    'Phụ thu phòng đơn 1.800.000đ/khách/tour',
    'Chi phí cá nhân ngoài chương trình',
    'Lệ phí làm hộ chiếu',
    'Tip bắt buộc cho hướng dẫn viên, lái xe địa phương: 35 tệ/khách/ngày (140 tệ/4 ngày)',
    'Phát sinh nếu hãng bay tăng thuế, phí tại thời điểm xuất vé',
  ],
  childPolicy: CHINA_CHILD_POLICY,
  notes: [
    'Có 1 điểm mua sắm (thuốc Đông y hoặc trang sức). Không tham gia: nộp 200 tệ/khách cho trưởng đoàn',
    'Các điểm check-in đông khách trẻ: đi sát hướng dẫn viên, giữ điện thoại có kết nối mạng',
    'Giá áp dụng ngày thường, không áp dụng dịp lễ Tết, hội chợ',
    ...CHINA_GROUP_VISA_NOTES,
  ],
  cancellationPolicy: CHINA_CANCELLATION,
  priceOptions: [],
  gallery: [],
  departures: [
    ...dates(['2027-01-01'], { priceAdult: 9_990_000, priceChild: 9_690_000, priceInfant: 3_590_000 }),
    ...dates(['2027-02-27', '2027-03-06'], { priceAdult: 10_990_000, priceChild: 10_690_000, priceInfant: 3_590_000 }),
  ],
  internalNote:
    'Nguồn: tour-trung-khanh.docx. Bảng giá không ghi năm (Tháng 1: 01, Tháng 2: 27, Tháng 3: 06): theo trả lời 30/11 là năm 2027. File chỉ có ảnh mẫu hộ chiếu, CHƯA CÓ ẢNH TOUR: cần tải ảnh lên Admin. Câu "công ty đã đào tạo 5 hướng dẫn viên..." là của nhà cung cấp, không đưa lên web.',
  sourceRef: 'tour-trung-khanh.docx',
  isFeatured: false,
  position: 7,
  status: 'PUBLISHED',
}

export const guangzhou4n3d: GroupTour = {
  id: 'a7900000-0000-4000-8000-000000000008',
  market: 'INTERNATIONAL',
  slug: 'quang-chau-tham-quyen-4n3d',
  name: 'Quảng Châu – Thâm Quyến 4N3Đ: một hành trình, hai thế giới',
  route: 'Hải Phòng – Quảng Châu – Thâm Quyến – Quảng Châu – Hải Phòng',
  summary:
    'Bay thẳng Shenzhen Airlines từ Cát Bi. Chợ điện tử Hoa Cường Bắc, Khách Gia cổ trấn, MixC World, phố đi bộ Bắc Kinh, chùa Đại Phật và chợ Bạch Mã.',
  durationDays: 4,
  durationNights: 3,
  departureCities: ['Hải Phòng'],
  region: 'Trung Quốc & Hồng Kông',
  countries: ['Trung Quốc'],
  destinations: ['Quảng Châu', 'Thâm Quyến'],
  themes: ['Mua sắm', 'Ẩm thực', 'Tết Nguyên đán'],
  transportModes: ['FLIGHT', 'BUS'],
  carrier: 'Shenzhen Airlines',
  transportLegs: [
    { code: 'ZH130', from: 'Hải Phòng (HPH)', to: 'Quảng Châu (CAN)', departTime: '18:20', arriveTime: '21:15', note: 'Ngày 1' },
    { code: 'ZH129', from: 'Quảng Châu (CAN)', to: 'Hải Phòng (HPH)', departTime: '15:55', arriveTime: '17:20', note: 'Ngày 4' },
  ],
  transportNote: 'Hành lý 20 kg ký gửi + 5 kg xách tay.',
  hotelStarsMin: 4,
  hotelStarsMax: 4,
  hotelNote: 'Khách sạn 4 sao: Licheng Ruixuan Hotel (Quảng Châu), Shenzhen Oriental Banshan Hotel (Thâm Quyến), Days Hotel (Quảng Châu) hoặc tương đương.',
  groupSizeNote: 'Giá áp dụng với đoàn từ 30 người.',
  singleSupplementNote: 'Phụ thu phòng đơn 2.500.000đ/khách/tour (ngày 06/02/2027: 4.000.000đ).',
  highlights: [
    'Bay thẳng Hải Phòng – Quảng Châu',
    'Chợ điện tử Hoa Cường Bắc ở Thâm Quyến',
    'Phố đi bộ Bắc Kinh và chùa Đại Phật',
    'Khách Gia cổ trấn và khu phức hợp MixC World',
    'Lẩu bò Triều Sán và lẩu Quảng Đông',
    'Du thuyền sông Châu Giang (tự túc 280 tệ)',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hải Phòng – Quảng Châu',
      meals: 'Ăn nhẹ trên máy bay',
      description:
        '16:20 có mặt tại sân bay Cát Bi, bay ZH130 (18:20 – 21:15) đi Quảng Châu. Bữa tối tự túc.\nNhập cảnh, về khách sạn; tự do khám phá Quảng Châu về đêm.',
      overnight: 'Licheng Ruixuan Hotel hoặc tương đương',
    },
    {
      day: 2,
      title: 'Quảng Châu – Thâm Quyến',
      meals: 'Sáng, trưa, tối',
      description:
        '- Vĩnh Khánh Phường, quần thể kiến trúc Kỳ Lầu (khoảng 1 giờ)\nĐi Thâm Quyến, ăn trưa:\n- Chợ Hoa Cường Bắc và cửa hàng thuốc\nTối ăn tại nhà hàng, tham quan Khách Gia cổ trấn của người Hẹ. Tự do khám phá Thâm Quyến về đêm.',
      overnight: 'Shenzhen Oriental Banshan Hotel hoặc tương đương',
    },
    {
      day: 3,
      title: 'Thâm Quyến – Quảng Châu',
      meals: 'Sáng, trưa, tối',
      description:
        '- Cửa hàng thủ công mỹ nghệ\n- Khu phức hợp MixC World\nVề Quảng Châu, ăn trưa, tham quan:\n- Quảng trường Hoa Thành, ngắm tháp truyền hình Quảng Châu\n- Phố đi bộ Bắc Kinh và chùa Đại Phật\nDu thuyền sông Châu Giang tự túc (280 tệ).',
      overnight: 'Days Hotel hoặc tương đương',
    },
    {
      day: 4,
      title: 'Quảng Châu – Hải Phòng',
      meals: 'Sáng, trưa',
      description:
        'Trả phòng, tham quan Quảng trường Hoa Thành và chợ Bạch Mã, trung tâm bán buôn thời trang.\nĂn trưa, ra sân bay bay ZH129 (15:55 – 17:20) về Cát Bi.',
    },
  ],
  includes: [
    'Visa đoàn',
    'Vé máy bay khứ hồi Hải Phòng – Quảng Châu (20 kg ký gửi + 5 kg xách tay)',
    'Xe ô tô đời mới theo chương trình',
    'Vé tham quan 01 lần theo chương trình',
    'Các bữa ăn 40 tệ/khách; 2 bữa lẩu mức 400.000đ/khách',
    'Khách sạn 4 sao, 2 người/phòng',
    'Hướng dẫn viên từ Việt Nam và hướng dẫn viên bản địa',
    'Bảo hiểm du lịch, mũ du lịch, 1 chai nước/người/ngày',
    'Hóa đơn VAT',
  ],
  excludes: [
    'Phụ thu phòng đơn 2.500.000đ/khách/tour; ngày 06/02/2027: 4.000.000đ',
    'Chi phí cá nhân ngoài chương trình',
    'Lệ phí làm hộ chiếu',
    'Tip bắt buộc cho hướng dẫn viên, lái xe địa phương: 5 USD/khách/ngày (20 USD/4 ngày)',
  ],
  childPolicy: CHINA_CHILD_POLICY,
  notes: [
    'Có 2 điểm mua sắm (nhà thuốc, thủ công mỹ nghệ hoặc tương đương). Bỏ qua: nộp 150 tệ/điểm cho trưởng đoàn',
    'Giá áp dụng ngày thường, không áp dụng dịp lễ Tết, hội chợ (trừ các ngày đã ghi riêng)',
    'Khách được miễn visa hoặc có visa dán không được giảm trừ tiền tour',
    ...CHINA_GROUP_VISA_NOTES,
  ],
  cancellationPolicy: CHINA_CANCELLATION,
  priceOptions: [],
  gallery: [
    { src: '/images/tour-ghep/quang-chau-tham-quyen-4n3d/01.webp', alt: 'Đường chân trời Thâm Quyến bên vịnh' },
    { src: '/images/tour-ghep/quang-chau-tham-quyen-4n3d/02.webp', alt: 'Chùa Đại Phật Quảng Châu lên đèn' },
    { src: '/images/tour-ghep/quang-chau-tham-quyen-4n3d/03.webp', alt: 'Phố đi bộ Bắc Kinh, Quảng Châu' },
    { src: '/images/tour-ghep/quang-chau-tham-quyen-4n3d/04.webp', alt: 'Kiến trúc cổ ở Quảng Châu' },
  ],
  departures: [
    ...dates(['2026-11-07', '2026-11-14', '2026-11-28'], { priceAdult: 11_290_000, priceChild: 10_790_000, priceInfant: 4_500_000 }),
    ...dates(['2026-11-21'], { priceAdult: 11_790_000, priceChild: 11_290_000, priceInfant: 5_000_000 }),
    ...dates(['2026-12-05', '2026-12-12', '2026-12-19', '2026-12-26', '2027-01-02', '2027-01-09', '2027-01-16'], {
      priceAdult: 11_290_000,
      priceChild: 10_790_000,
      priceInfant: 4_500_000,
    }),
    ...dates(['2027-01-23'], { priceAdult: 11_990_000, priceChild: 11_490_000, priceInfant: 5_000_000 }),
    ...dates(['2027-02-06'], { priceAdult: 13_990_000, priceChild: 13_490_000, priceInfant: 6_000_000, singleSupplement: 4_000_000, note: 'Mùng 1 Tết Âm lịch' }),
    ...dates(['2027-02-13', '2027-02-20', '2027-02-27', '2027-03-06', '2027-03-13', '2027-03-20', '2027-03-27', '2027-04-03', '2027-04-10'], {
      priceAdult: 11_290_000,
      priceChild: 10_790_000,
      priceInfant: 4_500_000,
    }),
    ...dates(['2027-04-17', '2027-04-24', '2027-05-01']),
  ],
  internalNote:
    'Nguồn: tour-quang-chau-tham-quyen-4n3d.docx. Các ngày 17/4, 24/4 và 1/5/2027 trong file KHÔNG có giá: web hiện "Liên hệ báo giá" cho các ngày này. Một số ảnh trong file có watermark "RIBA": không dùng. Bốn ngày tháng 11/2026 đã qua, web tự ẩn.',
  sourceRef: 'tour-quang-chau-tham-quyen-4n3d.docx',
  isFeatured: false,
  position: 8,
  status: 'PUBLISHED',
}

export const guangzhou5n4d: GroupTour = {
  id: 'a7900000-0000-4000-8000-000000000009',
  market: 'INTERNATIONAL',
  slug: 'quang-chau-chu-hai-phat-son-tham-quyen-5n4d',
  name: 'Quảng Châu – Chu Hải – Phật Sơn – Thâm Quyến 5N4Đ',
  route: 'Hải Phòng – Quảng Châu – Chu Hải – Thâm Quyến – Quảng Châu – Phật Sơn – Hải Phòng',
  summary:
    'Bay thẳng Shenzhen Airlines từ Cát Bi. Viên Minh Tân Viên và đường Tình Nhân ở Chu Hải, cầu Thâm Quyến – Trung Sơn, Hoa Cường Bắc, khu tưởng niệm Hoàng Phi Hồng ở Phật Sơn và nhà Lý Tiểu Long.',
  durationDays: 5,
  durationNights: 4,
  departureCities: ['Hải Phòng'],
  region: 'Trung Quốc & Hồng Kông',
  countries: ['Trung Quốc'],
  destinations: ['Quảng Châu', 'Chu Hải', 'Phật Sơn', 'Thâm Quyến'],
  themes: ['Mua sắm', 'Ẩm thực', 'Tết Nguyên đán'],
  transportModes: ['FLIGHT', 'BUS'],
  carrier: 'Shenzhen Airlines',
  transportLegs: [
    { code: 'ZH130', from: 'Hải Phòng (HPH)', to: 'Quảng Châu (CAN)', departTime: '18:20', arriveTime: '21:15', note: 'Ngày 1' },
    { code: 'ZH129', from: 'Quảng Châu (CAN)', to: 'Hải Phòng (HPH)', departTime: '15:55', arriveTime: '17:20', note: 'Ngày 5' },
  ],
  transportNote: 'Hành lý 20 kg ký gửi + 5 kg xách tay.',
  hotelStarsMin: 4,
  hotelStarsMax: 4,
  hotelNote: 'Khách sạn 4 sao: Licheng Ruixuan Hotel, Shenzhen Oriental Hillside Hotel, Days Hotel hoặc tương đương.',
  groupSizeNote: 'Giá áp dụng với đoàn từ 30 người.',
  singleSupplementNote: 'Phụ thu phòng đơn 3.000.000đ/khách/tour (ngày 26/1, 2/2 và 9/2/2027: 5.000.000đ).',
  highlights: [
    'Bay thẳng Hải Phòng – Quảng Châu',
    'Chu Hải: Viên Minh Tân Viên, tượng Mỹ nhân Ngư, nhà hát Nhật Nguyệt Bối',
    'Đi qua cầu Thâm Quyến – Trung Sơn',
    'Chợ điện tử Hoa Cường Bắc và khu MixC World',
    'Phật Sơn: khu tưởng niệm Hoàng Phi Hồng; Quảng Châu: nhà Lý Tiểu Long',
    'Ngỗng quay Phật Sơn, lẩu bò Triều Sán, lẩu Quảng Đông',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hải Phòng – Quảng Châu',
      meals: 'Ăn nhẹ trên máy bay',
      description: '16:20 có mặt tại sân bay Cát Bi, bay ZH130 (18:20 – 21:15) đi Quảng Châu. Bữa tối tự túc. Nhập cảnh, về khách sạn.',
      overnight: 'Licheng Ruixuan Hotel hoặc tương đương',
    },
    {
      day: 2,
      title: 'Quảng Châu – Chu Hải – Thâm Quyến',
      meals: 'Sáng, trưa, tối',
      description:
        'Đi Chu Hải:\n- Viên Minh Tân Viên, bản phục dựng Viên Minh Viên\n- Tượng Mỹ nhân Ngư và đường Tình Nhân ven biển\n- Nhà hát Nhật Nguyệt Bối (bên ngoài)\nĂn trưa, đi Thâm Quyến qua cầu Thâm Quyến – Trung Sơn. Mua sắm tại chợ Hoa Cường Bắc.\nĂn tối, nhận phòng, tự do khám phá.',
      overnight: 'Shenzhen Oriental Hillside Hotel hoặc tương đương',
    },
    {
      day: 3,
      title: 'Thâm Quyến – Quảng Châu',
      meals: 'Sáng, trưa, tối',
      description:
        '- Khách Gia cổ trấn, sau đó nhà thuốc\nĂn trưa, cửa hàng thủ công mỹ nghệ, khu phức hợp MixC World.\nVề Quảng Châu: Quảng trường Hoa Thành, tháp truyền hình Quảng Châu (bên ngoài), phố đi bộ Bắc Kinh, chùa Đại Phật.',
      overnight: 'Days Hotel hoặc tương đương',
    },
    {
      day: 4,
      title: 'Quảng Châu – Phật Sơn',
      meals: 'Sáng, trưa, tối',
      description:
        'Đi Phật Sơn, tham quan khu tưởng niệm Hoàng Phi Hồng trong khu Tổ Đền.\nĂn trưa, tham quan chợ Bạch Mã, trung tâm bán buôn thời trang.\nTối: du thuyền sông Châu Giang tự túc (280 tệ), tự do khám phá Quảng Châu.',
      overnight: 'Days Hotel hoặc tương đương',
    },
    {
      day: 5,
      title: 'Quảng Châu – Hải Phòng',
      meals: 'Sáng, trưa',
      description: 'Tham quan Vĩnh Khánh Phường và nhà Lý Tiểu Long.\nĂn trưa, ra sân bay bay ZH129 (15:55 – 17:20) về Cát Bi.',
    },
  ],
  includes: [
    'Visa đoàn',
    'Vé máy bay khứ hồi Hải Phòng – Quảng Châu (20 kg ký gửi + 5 kg xách tay)',
    'Xe ô tô đời mới theo chương trình',
    'Vé tham quan 01 lần theo chương trình',
    'Các bữa ăn 40 tệ/khách; 2 bữa lẩu và 1 bữa ngỗng quay mức 400.000đ/khách',
    'Khách sạn 4 sao, 2 người/phòng',
    'Hướng dẫn viên từ Việt Nam và hướng dẫn viên bản địa',
    'Bảo hiểm du lịch, mũ du lịch, 1 chai nước/người/ngày',
    'Hóa đơn VAT',
  ],
  excludes: [
    'Phụ thu phòng đơn 3.000.000đ/khách/tour; ngày 26/1, 2/2 và 9/2/2027: 5.000.000đ',
    'Chi phí cá nhân ngoài chương trình',
    'Lệ phí làm hộ chiếu',
    'Phụ thu với khách quốc tịch nước ngoài',
    'Tip bắt buộc cho hướng dẫn viên, lái xe địa phương: 5 USD/khách/ngày (25 USD/5 ngày)',
  ],
  childPolicy: CHINA_CHILD_POLICY,
  notes: [
    'Có 2 điểm mua sắm (nhà thuốc, thủ công mỹ nghệ hoặc tương đương). Bỏ qua: nộp 150 tệ/điểm cho trưởng đoàn',
    'Giá áp dụng ngày thường, không áp dụng dịp lễ Tết, hội chợ (trừ các ngày đã ghi riêng)',
    'Khách được miễn visa hoặc có visa dán không được giảm trừ tiền tour',
    ...CHINA_GROUP_VISA_NOTES,
  ],
  cancellationPolicy: CHINA_CANCELLATION,
  priceOptions: [],
  gallery: [
    { src: '/images/tour-ghep/quang-chau-chu-hai-tham-quyen-5n4d/01.webp', alt: 'Nhà hát Nhật Nguyệt Bối ở Chu Hải' },
    { src: '/images/tour-ghep/quang-chau-chu-hai-tham-quyen-5n4d/02.webp', alt: 'Đường chân trời Thâm Quyến' },
    { src: '/images/tour-ghep/quang-chau-chu-hai-tham-quyen-5n4d/03.webp', alt: 'Chùa Đại Phật Quảng Châu lên đèn' },
    { src: '/images/tour-ghep/quang-chau-chu-hai-tham-quyen-5n4d/04.webp', alt: 'Cổng Tổ Đền Phật Sơn' },
    { src: '/images/tour-ghep/quang-chau-chu-hai-tham-quyen-5n4d/05.webp', alt: 'Phố đi bộ Bắc Kinh, Quảng Châu' },
  ],
  departures: [
    ...dates(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22'], { priceAdult: 13_290_000, priceChild: 12_790_000, priceInfant: 5_000_000 }),
    ...dates(['2026-12-29'], { priceAdult: 13_790_000, priceChild: 13_290_000, priceInfant: 5_500_000 }),
    ...dates(['2027-01-05', '2027-01-12', '2027-01-19'], { priceAdult: 13_290_000, priceChild: 12_790_000, priceInfant: 5_000_000 }),
    ...dates(['2027-01-26'], { priceAdult: 14_990_000, priceChild: 14_490_000, priceInfant: 6_500_000, singleSupplement: 5_000_000 }),
    ...dates(['2027-02-02'], { priceAdult: 14_990_000, priceChild: 14_490_000, priceInfant: 6_500_000, singleSupplement: 5_000_000, note: '26 Tết' }),
    ...dates(['2027-02-09'], { priceAdult: 14_990_000, priceChild: 14_490_000, priceInfant: 6_500_000, singleSupplement: 5_000_000, note: 'Mùng 4 Tết' }),
    ...dates(['2027-02-16', '2027-02-23', '2027-03-02', '2027-03-09', '2027-03-16', '2027-03-23', '2027-03-30', '2027-04-06', '2027-04-13'], {
      priceAdult: 13_290_000,
      priceChild: 12_790_000,
      priceInfant: 5_000_000,
    }),
    ...dates(['2027-04-20'], { priceAdult: 13_990_000, priceChild: 13_490_000, priceInfant: 5_500_000 }),
    ...dates(['2027-04-27', '2027-05-04', '2027-05-11', '2027-05-18', '2027-05-25']),
  ],
  internalNote:
    'Nguồn: tour-quang-chau-tham-quyen-5n4d.docx. Các ngày 27/4 và tháng 5/2027 trong file KHÔNG có giá: web hiện "Liên hệ báo giá". Ảnh có watermark "RIBA" và ảnh mẫu hộ chiếu không dùng.',
  sourceRef: 'tour-quang-chau-tham-quyen-5n4d.docx',
  isFeatured: false,
  position: 9,
  status: 'PUBLISHED',
}

export const hongKong: GroupTour = {
  id: 'a7900000-0000-4000-8000-000000000010',
  market: 'INTERNATIONAL',
  slug: 'hong-kong-quang-chau-tham-quyen-5n4d',
  name: 'Hong Kong – Quảng Châu – Thâm Quyến 5N4Đ',
  route: 'Hải Phòng – Quảng Châu – Thâm Quyến – Hong Kong – Thâm Quyến – Quảng Châu – Hải Phòng',
  summary:
    'Bay thẳng Hải Phòng – Quảng Châu, vào Hong Kong 1 đêm: Đại lộ Ngôi sao, tặng du thuyền ngắm hoàng hôn vịnh Victoria, Vịnh Nước Cạn, xe điện Ding Ding, Thiền viện Chí Liên. Kèm Thâm Quyến và Quảng Châu.',
  durationDays: 5,
  durationNights: 4,
  departureCities: ['Hải Phòng'],
  region: 'Trung Quốc & Hồng Kông',
  countries: ['Trung Quốc', 'Hồng Kông'],
  destinations: ['Hong Kong', 'Quảng Châu', 'Thâm Quyến'],
  themes: ['Mua sắm', 'Đô thị', 'Tết Nguyên đán'],
  transportModes: ['FLIGHT', 'BUS', 'CRUISE'],
  carrier: 'Shenzhen Airlines',
  transportLegs: [
    { code: 'ZH130', from: 'Hải Phòng (HPH)', to: 'Quảng Châu (CAN)', departTime: '18:20', arriveTime: '21:15', note: 'Ngày 1' },
    { code: 'ZH129', from: 'Quảng Châu (CAN)', to: 'Hải Phòng (HPH)', departTime: '15:55', arriveTime: '17:20', note: 'Ngày 5' },
  ],
  transportNote: 'Hành lý 23 kg ký gửi + 5 kg xách tay. Tặng du thuyền ngắm hoàng hôn trên vịnh Victoria (20 phút).',
  // Quà tặng ghi trong file nguồn (ngày 2): "Tặng du thuyền ngắm hoàng hôn trên vịnh Victoria (20 phút)".
  spec: {
    gifts: [
      {
        kind: 'EXPERIENCE',
        title: 'Du thuyền ngắm hoàng hôn vịnh Victoria',
        text: 'Đoàn được tặng 20 phút du thuyền trên vịnh Victoria lúc hoàng hôn, ngắm đường chân trời Hong Kong lên đèn.',
        day: 2,
      },
    ],
  },
  hotelStarsMin: 4,
  hotelStarsMax: 4,
  hotelNote: 'Khách sạn 4 sao, 2 người/phòng: Licheng Ruixuan Hotel, Shenzhen Oriental Hillside Hotel, Days Hotel hoặc tương đương.',
  groupSizeNote: 'Giá áp dụng với đoàn từ 25 người. Đoàn đủ 15 khách khởi hành theo lịch.',
  singleSupplementNote: 'Phụ thu phòng đơn 4.000.000đ/khách/tour.',
  highlights: [
    'Bay thẳng Hải Phòng – Quảng Châu',
    'Tặng du thuyền ngắm hoàng hôn trên vịnh Victoria',
    'Đại lộ Ngôi sao, Vịnh Nước Cạn, xe điện hai tầng Ding Ding',
    'Thiền viện Chí Liên và vườn Nam Liên',
    'Chợ điện tử Hoa Cường Bắc, phố Bắc Kinh',
    'Dimsum Hong Kong, buffet lẩu/BBQ, lẩu bò Triều Sán',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hải Phòng – Quảng Châu',
      meals: 'Ăn nhẹ trên máy bay',
      description: '16:20 có mặt tại sân bay Cát Bi, bay ZH130 (18:20 – 21:15) đi Quảng Châu. Bữa tối tự túc. Nhập cảnh, về khách sạn.',
      overnight: 'Licheng Ruixuan Hotel hoặc tương đương',
    },
    {
      day: 2,
      title: 'Quảng Châu – Thâm Quyến – Hong Kong',
      meals: 'Sáng, trưa, tối',
      description:
        'Trả phòng, tham quan chợ Hoa Cường Bắc ở Thâm Quyến. Ăn trưa, sang Hong Kong:\n- Cửa hàng vàng bạc đá quý và cửa hàng miễn thuế\n- Đại lộ Ngôi sao, ngắm 44 tòa nhà hai bờ cảng Victoria, Star Ferry, Ocean Terminal\n- Tặng du thuyền ngắm hoàng hôn trên vịnh Victoria (20 phút)\nĂn tối, tự do mua sắm ở Harbour City hoặc khám phá Lan Quế Phường.',
      overnight: 'Hong Kong',
    },
    {
      day: 3,
      title: 'Hong Kong – Thâm Quyến',
      meals: 'Sáng, trưa, tối',
      description:
        '- Quảng trường Kim Tử Kinh\n- Vịnh Nước Cạn (Repulse Bay)\n- Xe điện hai tầng Ding Ding\nĂn trưa buffet lẩu/BBQ Hong Kong.\n- Thiền viện Chí Liên và vườn Nam Liên\nNhập cảnh Thâm Quyến, ăn tối, tham quan Khách Gia cổ trấn.',
      overnight: 'Shenzhen Oriental Hillside Hotel hoặc tương đương',
    },
    {
      day: 4,
      title: 'Thâm Quyến – Quảng Châu',
      meals: 'Sáng, trưa, tối',
      description:
        'Cửa hàng thuốc, cửa hàng đá quý. Ăn trưa, về Quảng Châu tham quan phố Bắc Kinh và chùa Đại Phật. Ăn tối lẩu Quảng Đông.\nDu thuyền sông Châu Giang tự túc (280 tệ).',
      overnight: 'Days Hotel hoặc tương đương',
    },
    {
      day: 5,
      title: 'Quảng Châu – Hải Phòng',
      meals: 'Sáng, trưa',
      description: 'Tham quan Vĩnh Khánh Phường và nhà Lý Tiểu Long. Ăn trưa, ra sân bay bay ZH129 (15:55 – 17:20) về Cát Bi.',
    },
  ],
  includes: [
    'Visa đoàn Trung Quốc và visa Hong Kong',
    'Vé máy bay khứ hồi Hải Phòng – Quảng Châu (23 kg ký gửi + 5 kg xách tay)',
    'Xe ô tô đời mới theo chương trình',
    'Vé tham quan 01 lần theo chương trình',
    'Các bữa ăn theo chương trình',
    'Khách sạn 4 sao, 2 người/phòng',
    'Hướng dẫn viên từ Việt Nam và hướng dẫn viên bản địa',
    'Bảo hiểm du lịch, mũ du lịch, 1 chai nước/người/ngày',
    'Hóa đơn VAT',
  ],
  excludes: [
    'Phụ thu phòng đơn 4.000.000đ/khách/tour',
    'Chi phí cá nhân ngoài chương trình',
    'Lệ phí làm hộ chiếu',
    'Tip bắt buộc cho hướng dẫn viên, lái xe địa phương: 5 USD/khách/ngày (25 USD/5 ngày)',
  ],
  childPolicy: CHINA_CHILD_POLICY,
  notes: [
    'Có 4 điểm mua sắm (nhà thuốc, thủ công mỹ nghệ, miễn thuế, đá quý hoặc tương đương). Bỏ qua: nộp 150 tệ/điểm cho trưởng đoàn',
    'Khách đã từng đến Hong Kong cần gửi scan visa Hong Kong cũ',
    'Giá có thể thay đổi khi hãng bay tăng thuế, phụ phí nhiên liệu',
    'Không nhận khách mang thai từ 5 tháng trở lên',
    ...CHINA_GROUP_VISA_NOTES,
  ],
  cancellationPolicy: [
    'Báo hoãn, hủy sau khi đặt cọc: mất tiền cọc',
    'Sau khi ký hợp đồng và trước 23 ngày so với ngày khởi hành: phí hủy 50% cho số khách giảm',
    'Trong vòng 4 – 22 ngày trước khởi hành: phí hủy 75%',
    'Trong vòng 3 ngày trước khởi hành: phí hủy 100%',
    'Thời gian tính theo ngày làm việc, không tính chủ nhật, lễ Tết',
  ],
  priceOptions: [],
  gallery: [
    { src: '/images/tour-ghep/hong-kong-quang-chau-tham-quyen/01.webp', alt: 'Cảng Victoria và thuyền buồm đỏ ở Hong Kong' },
    { src: '/images/tour-ghep/hong-kong-quang-chau-tham-quyen/02.webp', alt: 'Đường chân trời Thâm Quyến' },
    { src: '/images/tour-ghep/hong-kong-quang-chau-tham-quyen/03.webp', alt: 'Phố đi bộ Bắc Kinh, Quảng Châu' },
  ],
  departures: [
    ...dates(['2027-01-12'], { priceAdult: 15_990_000, priceChild: 15_490_000, priceInfant: 7_990_000 }),
    ...dates(['2027-02-09'], {
      priceAdult: 17_990_000,
      priceChild: 17_490_000,
      priceInfant: 8_990_000,
      note: 'Mùng 4 Tết: đêm 2 ngủ tại Thâm Quyến, đêm 3 ngủ tại Hong Kong',
    }),
    ...dates(['2027-02-23', '2027-03-09'], { priceAdult: 15_990_000, priceChild: 15_490_000, priceInfant: 7_990_000 }),
  ],
  internalNote: 'Nguồn: tour-hong-kong.docx. Ảnh có watermark "RIBA" không dùng. Phần cuối file là mẫu hồ sơ visa Hong Kong, không đưa lên web.',
  sourceRef: 'tour-hong-kong.docx',
  isFeatured: true,
  position: 10,
  status: 'PUBLISHED',
}
