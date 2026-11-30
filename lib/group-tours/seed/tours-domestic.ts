import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * Tour ghép trong nước sent on 2026-11-30: prices from the posters (and, for
 * Phú Quốc, the "giá khách lẻ" column of the land price list), itineraries
 * from the Word/PDF programmes. Hà Giang 2N3Đ and Sapa depart daily, the
 * others weekly (user, 30/11). Where a source says nothing, the text stays
 * general and the price is "Liên hệ báo giá". Supplier names and partner
 * prices are never stored in public fields.
 */

const ID = (n: number) => `a7910000-0000-4000-8000-${String(n).padStart(12, '0')}`

const TIP_NOTE = 'Tiền tip cho lái xe, hướng dẫn viên tùy tâm, thường từ 50.000đ/khách/ngày; khách nước ngoài 3 USD/khách/ngày'
const ID_NOTE = 'Mang theo CCCD hoặc hộ chiếu; trẻ dưới 14 tuổi mang giấy khai sinh'
const ORDER_NOTE = 'Hướng dẫn viên có thể đổi thứ tự điểm tham quan theo thời tiết, thực tế nhưng đủ điểm trong chương trình'
const FUEL_NOTE = 'Giá tour có thể thay đổi theo giá nhiên liệu tại thời điểm khởi hành'
const CANCEL_GENERIC = ['Điều kiện hoàn, hủy theo hợp đồng ký khi đặt tour; tư vấn viên gửi chi tiết khi giữ chỗ.']

// Sapa ---------------------------------------------------------------------------

export const sapa3n3d: GroupTour = {
  id: ID(1),
  market: 'DOMESTIC',
  slug: 'sapa-moana-fansipan-ban-cat-cat-3n3d',
  name: 'Sapa – Moana – Fansipan – bản Cát Cát 3N3Đ',
  route: 'Hải Phòng – Sapa – Cát Cát – Moana – Hàm Rồng – Hải Phòng',
  summary:
    'Khởi hành hàng ngày, kể cả khi chỉ có 1 khách. Xe giường nằm cabin đôi khứ hồi từ Hải Phòng, khách sạn 3 sao, bản Cát Cát, Moana, núi Hàm Rồng; bữa tối lẩu cá tầm, lẩu thập cẩm.',
  durationDays: 3,
  durationNights: 3,
  departureCities: ['Hải Phòng'],
  region: 'Miền Bắc',
  countries: ['Sapa'],
  destinations: ['Sapa', 'Bản Cát Cát', 'Moana Sapa', 'Núi Hàm Rồng', 'Fansipan'],
  themes: ['Núi rừng Tây Bắc', 'Xe giường nằm', 'Khởi hành hàng ngày'],
  transportModes: ['BUS'],
  transportLegs: [],
  transportNote:
    'Xe giường nằm cabin đôi khứ hồi Hải Phòng – Sapa, điều hòa 2 chiều. Có mặt bến xe Vĩnh Niệm 21:15, xe chạy 21:30. Ưu tiên xe cabin VIP khi đặt sớm.',
  hotelStarsMin: 3,
  hotelStarsMax: 3,
  hotelNote: 'Khách sạn 3 sao tại Sapa, 2 – 3 khách/phòng. Nhận phòng từ 12:00 (sớm hơn nếu còn phòng), trả phòng 11:00. Muốn nâng hạng khách sạn vui lòng báo trước.',
  groupSizeNote: 'Khởi hành kể cả khi chỉ có 1 khách',
  singleSupplementNote: 'Đi một mình nằm cabin đơn: phụ thu 400.000đ/2 chiều.',
  highlights: [
    'Khởi hành hàng ngày, kể cả khi chỉ có 1 khách',
    'Xe giường nằm cabin đôi khứ hồi từ Hải Phòng',
    'Bản Cát Cát, thác Tiên Sa và show văn nghệ dân tộc',
    'Check-in Moana: cổng trời Bali, hồ vô cực, bàn tay vàng',
    'Núi Hàm Rồng và nhà thờ Đá Sapa',
    'Bữa tối lẩu cá tầm, lẩu thập cẩm',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hải Phòng – Sapa – Cát Cát – Moana',
      meals: 'Sáng, trưa, tối',
      description:
        'Đêm trước: 21:15 có mặt bến xe Vĩnh Niệm, 21:30 xe giường nằm đi Sapa.\n04:30 – 05:30 tới Sapa, nghỉ trên xe đến sáng hoặc nhận phòng sớm nếu khách sạn còn phòng (dịp lễ, Tết gửi đồ tại lễ tân).\n07:00 ăn sáng, đi bộ thăm bản Cát Cát của người H\'mông, thác Tiên Sa, xem văn nghệ truyền thống tại nhà máy thủy điện cũ.\nĂn trưa, nhận phòng nghỉ ngơi.\nChiều: check-in Moana, view dãy Hoàng Liên Sơn với cổng trời Bali, tượng cô gái Moana, hồ vô cực, bàn tay vàng, xích đu.\n18:00 ăn tối, tự do dạo nhà thờ Đá, chợ tình tối thứ 7.',
      overnight: 'Khách sạn 3 sao tại Sapa',
    },
    {
      day: 2,
      title: 'Sapa – Fansipan – núi Hàm Rồng',
      meals: 'Sáng, trưa, tối',
      description:
        'Ăn sáng, 08:00 hướng dẫn viên đưa ra ga cáp treo Fansipan (vé cáp treo tự túc): Bích Vân Thiền Tự, con đường La Hán, Kim Sơn Bảo Thắng Tự, chinh phục đỉnh 3.143 m.\nVề thị trấn ăn trưa. Chiều thăm núi Hàm Rồng.\n18:00 ăn tối, tự do, có thể tắm lá thuốc người Dao đỏ (tự túc).',
      overnight: 'Khách sạn 3 sao tại Sapa',
    },
    {
      day: 3,
      title: 'Sapa – Hải Phòng',
      meals: 'Sáng, trưa',
      description:
        'Ăn sáng, tự do mua sắm. Gợi ý (tự túc): thung lũng Mường Hoa, vườn cẩm tú cầu, tu viện cổ Tả Phìn, Swing Sapa.\n10:30 trả phòng, ăn trưa. 12:00 lên xe về Hải Phòng, tới nơi buổi tối.',
    },
  ],
  includes: [
    'Xe giường nằm cabin đôi khứ hồi Hải Phòng – Sapa, điều hòa 2 chiều',
    'Khách sạn 3 sao, 2 – 3 khách/phòng',
    '3 bữa sáng và 5 bữa chính theo chương trình',
    'Vé tham quan Cát Cát, Hàm Rồng, Moana (1 lượt)',
    'Hướng dẫn viên địa phương',
    'Bảo hiểm du lịch suốt tuyến 120.000.000đ/khách',
  ],
  excludes: [
    'Thuế VAT 8%',
    'Vé cáp treo Fansipan và tàu hỏa leo núi Mường Hoa',
    'Đồ uống trong bữa ăn, chi phí cá nhân',
    'Phụ thu khách quốc tịch nước ngoài 350.000đ/khách',
  ],
  childPolicy: ['1 – 4 tuổi: miễn phí, không chiếm ghế trên xe, bố mẹ tự lo chi phí phát sinh', '5 – 9 tuổi: 75% giá người lớn', 'Từ 10 tuổi: 100% giá người lớn'],
  notes: ['Giá không áp dụng dịp lễ, Tết; dịp lễ, Tết phụ thu 30% giá tour/khách', FUEL_NOTE, ID_NOTE],
  cancellationPolicy: CANCEL_GENERIC,
  priceOptions: [],
  gallery: [
    { src: '/images/hero/sapa-terraces.jpg', alt: 'Ruộng bậc thang Sapa' },
    { src: '/images/combo/sapa-village.jpg', alt: 'Bản làng ở Sapa' },
    { src: '/images/combo/sapa-homestay.jpg', alt: 'Nghỉ dưỡng giữa núi rừng Sapa' },
  ],
  departures: [],
  recurrence: {
    pattern: 'DAILY',
    weekdays: [],
    priceAdult: 4_350_000,
    priceChildNote: '75% giá người lớn (5 – 9 tuổi)',
    priceInfantNote: 'Miễn phí (1 – 4 tuổi, không chiếm ghế)',
    note: 'Không áp dụng dịp lễ, Tết (phụ thu 30%)',
  },
  internalNote:
    'Nguồn: poster Sapa 3N3Đ (giá 4.350.000đ) + Sapa_3N3D.docx. Ảnh trong file quá nhỏ (295 px) và có chữ, nên dùng ảnh Sapa sẵn có; nên bổ sung ảnh thật của tour.',
  sourceRef: 'Sapa_3N3D.docx + poster',
  isFeatured: true,
  position: 1,
  status: 'PUBLISHED',
}

export const sapa2n2d: GroupTour = {
  id: ID(2),
  market: 'DOMESTIC',
  slug: 'hai-phong-sapa-ban-cat-cat-fansipan-2n2d',
  name: 'Hải Phòng – Sapa – bản Cát Cát – Fansipan 2N2Đ',
  route: 'Hải Phòng – Sapa – Cát Cát – Fansipan – Hải Phòng',
  summary: 'Tour ngắn ngày khởi hành hàng ngày bằng xe giường nằm từ Hải Phòng: bản Cát Cát, thác Tiên Sa, nhà thờ Đá và chinh phục Fansipan, khách sạn 3 sao.',
  durationDays: 2,
  durationNights: 2,
  departureCities: ['Hải Phòng'],
  region: 'Miền Bắc',
  countries: ['Sapa'],
  destinations: ['Sapa', 'Bản Cát Cát', 'Fansipan'],
  themes: ['Núi rừng Tây Bắc', 'Xe giường nằm', 'Khởi hành hàng ngày'],
  transportModes: ['BUS'],
  transportLegs: [],
  transportNote: 'Xe giường nằm điều hòa 2 chiều từ Hải Phòng, đón tại bến xe Vĩnh Niệm lúc 21:00. Muốn đổi giờ về (theo giờ bay...) vui lòng báo khi đặt tour.',
  hotelStarsMin: 3,
  hotelStarsMax: 3,
  hotelNote: 'Khách sạn 3 sao, 2 – 3 khách/phòng. Nhận phòng từ 12:00, trả phòng 11:00.',
  highlights: ['Khởi hành hàng ngày từ Hải Phòng', 'Bản Cát Cát, thác Tiên Sa, văn nghệ dân tộc', 'Chinh phục đỉnh Fansipan 3.143 m', 'Nhà thờ Đá và chợ tình Sapa'],
  itinerary: [
    {
      day: 1,
      title: 'Hải Phòng – Sapa – bản Cát Cát',
      meals: 'Trưa, tối',
      description:
        'Đêm trước: 21:00 xe đón tại bến xe Vĩnh Niệm, ngủ đêm trên xe.\n04:00 tới Sapa, nghỉ tại homestay. 06:30 về khách sạn ăn sáng, tự do dạo thị trấn (nhận phòng 12:00, sớm hơn nếu còn phòng).\n11:30 ăn trưa. Chiều đi bộ thăm bản Cát Cát, thác Tiên Sa, xem văn nghệ truyền thống.\n18:00 ăn tối, tự do dạo nhà thờ Đá, chợ tình tối thứ 7.',
      overnight: 'Khách sạn 3 sao tại Sapa',
    },
    {
      day: 2,
      title: 'Sapa – Fansipan – Hải Phòng',
      meals: 'Sáng, trưa',
      description:
        'Ăn sáng, 08:00 đi ga cáp treo Fansipan (vé tự túc): Bích Vân Thiền Tự, con đường La Hán, Kim Sơn Bảo Thắng Tự, đỉnh 3.143 m.\n10:30 trả phòng, ăn trưa. 12:00 lên xe về Hải Phòng, khoảng 20:00 tới nơi.',
    },
  ],
  includes: [
    'Xe giường nằm điều hòa 2 chiều từ Hải Phòng',
    'Khách sạn 3 sao, 2 – 3 khách/phòng',
    'Các bữa ăn theo chương trình',
    'Vé tham quan bản Cát Cát',
    'Hướng dẫn viên địa phương',
    'Bảo hiểm du lịch suốt tuyến',
  ],
  excludes: ['Thuế VAT 10%', 'Vé cáp treo Fansipan 2 chiều', 'Vé tàu điện Mường Hoa 2 chiều', 'Đồ uống trong bữa ăn, chi phí cá nhân'],
  childPolicy: [
    '1 – 4 tuổi: miễn phí, không chiếm ghế trên xe, bố mẹ tự lo chi phí phát sinh',
    '5 – dưới 7 tuổi: 50%, ngủ cùng bố mẹ, không thêm giường',
    '7 – 9 tuổi: 75% giá người lớn',
    'Từ 9 tuổi: 100% giá người lớn',
  ],
  notes: [FUEL_NOTE, ID_NOTE],
  cancellationPolicy: CANCEL_GENERIC,
  priceOptions: [],
  gallery: [
    { src: '/images/combo/sapa-village.jpg', alt: 'Bản làng ở Sapa' },
    { src: '/images/hero/sapa-terraces.jpg', alt: 'Ruộng bậc thang Sapa' },
  ],
  departures: [],
  recurrence: {
    pattern: 'DAILY',
    weekdays: [],
    priceChildNote: '50% – 75% tùy tuổi',
    priceInfantNote: 'Miễn phí (1 – 4 tuổi, không chiếm ghế)',
  },
  internalNote:
    'Nguồn: SAPA_2N2D.docx, không có poster nên chưa có giá (web hiện Liên hệ báo giá). File ghi bảo hiểm 20.000.000đ/khách (khác tour 3N3Đ 120 triệu), web ghi chung "bảo hiểm du lịch". Nhập giá vào mục Lịch lặp khi có.',
  sourceRef: 'SAPA_2N2D.docx',
  isFeatured: false,
  position: 2,
  status: 'PUBLISHED',
}

// Hà Giang -----------------------------------------------------------------------

const HA_GIANG_GALLERY = [
  { src: '/images/tour-ghep/ha-giang/01.webp', alt: 'Cột cờ Lũng Cú giữa núi đồi Hà Giang' },
  { src: '/images/tour-ghep/ha-giang/02.webp', alt: 'Dinh thự họ Vương (nhà Vua Mèo) ở Sà Phìn' },
  { src: '/images/tour-ghep/ha-giang/03.webp', alt: 'Đèo núi và hoa trên cao nguyên đá Hà Giang' },
  { src: '/images/tour-ghep/ha-giang/04.webp', alt: 'Cung đường uốn lượn trên cao nguyên đá Đồng Văn' },
]

export const haGiang2n3d: GroupTour = {
  id: ID(3),
  market: 'DOMESTIC',
  slug: 'ha-giang-dong-van-lo-lo-chai-song-nho-que-2n3d',
  name: 'Hà Giang: cao nguyên đá Đồng Văn – Lô Lô Chải – sông Nho Quế 2N3Đ',
  route: 'Hải Phòng – TP Hà Giang – Quản Bạ – Đồng Văn – Lũng Cú – Mã Pí Lèng – Hải Phòng',
  summary:
    'Khởi hành hàng ngày bằng xe giường nằm cabin đơn, 1 đêm khách sạn tại Đồng Văn. Cột cờ Lũng Cú, làng Lô Lô Chải, dinh Vua Mèo, đèo Mã Pí Lèng, sông Nho Quế – hẻm Tu Sản, hoa tam giác mạch theo mùa.',
  durationDays: 2,
  durationNights: 3,
  departureCities: ['Hải Phòng'],
  region: 'Miền Bắc',
  countries: ['Hà Giang'],
  destinations: ['Đồng Văn', 'Lũng Cú', 'Lô Lô Chải', 'Mã Pí Lèng', 'Sông Nho Quế', 'Quản Bạ'],
  themes: ['Núi rừng Tây Bắc', 'Xe giường nằm', 'Khởi hành hàng ngày', 'Mùa hoa'],
  transportModes: ['BUS'],
  transportLegs: [],
  transportNote:
    'Xe giường nằm cabin đơn khứ hồi Hải Phòng – TP Hà Giang (có mặt bến xe Vĩnh Niệm 18:00, xe chạy 18:30); từ TP Hà Giang đi xe ô tô tour 7 – 29 chỗ. Về tới Hải Phòng khoảng 04:30 – 05:00.',
  hotelNote: '1 đêm khách sạn tại Đồng Văn, 2 người/phòng (có hạng 3 – 4 người/phòng). Sáng đầu tiên nghỉ tạm tại TP Hà Giang (phòng khép kín hoặc dorm, nam nữ riêng).',
  singleSupplementNote: 'Phụ thu phòng đơn khi đi một mình không ghép được phòng hoặc muốn ngủ riêng.',
  highlights: [
    'Khởi hành hàng ngày, xe giường nằm cabin đơn',
    'Cột cờ Lũng Cú và làng Lô Lô Chải nơi cực Bắc',
    'Phố cổ Đồng Văn, chợ phiên vùng cao',
    'Đèo Mã Pí Lèng, sông Nho Quế – hẻm Tu Sản',
    'Dinh thự Vua Mèo, làng văn hóa Lũng Cẩm',
    'Chụp ảnh hoa tam giác mạch (theo mùa)',
  ],
  itinerary: [
    {
      day: 1,
      title: 'TP Hà Giang – Quản Bạ – Lũng Cú – Đồng Văn',
      meals: 'Trưa, tối',
      description:
        'Đêm trước: 18:00 có mặt bến xe Vĩnh Niệm, 18:30 xe giường nằm đi Hà Giang.\n04:30 tới TP Hà Giang, nhận phòng nghỉ tạm, vệ sinh cá nhân.\n07:00 ăn sáng, xe du lịch đưa đoàn vào cao nguyên đá: dốc Bắc Sum, cổng trời Quản Bạ, núi Đôi Cô Tiên, cây nghiến cô đơn, dốc Thẩm Mã. Ăn trưa tại Phố Cáo.\nChiều: dốc Chín Khoanh, làng văn hóa Lũng Cẩm (nhà của Pao), dinh thự nhà Vương, cột cờ Lũng Cú, làng Lô Lô Chải.\nTối ăn lẩu gà đen, tự do dạo phố cổ Đồng Văn.',
      overnight: 'Khách sạn tại Đồng Văn',
    },
    {
      day: 2,
      title: 'Đồng Văn – Mã Pí Lèng – sông Nho Quế – TP Hà Giang',
      meals: 'Sáng, trưa, tối',
      description:
        'Ăn sáng bánh cuốn Đồng Văn, dạo phố cổ, chợ phiên Đồng Văn.\nĐèo Mã Pí Lèng, du thuyền sông Nho Quế – hẻm Tu Sản (vé thuyền và xe đưa đón 250.000đ/khách, tự túc). Ăn trưa tại Mèo Vạc.\nChiều về TP Hà Giang theo cung Mèo Vạc – Mậu Duệ – Yên Minh, check-in cua chữ M Sủng Trái.\n18:00 ăn tối, 19:00 xe giường nằm đón về Hà Nội, Hải Dương, Hải Phòng.',
    },
    {
      day: 3,
      title: 'Đêm trên xe – về Hải Phòng',
      description: 'Nghỉ đêm trên xe, khoảng 04:30 – 05:00 về tới Hải Phòng. Kết thúc chương trình.',
    },
  ],
  includes: [
    'Xe giường nằm cabin đơn khứ hồi Hải Phòng – TP Hà Giang, xe ô tô tour từ TP Hà Giang',
    '1 đêm khách sạn tại Đồng Văn, 2 người/phòng',
    '4 bữa chính, 2 bữa sáng theo chương trình',
    'Vé tham quan các điểm trong chương trình (trừ các điểm chụp hoa của người dân trồng)',
    'Hướng dẫn viên chuyên tuyến',
    'Bảo hiểm du lịch 120.000.000đ/người/chuyến',
    'Nước uống 1 chai 500 ml/người/ngày',
  ],
  excludes: [
    'Hóa đơn VAT (không bắt buộc)',
    'Vé thuyền sông Nho Quế và xe đưa đón bến thuyền: 250.000đ/khách',
    'Xe điện hoặc xe ôm tại cột cờ Lũng Cú',
    'Phụ thu khách quốc tịch nước ngoài 350.000đ/khách (thủ tục vùng biên)',
    'Đồ uống, chi phí cá nhân',
    TIP_NOTE,
  ],
  childPolicy: [
    '1 – 4 tuổi: miễn phí, không chiếm chỗ trên xe; 2 người lớn kèm 1 trẻ miễn phí, trẻ thứ 2 tính 75%',
    '1 người lớn đi cùng 1 trẻ 1 – 4 tuổi: trẻ mua 50% (có ghế riêng, nửa suất ăn)',
    '5 – 9 tuổi: 75% giá tour (suất ăn và ghế riêng)',
    'Từ 10 tuổi: tính như người lớn',
  ],
  notes: ['Giá vé thắng cảnh tăng sau thời điểm đặt tour (nếu có) khách bù phần chênh lệch', FUEL_NOTE, ORDER_NOTE, ID_NOTE],
  cancellationPolicy: CANCEL_GENERIC,
  priceOptions: [],
  gallery: HA_GIANG_GALLERY,
  departures: [],
  recurrence: {
    pattern: 'DAILY',
    weekdays: [],
    priceAdult: 3_390_000,
    priceChildNote: '75% giá người lớn (5 – 9 tuổi)',
    priceInfantNote: 'Miễn phí (1 – 4 tuổi, không chiếm chỗ)',
  },
  internalNote:
    'Nguồn: poster Hà Giang 2N3Đ (3.390.000đ, khởi hành hàng ngày, cabin đơn) + Ha_Giang_2N3D.docx. Ảnh trong file nhỏ (khoảng 450 px), nhiều ảnh ghép có chữ đã loại; nên bổ sung ảnh lớn hơn.',
  sourceRef: 'Ha_Giang_2N3D.docx + poster',
  isFeatured: true,
  position: 3,
  status: 'PUBLISHED',
}

export const haiPhongHaGiang3n2d: GroupTour = {
  id: ID(4),
  market: 'DOMESTIC',
  slug: 'hai-phong-ha-giang-mua-hoa-tam-giac-mach-3n2d',
  name: 'Hải Phòng – Hà Giang mùa hoa tam giác mạch 3N2Đ',
  route: 'Hải Phòng – Km0 Hà Giang – Quản Bạ – Đồng Văn – Lũng Cú – Mã Pí Lèng – Yên Minh – Hải Phòng',
  summary:
    'Đi ô tô từ Hải Phòng, khởi hành thứ 6 hàng tuần, khách sạn 2 sao. Cột cờ Lũng Cú, Lô Lô Chải, đèo Mã Pí Lèng, sông Nho Quế, nhà của Pao và chợ phiên Yên Minh sáng chủ nhật.',
  durationDays: 3,
  durationNights: 2,
  departureCities: ['Hải Phòng'],
  region: 'Miền Bắc',
  countries: ['Hà Giang'],
  destinations: ['Đồng Văn', 'Lũng Cú', 'Lô Lô Chải', 'Mã Pí Lèng', 'Sông Nho Quế', 'Yên Minh'],
  themes: ['Núi rừng Tây Bắc', 'Mùa hoa', 'Cuối tuần'],
  transportModes: ['BUS'],
  transportLegs: [],
  transportNote: 'Xe ô tô du lịch đón tại điểm hẹn ở Hải Phòng lúc 04:00, đi cao tốc Hải Phòng – Hà Nội – Tuyên Quang – Hà Giang; về tới Hải Phòng khoảng 20:30 – 21:00 ngày 3.',
  hotelStarsMin: 2,
  hotelStarsMax: 2,
  hotelNote: '2 đêm khách sạn hoặc homestay (Đồng Văn, Yên Minh), 2 người/phòng, lẻ ghép ngủ 3.',
  groupSizeNote: 'Khởi hành khi có từ 2 khách',
  singleSupplementNote: 'Phụ thu phòng đơn khi đi một mình không ghép được phòng hoặc muốn ngủ riêng.',
  highlights: [
    'Khởi hành thứ 6 hàng tuần, chỉ cần 2 khách',
    'Mùa hoa tam giác mạch trên cao nguyên đá',
    'Cột cờ Lũng Cú, làng Lô Lô Chải, Phố Cáo',
    'Đèo Mã Pí Lèng và du thuyền sông Nho Quế',
    'Nhà của Pao, dinh Vua Mèo',
    'Chợ phiên Yên Minh sáng chủ nhật',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hải Phòng – Km0 Hà Giang – Quản Bạ – Đồng Văn',
      meals: 'Trưa, tối',
      description:
        '04:00 xe đón tại Hải Phòng, đi cao tốc lên Hà Giang, dừng ăn sáng tự túc.\n11:00 check-in cột mốc Km0, ăn trưa tại thành phố.\n13:00 dốc Bắc Sum, cổng trời Quản Bạ, núi Đôi Cô Tiên; rừng thông Yên Minh, dốc Thẩm Mã, dinh Vua Mèo tại Sà Phìn.\n17:30 – 18:00 tới Đồng Văn nhận phòng. 19:00 ăn tối (lẩu gà đen hoặc lợn bản, rau cải mèo), tự do dạo phố cổ.',
      overnight: 'Khách sạn/homestay tại Đồng Văn',
    },
    {
      day: 2,
      title: 'Mã Pí Lèng – sông Nho Quế – Lũng Cú – Yên Minh',
      meals: 'Sáng, trưa, tối',
      description:
        '06:30 ăn sáng bánh cuốn. 07:30 đèo Mã Pí Lèng, ngắm hẻm Tu Sản.\n08:30 xuống bến thuyền (đi bộ 200 – 500 m), du thuyền sông Nho Quế (vé thuyền và xe trung chuyển tự túc).\n11:30 về Đồng Văn ăn trưa, trả phòng. 13:00 cột cờ Lũng Cú, 14:30 làng Lô Lô Chải, 15:30 Phố Cáo, 16:00 nhà của Pao ở Sủng Là.\n18:30 tới Yên Minh nhận phòng, ăn tối.',
      overnight: 'Khách sạn tại Yên Minh',
    },
    {
      day: 3,
      title: 'Yên Minh – TP Hà Giang – Hải Phòng',
      meals: 'Sáng, trưa',
      description:
        'Ăn sáng, xem chợ phiên Yên Minh (sáng chủ nhật). 07:30 về TP Hà Giang, mua đặc sản mật ong bạc hà, trà shan tuyết.\n11:00 ăn trưa. 12:30 xe về Hải Phòng, khoảng 20:30 – 21:00 tới điểm đón ban đầu.',
    },
  ],
  includes: [
    'Xe ô tô du lịch đưa đón theo chương trình',
    '2 đêm nghỉ 2 người/phòng (lẻ ghép ngủ 3)',
    '5 bữa chính 150.000đ/người/bữa và 2 bữa sáng',
    'Vé tham quan các điểm trong chương trình',
    'Hướng dẫn viên suốt tuyến',
    'Bảo hiểm du lịch 120.000.000đ/người',
    'Nước uống 1 chai/người/ngày',
  ],
  excludes: [
    'Hóa đơn VAT (không bắt buộc)',
    'Vé thuyền sông Nho Quế và xe xuống bến thuyền: 250.000đ/khách',
    'Xe điện hoặc xe ôm tại cột cờ Lũng Cú',
    'Vé vào các điểm chụp hoa của người dân',
    'Phụ thu khách quốc tịch nước ngoài 350.000đ/khách',
    'Đồ uống, chi phí cá nhân',
    TIP_NOTE,
  ],
  childPolicy: [
    '1 – 4 tuổi: miễn phí, không chiếm chỗ (muốn có ghế: 150.000đ/ngày); 2 người lớn kèm 1 trẻ miễn phí, trẻ thứ 2 tính 75%',
    '1 người lớn đi cùng 1 trẻ nhỏ: trẻ mua 50% giá tour (ghế riêng, nửa suất ăn)',
    '5 – 9 tuổi: 75% giá tour, suất ăn và ghế riêng, ngủ cùng người lớn',
    'Từ 10 tuổi: tính như người lớn',
  ],
  notes: [FUEL_NOTE, ORDER_NOTE, ID_NOTE],
  cancellationPolicy: CANCEL_GENERIC,
  priceOptions: [],
  gallery: [HA_GIANG_GALLERY[2], HA_GIANG_GALLERY[0], HA_GIANG_GALLERY[1], HA_GIANG_GALLERY[3]],
  departures: [{ departureDate: '2027-01-01', returnDate: '2027-01-03', priceAdult: 3_450_000, priceChildNote: '75% giá người lớn (5 – 9 tuổi)', status: 'OPEN', note: 'Tết Dương lịch' }],
  recurrence: {
    pattern: 'WEEKLY',
    weekdays: [5],
    priceAdult: 3_150_000,
    priceChildNote: '75% giá người lớn (5 – 9 tuổi)',
    priceInfantNote: 'Miễn phí (1 – 4 tuổi, không chiếm chỗ)',
  },
  internalNote:
    'Nguồn: poster HP – Hà Giang (3.150.000đ, thứ 6 hàng tuần, KS 2 sao), poster Tết Dương lịch 01 – 03/01/2027 (3.450.000đ, KS 2 sao) + HP_Ha_Giang_3N2D.docx.',
  sourceRef: 'HP_Ha_Giang_3N2D.docx + 2 poster',
  isFeatured: true,
  position: 4,
  status: 'PUBLISHED',
}

// Cao Bằng – Ba Bể ---------------------------------------------------------------

export const caoBangBaBe: GroupTour = {
  id: ID(5),
  market: 'DOMESTIC',
  slug: 'cao-bang-thac-ban-gioc-pac-bo-ho-ba-be-3n2d',
  name: 'Cao Bằng: thác Bản Giốc – Pác Bó – hồ Ba Bể 3N2Đ',
  route: 'Hải Phòng – Cao Bằng – Bản Giốc – Ngườm Ngao – Pác Bó – Ba Bể – Hải Phòng',
  summary:
    'Khởi hành thứ 6 hàng tuần từ Hải Phòng bằng ô tô: thác Bản Giốc, động Ngườm Ngao, làng đá Khuổi Ky, khu di tích Pác Bó và du thuyền hồ Ba Bể.',
  durationDays: 3,
  durationNights: 2,
  departureCities: ['Hải Phòng'],
  region: 'Miền Bắc',
  countries: ['Cao Bằng', 'Ba Bể'],
  destinations: ['Thác Bản Giốc', 'Động Ngườm Ngao', 'Pác Bó', 'Hồ Ba Bể', 'Non nước Cao Bằng'],
  themes: ['Núi rừng Đông Bắc', 'Cuối tuần', 'Di tích lịch sử'],
  transportModes: ['BUS'],
  transportLegs: [],
  transportNote: 'Xe ô tô 7 – 45 chỗ (tùy số khách) đón tại Hải Phòng lúc 04:00, đi cao tốc Hà Nội – Lạng Sơn – Cao Bằng; về Hải Phòng khoảng 18:00 ngày 3. Dừng sân bay Nội Bài cần báo trước (phụ thu 200.000đ/nhóm).',
  hotelNote: 'Khách sạn tại TP Cao Bằng và nghỉ ven hồ Ba Bể, 2 người/phòng (lẻ ghép ngủ 3). Tư vấn viên báo hạng phòng cụ thể khi đặt.',
  singleSupplementNote: 'Phụ thu phòng đơn khi đi một mình không ghép được phòng hoặc muốn ngủ riêng.',
  highlights: [
    'Thác Bản Giốc hùng vĩ trên đường biên giới',
    'Động Ngườm Ngao và làng đá Khuổi Ky 400 năm tuổi',
    'Công viên địa chất toàn cầu Non nước Cao Bằng',
    'Khu di tích Pác Bó, suối Lê Nin, cột mốc số 0 đường Hồ Chí Minh',
    'Du thuyền hồ Ba Bể: Ao Tiên, đền An Mạ, đảo Bà Góa',
    'Văn hóa người Tày, Nùng',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hải Phòng – Cao Bằng – thác Bản Giốc – Ngườm Ngao',
      meals: 'Trưa, tối',
      description:
        '04:00 xe và hướng dẫn viên đón tại Hải Phòng đi Cao Bằng, dừng ăn sáng tự túc, qua đèo Bông Lau.\nĂn trưa tại Quảng Uyên, vào Công viên địa chất toàn cầu Non nước Cao Bằng, ngắm đèo Mã Phục.\n14:00 động Ngườm Ngao, làng đá Khuổi Ky, thác Bản Giốc.\n18:00 về TP Cao Bằng ăn tối, nhận phòng, tự do dạo phố.',
      overnight: 'Khách sạn tại TP Cao Bằng',
    },
    {
      day: 2,
      title: 'Cao Bằng – Pác Bó – hồ Ba Bể',
      meals: 'Sáng, trưa, tối',
      description:
        '06:30 ăn sáng, trả phòng. 08:30 khu di tích Pác Bó: suối Lê Nin, núi Các Mác, hang Cốc Bó, cột mốc số 0 đường Hồ Chí Minh; ghé khu mộ anh Kim Đồng.\n11:30 ăn trưa, đi Ba Bể, ghé làng rèn dao Phúc Sen, qua các đèo Tài Hồ Sìn, Khau Khang, Cao Bắc.\n16:30 tới bản Pác Ngòi ven hồ nhận phòng. 18:00 ăn tối; tối có thể giao lưu văn nghệ, nghe hát Then (tự túc).',
      overnight: 'Nghỉ ven hồ Ba Bể (bản Pác Ngòi)',
    },
    {
      day: 3,
      title: 'Hồ Ba Bể – Hải Phòng',
      meals: 'Sáng, trưa',
      description:
        '07:00 ăn sáng. 08:00 đi thuyền trên hồ Ba Bể: Ao Tiên, đền An Mạ, đảo Bà Góa.\n11:30 ăn trưa, trả phòng, lên xe về Hải Phòng. Khoảng 18:00 tới nơi.',
    },
  ],
  includes: [
    'Xe ô tô 7 – 45 chỗ theo chương trình',
    '2 đêm nghỉ, 2 người/phòng (lẻ ghép ngủ 3)',
    '5 bữa chính và 2 bữa sáng theo chương trình',
    'Thuyền tham quan hồ Ba Bể',
    'Vé tham quan các điểm trong chương trình',
    'Hướng dẫn viên suốt tuyến',
    'Bảo hiểm du lịch',
    'Nước uống 1 chai 500 ml/người/ngày',
  ],
  excludes: [
    'Hóa đơn VAT (báo trước khi đặt nếu cần)',
    'Xe điện tại Pác Bó',
    'Chi phí đi bộ sát thác Bản Giốc (nếu muốn)',
    'Phụ thu khách quốc tịch nước ngoài 50.000đ/khách tại Bản Giốc',
    'Đồ uống, chi phí cá nhân',
    TIP_NOTE,
  ],
  childPolicy: [
    '1 – 4 tuổi: miễn phí dịch vụ, bố mẹ tự lo chi phí phát sinh; có thể thu phí ghế ngồi trên xe theo quy định',
    '5 – 9 tuổi: 75% giá tour (suất ăn, vé, ghế ngồi riêng; ngủ chung giường bố mẹ)',
    'Từ 10 tuổi: tính như người lớn',
    'Trẻ cao vượt quy định vé trẻ em tại điểm tham quan: bù phần chênh lệch vé trực tiếp',
  ],
  notes: [ORDER_NOTE, ID_NOTE, 'Đoàn từ 10 khách trở xuống hoặc đi xe 4 – 16 chỗ, lái xe có thể kiêm hướng dẫn', FUEL_NOTE],
  cancellationPolicy: CANCEL_GENERIC,
  priceOptions: [],
  gallery: [{ src: '/images/tour-ghep/cao-bang/01.webp', alt: 'Thuyền trên hồ Ba Bể giữa núi rừng' }],
  departures: [],
  recurrence: {
    pattern: 'WEEKLY',
    weekdays: [5],
    priceAdult: 3_250_000,
    priceChildNote: '75% giá người lớn (5 – 9 tuổi)',
    priceInfantNote: 'Miễn phí dịch vụ (1 – 4 tuổi)',
  },
  internalNote:
    'Nguồn: poster Cao Bằng – Ba Bể (3.250.000đ, thứ 6 hàng tuần) + Cao_Bang_Ba_Be_3N2D.pdf. Hành trình lấy theo PDF (theo yêu cầu 30/11). Poster khác PDF: poster ngày 1 Pác Bó, ngày 2 Ngườm Ngao – Bản Giốc, 2 đêm khách sạn Cao Bằng; PDF ngày 1 Bản Giốc, ngày 2 Pác Bó – Ba Bể, đêm 2 homestay Pác Ngòi. PDF ghi trẻ 4 – dưới 9 tuổi 75% ở bảng giá nhưng 5 – 9 tuổi ở mục trẻ em; web ghi 5 – 9 tuổi như poster. Cần xác nhận. Chỉ có 1 ảnh phong cảnh dùng được (các ảnh khác là ảnh đoàn khách).',
  sourceRef: 'Cao_Bang_Ba_Be_3N2D.pdf + poster',
  isFeatured: false,
  position: 5,
  status: 'PUBLISHED',
}

// Ninh Bình ----------------------------------------------------------------------

export const baiDinhTrangAn: GroupTour = {
  id: ID(6),
  market: 'DOMESTIC',
  slug: 'bai-dinh-trang-an-hoa-lu-thung-nham-2n1d',
  name: 'Bái Đính – Tràng An – phố cổ Hoa Lư – Thung Nham 2N1Đ',
  route: 'Hải Phòng / Hà Nội – Bái Đính – Tràng An – Hoa Lư – Thung Nham',
  summary:
    'Hai ngày ở Ninh Bình, khởi hành hàng tuần từ Hải Phòng và Hà Nội, khách sạn 3 sao trung tâm: chùa Bái Đính, thuyền Tràng An, phố cổ Hoa Lư về đêm, chùa Non Nước, vườn chim Thung Nham.',
  durationDays: 2,
  durationNights: 1,
  departureCities: ['Hải Phòng', 'Hà Nội'],
  region: 'Miền Bắc',
  countries: ['Ninh Bình'],
  destinations: ['Bái Đính', 'Tràng An', 'Phố cổ Hoa Lư', 'Chùa Non Nước', 'Thung Nham'],
  themes: ['Tâm linh', 'Cuối tuần', 'Di sản'],
  transportModes: ['BUS'],
  transportLegs: [],
  transportNote: 'Xe du lịch đời mới đón 05:00 – 06:30 tại điểm hẹn. Khách Hải Phòng, Bắc Ninh, Hưng Yên, Thái Bình được báo giờ và điểm đón riêng.',
  hotelStarsMin: 3,
  hotelStarsMax: 3,
  hotelNote: 'Khách sạn 3 sao trung tâm, 2 – 3 người/phòng.',
  highlights: [
    'Chùa Bái Đính với nhiều kỷ lục, tượng Phật đồng lớn',
    'Thuyền Tràng An qua hang Lấm, hang Vạng, hang Thánh Trượt, hang Đại',
    'Phố cổ Hoa Lư về đêm, hồ Kỳ Lân, tháp Tứ Ân',
    'Chùa Non Nước bên sông Đáy',
    'Vườn chim Thung Nham, hang Bụt',
    'Khách sạn 3 sao trung tâm',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Bái Đính – Tràng An – phố cổ Hoa Lư',
      meals: 'Trưa, tối',
      description:
        '05:00 – 06:30 xe và hướng dẫn viên đón tại điểm hẹn đi Ninh Bình, dừng nghỉ, ăn sáng tự túc.\n09:30 chùa Bái Đính. 12:00 ăn trưa.\n13:30 lên thuyền Tràng An thăm hang Lấm, hang Vạng, hang Thánh Trượt, hang Đại, đền Suối Tiên, hành cung Vũ Lâm.\n17:30 nhận phòng khách sạn. 19:00 – 21:00 ăn tối, tự do dạo phố cổ Hoa Lư: ăn vặt, thuyền hồ Kỳ Lân (100.000 – 150.000đ/vé), đền Mẫu, tháp Tứ Ân.',
      overnight: 'Khách sạn 3 sao trung tâm',
    },
    {
      day: 2,
      title: 'Chùa Non Nước – Hoa Lư – Thung Nham',
      meals: 'Sáng, trưa',
      description:
        '06:30 – 07:00 ăn sáng, trả phòng. 09:00 chùa Non Nước. 10:00 phố cổ Hoa Lư, các làng nghề truyền thống.\n11:30 ăn trưa. 13:30 Thung Nham: hang Bụt, cây đa di chuyển, cây duối ngàn năm.\n15:30 đi thuyền vườn chim Thung Nham. 17:30 – 19:00 xe đưa về điểm đón ban đầu.',
    },
  ],
  includes: [
    'Xe du lịch đưa đón theo chương trình',
    'Khách sạn 3 sao trung tâm, 2 – 3 người/phòng',
    '3 bữa chính và 1 bữa sáng, món đặc sản địa phương',
    'Vé thuyền Tràng An',
    'Vé Thung Nham, thuyền vườn chim, hang Bụt',
    'Hướng dẫn viên chuyên tuyến',
    'Bảo hiểm du lịch, nước uống 1 chai/người/ngày',
  ],
  excludes: ['Hóa đơn VAT 10% (không bắt buộc)', 'Xe điện tại chùa Bái Đính (khoảng 100.000đ/vé)', 'Đồ uống, chi phí cá nhân', TIP_NOTE],
  childPolicy: [
    '1 – 4 tuổi: miễn phí, không chiếm chỗ; 2 người lớn kèm 1 trẻ miễn phí, trẻ thứ 2 tính 50%',
    '1 người lớn đi cùng 1 trẻ 1 – 4 tuổi: trẻ mua 50% (ghế riêng, nửa suất ăn)',
    '5 – 9 tuổi: 70% giá tour (suất ăn, ghế riêng)',
    'Trẻ em không có tiêu chuẩn giường, ngủ cùng gia đình',
    'Từ 10 tuổi: tính như người lớn',
  ],
  notes: [ORDER_NOTE, 'Đoàn từ 8 khách trở xuống, lái xe có thể kiêm hướng dẫn', ID_NOTE],
  cancellationPolicy: CANCEL_GENERIC,
  priceOptions: [],
  gallery: [
    { src: '/images/tour-ghep/ninh-binh/01.webp', alt: 'Điện chính chùa Bái Đính' },
    { src: '/images/hero/ninh-binh.jpg', alt: 'Thuyền trên sông giữa núi đá Ninh Bình' },
    { src: '/images/tour-ghep/ninh-binh/02.webp', alt: 'Toàn cảnh quần thể chùa Bái Đính' },
    { src: '/images/tour-ghep/ninh-binh/04.webp', alt: 'Thuyền vườn chim Thung Nham' },
    { src: '/images/tour-ghep/ninh-binh/03.webp', alt: 'Tượng Phật trong chùa Bái Đính' },
  ],
  departures: [
    {
      departureDate: '2027-01-01',
      returnDate: '2027-01-02',
      priceAdult: 2_750_000,
      priceChildNote: '70% giá người lớn (5 – 9 tuổi)',
      status: 'OPEN',
      note: 'Tết Dương lịch · Từ Hà Nội 2.750.000đ, từ Hải Phòng 2.990.000đ',
    },
  ],
  recurrence: {
    pattern: 'WEEKLY',
    weekdays: [],
    priceChildNote: '70% giá người lớn (5 – 9 tuổi)',
    priceInfantNote: 'Miễn phí (1 – 4 tuổi, không chiếm chỗ)',
    note: 'Ngày khởi hành trong tuần và giá ngày thường: tư vấn viên báo khi đặt',
  },
  internalNote:
    'Nguồn: poster Tết Dương lịch 01 – 02/01/2027 (từ Hải Phòng 2.990.000đ, từ Hà Nội 2.750.000đ, KS 3 sao trung tâm) + Bai_Dinh_Trang_An_Thung_Nham_2N1D.pdf. Người dùng nói tour khởi hành hàng tuần nhưng chưa có thứ và giá ngày thường, nên lịch lặp để "hàng tuần", giá Liên hệ. Ảnh đoàn khách trong PDF đã loại.',
  sourceRef: 'Bai_Dinh_Trang_An_Thung_Nham_2N1D.pdf + poster',
  isFeatured: false,
  position: 6,
  status: 'PUBLISHED',
}

// Phú Quốc (land tour ghép) --------------------------------------------------------

const PQ_HOTEL_NOTE_3 = 'Happy, Maison, Đức Lam Hà hoặc tương đương'
const PQ_HOTEL_NOTE_3_PLUS = 'Homestead, Praha, Summer Dream'
const PQ_RESORT_3 = 'Kim Hoa, SunViet'
const PQ_HOTEL_4 = 'The Up, Daystar AVS, Mường Thanh'
const PQ_RESORT_4 = 'Hòa Bình'
const PQ_RESORT_4_PLUS = 'Tahiti Resort'
const PQ_HOTEL_5 = 'Seashell'

const PQ_GALLERY = [
  { src: '/images/tour-ghep/phu-quoc/01.webp', alt: 'Biển xanh và tàu du lịch quanh đảo Phú Quốc' },
  { src: '/images/combo/phu-quoc-sunset.jpg', alt: 'Hoàng hôn trên biển Phú Quốc' },
  { src: '/images/tour-ghep/phu-quoc/02.webp', alt: 'Lễ hội văn hóa dân gian tại Grand World Phú Quốc' },
  { src: '/images/tour-ghep/phu-quoc/03.webp', alt: 'Bến tàu giữa làn nước trong xanh Phú Quốc' },
  { src: '/images/tour-ghep/phu-quoc/04.webp', alt: 'Chùa Hộ Quốc nhìn ra biển lúc bình minh' },
  { src: '/images/tour-ghep/phu-quoc/05.webp', alt: 'Thị trấn Hoàng Hôn phong cách Địa Trung Hải' },
  { src: '/images/tour-ghep/phu-quoc/06.webp', alt: 'Chèo SUP trên biển Phú Quốc' },
  { src: '/images/tour-ghep/phu-quoc/07.webp', alt: 'Hải sản tươi tại buffet Phú Quốc' },
]

const PQ_COMMON = {
  market: 'DOMESTIC' as const,
  departureCities: ['Phú Quốc'],
  region: 'Miền Nam',
  countries: ['Phú Quốc'],
  themes: ['Biển đảo', 'Land tour', 'Khởi hành hàng ngày'],
  transportModes: ['BUS' as const],
  carrier: undefined,
  transportLegs: [],
  transportNote:
    'Land tour: đón và tiễn tại sân bay hoặc bến tàu Phú Quốc, xe du lịch đời mới, điều hòa. Chưa gồm vé máy bay, tàu ra đảo (Minh Việt có thể đặt vé máy bay kèm theo yêu cầu).',
  hotelStarsMin: 3,
  hotelStarsMax: 5,
  hotelNote:
    'Chọn hạng khách sạn theo bảng giá. Phòng 2 người, lẻ nam/nữ ghép 3. Nhận phòng từ 14:00 (sớm hơn nếu còn phòng). Khách sạn, resort khác: giá land không phòng cộng giá phòng thực tế.',
  singleSupplementNote: 'Ngủ phòng đơn: phụ thu theo khách sạn đã chọn, tư vấn viên báo khi giữ chỗ.',
  includes: [
    'Xe du lịch đời mới, điều hòa, đưa đón theo chương trình',
    'Khách sạn hoặc resort theo hạng đã chọn, 2 người/phòng (lẻ ghép 3)',
    'Tàu câu cá và lặn ngắm san hô (cần câu, áo phao...)',
    'Bữa chính 150.000đ/người/bữa, 1 bữa trên tàu câu cá, 1 bữa buffet hải sản 220.000đ/người',
    'Vé vào trại rắn Đồng Tâm 2',
    'Hướng dẫn viên kinh nghiệm',
    'Mỗi ngày 1 chai nước và 1 khăn lạnh',
    'Bảo hiểm du lịch tối đa 30.000.000đ/người/vụ',
  ],
  excludes: [
    'Thuế VAT',
    'Vé máy bay hoặc tàu ra đảo',
    'Phụ thu phòng đơn, chi phí cá nhân ngoài chương trình',
    'Vé VinWonders 950.000đ người lớn, 710.000đ trẻ em',
    'Vé Safari 850.000đ người lớn',
    'Combo VinWonders & Safari 1.500.000đ người lớn, 1.100.000đ trẻ em',
    'Cáp treo Hòn Thơm 2 chiều 850.000đ người lớn, 700.000đ trẻ em; kèm ăn trưa 1.150.000đ, 900.000đ',
    'Tour cano 4 đảo (lựa chọn thay thế) 690.000đ/khách',
  ],
  childPolicy: [
    'Trẻ 6 – 11 tuổi (cao 1 m – 1,4 m): 50% giá người lớn',
    'Trẻ dưới 5 tuổi: miễn phí dịch vụ tour; chi phí phát sinh gia đình thanh toán tại quầy (trẻ cao từ 1 m ăn buffet nhà hàng có phụ thu)',
    'Từ 11 tuổi trở lên: 100% giá người lớn',
  ],
  notes: [
    'Giá áp dụng từ 01/04/2026 đến khi có thông báo mới, không áp dụng các ngày lễ, Tết',
    'Giá là đơn giá người lớn, theo hạng khách sạn đã chọn',
    'Lịch trình có thể linh hoạt theo thực tế nhưng vẫn đủ điểm tham quan',
    ID_NOTE,
  ],
  cancellationPolicy: CANCEL_GENERIC,
  gallery: PQ_GALLERY,
  departures: [],
  recurrence: {
    pattern: 'DAILY' as const,
    weekdays: [],
    priceChildNote: '50% giá người lớn (6 – 11 tuổi)',
    priceInfantNote: 'Miễn phí dịch vụ (dưới 5 tuổi)',
    note: 'Ngày đi theo lịch bay của quý khách; không áp dụng lễ, Tết',
  },
  isFeatured: true,
  status: 'PUBLISHED' as const,
}

const pqDay1 = {
  day: 1,
  title: 'Phú Quốc xin chào: Dinh Cậu – Grand World',
  meals: 'Trưa, tối',
  description:
    'Sáng: đón tại sân bay hoặc bến tàu. Thăm cơ sở rượu sim, vườn tiêu Phú Quốc.\nTrưa: ăn trưa món địa phương, nhận phòng nghỉ ngơi (từ 14:00).\nChiều: trại rắn Đồng Tâm 2, Dinh Cậu – Dinh Bà, tượng đài Bác Hồ.\nTối: ăn tối, thăm Tơ Lụa Việt, khám phá Grand World "thành phố không ngủ" (miễn phí vào cổng, vui chơi tự túc): show Tinh Hoa Việt Nam 20:15 (vé tự túc), show Sắc màu Venice miễn phí.',
  overnight: 'Khách sạn theo hạng đã chọn',
}

const pqDay2 = {
  day: 2,
  title: 'Khám phá Nam Đảo: câu cá, lặn ngắm san hô – Thị trấn Hoàng Hôn',
  meals: 'Sáng, trưa, tối',
  description:
    'Ăn sáng, thăm cơ sở nuôi cấy ngọc trai. Lên tàu câu cá, lặn ngắm san hô (đủ trang thiết bị), ăn trưa trên tàu với cá vừa câu.\nChiều: nhà tù Phú Quốc, chùa Hộ Quốc, nhà thùng nước mắm, Thị trấn Hoàng Hôn với Cầu Hôn, tháp đồng hồ.\nTối: buffet hải sản tại nhà hàng.\nLựa chọn thay thế (tự túc 690.000đ/khách): cano 4 đảo Hòn Mây Rút, Hòn Gầm Ghì, Hòn Rõi, Hòn Móng Tay.',
  overnight: 'Khách sạn theo hạng đã chọn',
}

const pqLastDay = (day: number) => ({
  day,
  title: 'Phú Quốc – hẹn gặp lại',
  meals: 'Sáng',
  description:
    'Ăn sáng, tự do mua sắm: chợ Dương Đông, cà phê Chuồn Chuồn. Hoặc tự túc VinWonders và vườn thú Safari.\nTrả phòng, xe và hướng dẫn viên đưa ra sân bay hoặc bến tàu.',
})

const pqOptions = (prices: [number, number, number, number, number, number, number, number]) => [
  { label: 'Land tour không phòng', priceAdult: prices[0], note: 'Tự đặt khách sạn hoặc ở nhà người thân' },
  { label: 'Khách sạn 3 sao phố', priceAdult: prices[1], note: PQ_HOTEL_NOTE_3 },
  { label: 'Khách sạn 3 sao phố, phân khúc cao', priceAdult: prices[2], note: PQ_HOTEL_NOTE_3_PLUS },
  { label: 'Resort 3 sao', priceAdult: prices[3], note: PQ_RESORT_3 },
  { label: 'Khách sạn 4 sao phố', priceAdult: prices[4], note: PQ_HOTEL_4 },
  { label: 'Resort 4 sao', priceAdult: prices[5], note: PQ_RESORT_4 },
  { label: 'Resort 4 sao cao cấp', priceAdult: prices[6], note: PQ_RESORT_4_PLUS },
  { label: 'Khách sạn 5 sao', priceAdult: prices[7], note: PQ_HOTEL_5 },
  { label: 'Khách sạn, resort khác', note: 'Giá land không phòng cộng giá phòng thực tế' },
]

export const phuQuoc3n2d: GroupTour = {
  ...PQ_COMMON,
  id: ID(7),
  slug: 'phu-quoc-land-tour-ghep-3n2d',
  name: 'Phú Quốc land tour ghép 3N2Đ: Nam Đảo – câu cá, lặn ngắm san hô',
  route: 'Sân bay Phú Quốc – Dinh Cậu – Grand World – Nam Đảo – Thị trấn Hoàng Hôn',
  summary:
    'Land tour ghép Phú Quốc 3 ngày, chọn hạng khách sạn từ 3 sao phố đến 5 sao. Tặng chương trình câu cá, lặn ngắm san hô; Dinh Cậu, Grand World, Thị trấn Hoàng Hôn và Cầu Hôn; buffet hải sản.',
  durationDays: 3,
  durationNights: 2,
  destinations: ['Dinh Cậu', 'Grand World', 'Nam Đảo', 'Thị trấn Hoàng Hôn', 'Chùa Hộ Quốc'],
  highlights: [
    'Tặng chương trình câu cá, lặn ngắm san hô',
    'Check-in Cầu Hôn (Kiss Bridge) ở Thị trấn Hoàng Hôn',
    'Dinh Cậu, Dinh Bà và chùa Hộ Quốc',
    'Grand World về đêm, show Sắc màu Venice',
    'Buffet hải sản',
    'Chọn hạng khách sạn từ 3 sao phố đến 5 sao',
  ],
  itinerary: [pqDay1, pqDay2, pqLastDay(3)],
  priceOptions: pqOptions([1_350_000, 1_950_000, 2_050_000, 2_350_000, 2_690_000, 2_400_000, 3_100_000, 3_290_000]),
  internalNote:
    'Nguồn: bảng giá land ghép Phú Quốc (cột GIÁ KHÁCH LẺ, áp dụng từ 01/04/2026, không áp dụng lễ Tết) + Land 3N2D.docx. Không đăng cột giá đối tác, logo hay tên nhà cung cấp. File không ghi lịch khởi hành: tạm để hàng ngày theo lịch bay của khách, cần xác nhận. 4 bữa ăn theo bảng giá. Ảnh có logo đã loại.',
  sourceRef: 'Land 3N2D.docx + bảng giá land ghép',
  position: 7,
}

export const phuQuoc4n3d: GroupTour = {
  ...PQ_COMMON,
  id: ID(8),
  slug: 'phu-quoc-land-tour-ghep-4n3d',
  name: 'Phú Quốc land tour ghép 4N3Đ: Nam Đảo – Bắc Đảo – Grand World',
  route: 'Sân bay Phú Quốc – Dinh Cậu – Nam Đảo – Thị trấn Hoàng Hôn – Bắc Đảo – Grand World',
  summary:
    'Land tour ghép Phú Quốc 4 ngày khám phá cả Nam Đảo và Bắc Đảo, chọn hạng khách sạn từ 3 sao phố đến 5 sao. Câu cá, lặn ngắm san hô, Thị trấn Hoàng Hôn, Grand World với Huyền thoại Tre, buffet hải sản.',
  durationDays: 4,
  durationNights: 3,
  destinations: ['Dinh Cậu', 'Grand World', 'Nam Đảo', 'Bắc Đảo', 'Thị trấn Hoàng Hôn', 'Chùa Hộ Quốc'],
  highlights: [
    'Tặng chương trình câu cá, lặn ngắm san hô',
    'Thị trấn Hoàng Hôn và Cầu Hôn (Kiss Bridge)',
    'Bắc Đảo: Grand World, Huyền thoại Tre, Urban Park',
    'Dinh Cậu, Dinh Bà và chùa Hộ Quốc',
    'Buffet hải sản',
    'Chọn hạng khách sạn từ 3 sao phố đến 5 sao',
  ],
  itinerary: [
    pqDay1,
    pqDay2,
    {
      day: 3,
      title: 'Khám phá Bắc Đảo: Grand World – Huyền thoại Tre',
      meals: 'Sáng, trưa',
      description:
        'Ăn sáng, xe và hướng dẫn viên đưa tham quan Bắc Đảo: Grand World (miễn phí vào cổng), Huyền thoại Tre làm từ 32.000 cây tre, công viên Urban Park, mini show Tinh Hoa Việt Nam (09:00 – 18:30); thuyền kênh Venice, bảo tàng gấu Teddy tự túc.\nĂn trưa tại nhà hàng Bắc Đảo, về khách sạn nghỉ ngơi. Tối tự do ăn tối, khám phá Phú Quốc.\nLựa chọn thay thế (tự túc): cano 4 đảo 690.000đ/khách, hoặc VinWonders và vườn thú Safari.',
      overnight: 'Khách sạn theo hạng đã chọn',
    },
    pqLastDay(4),
  ],
  priceOptions: pqOptions([1_550_000, 2_450_000, 2_600_000, 3_050_000, 3_550_000, 3_150_000, 4_150_000, 4_450_000]),
  internalNote:
    'Nguồn: bảng giá land ghép Phú Quốc (cột GIÁ KHÁCH LẺ, áp dụng từ 01/04/2026, không áp dụng lễ Tết) + Land 4N3D.docx. Không đăng cột giá đối tác, logo hay tên nhà cung cấp. File 4N3Đ ghi trẻ 6 – dưới 10 tuổi 50%, từ 11 tuổi 100%; web theo bảng giá (6 – 11 tuổi 50%). File không ghi lịch khởi hành: tạm để hàng ngày theo lịch bay của khách, cần xác nhận. 5 bữa ăn theo bảng giá.',
  sourceRef: 'Land 4N3D.docx + bảng giá land ghép',
  position: 8,
}
