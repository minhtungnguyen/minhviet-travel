import type { GroupTour, ItineraryDay } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * Tour ghép Đà Nẵng sent on 2026-11-30: two price tables (daily tours from
 * 16/04/2026, combos from 15/04/2026) and the programme images.
 *
 * The tables hold the partner's prices. Published price = table price plus the
 * markup the user set on 30/11: tour trong ngày +150.000đ, combo 2 ngày
 * +250.000đ, 3 ngày +350.000đ, 4 ngày +450.000đ, 5 ngày +550.000đ, on every
 * price (adult, child, each hotel class). The table prices themselves, the
 * supplier's name, logo and contacts are never stored in public fields.
 *
 * Programmes without their own image (combo 012, 013, 06 – 09) are put
 * together from the day modules of the other programmes, in general wording.
 */

const ID = (n: number) => `a7920000-0000-4000-8000-${String(n).padStart(12, '0')}`

const MARKUP_DAY = 150_000
const MARKUP_BY_DAYS: Record<number, number> = { 2: 250_000, 3: 350_000, 4: 450_000, 5: 550_000 }
/** Table price → published price. */
const sell = (tablePrice: number, days = 1) => tablePrice + (days === 1 ? MARKUP_DAY : MARKUP_BY_DAYS[days])
const vnd = (n: number) => `${n.toLocaleString('de-DE')}đ`

const IMG = (file: string, alt: string) => ({ src: `/images/tour-ghep/mien-trung/${file}.webp`, alt })
const G = {
  banaCable: IMG('bana-cable', 'Cáp treo Bà Nà Hills giữa biển mây'),
  banaCastle: IMG('bana-castle', 'Lâu đài trên đỉnh Bà Nà Hills'),
  ladyBuddha: IMG('city-lady', 'Tượng Quan Thế Âm chùa Linh Ứng bán đảo Sơn Trà'),
  marble: IMG('city-nhs', 'Toàn cảnh Ngũ Hành Sơn nhìn từ trên cao'),
  cathedral: IMG('city-cathedral', 'Nhà thờ Chánh Tòa Đà Nẵng (Nhà thờ Con Gà)'),
  dragon: IMG('city-dragon', 'Cầu Rồng bên sông Hàn, Đà Nẵng'),
  hoiAn: IMG('hoian-night', 'Chùa Cầu Hội An lung linh về đêm'),
  clcHero: IMG('clc-hero', 'Bến tàu Cù Lao Chàm nước trong xanh'),
  clcBoat: IMG('clc-cano', 'Cano cao tốc ra đảo Cù Lao Chàm'),
  clcBeach: IMG('clc-beach', 'Bãi biển trong vắt ở Cù Lao Chàm'),
  hueHero: IMG('hue-hero', 'Ngọ Môn, Kinh thành Huế'),
  khaiDinh: IMG('hue-khaidinh', 'Đoàn khách tại lăng vua Khải Định'),
  ngoMon: IMG('hue-ngomon', 'Áo dài trắng trước Ngọ Môn Huế'),
  thienMu: IMG('hue-thienmu', 'Đoàn khách tại chùa Thiên Mụ'),
  huePhongNha: IMG('hqb-hero', 'Đại Nội Huế và đoàn tàu qua đèo Hải Vân'),
  laVang: IMG('hqb-lavang', 'Thánh địa La Vang, Quảng Trị'),
  phongNha: IMG('hqb-phongnha', 'Thuyền trên sông Son vào động Phong Nha'),
  mudBath: IMG('thantai-mud', 'Tắm bùn khoáng tại công viên Núi Thần Tài'),
  beach: { src: '/images/combo/da-nang.jpg', alt: 'Bãi biển Mỹ Khê, Đà Nẵng' },
  bridgeNight: { src: '/images/combo/da-nang-dragon-bridge.jpg', alt: 'Cầu Rồng và sông Hàn về đêm' },
}

const DAILY_INCLUDES = [
  'Xe du lịch đời mới, đón và trả khách tại điểm hẹn ở Đà Nẵng',
  'Hướng dẫn viên suốt tuyến',
  'Vé tham quan các điểm theo chương trình',
  '1 bữa chính theo chương trình',
  'Nước suối và khăn lạnh',
]
const DAILY_EXCLUDES = ['Thuế VAT 8%', 'Tiền tip cho lái xe, hướng dẫn viên (không bắt buộc với khách Việt Nam)', 'Chi phí cá nhân ngoài chương trình']
const DAILY_CHILD_DEFAULT = ['Dưới 5 tuổi: miễn phí', '5 – 9 tuổi: giá trẻ em', 'Từ 10 tuổi: giá người lớn']
const DAILY_CHILD_HEIGHT = ['Trẻ dưới 1 m: miễn phí', 'Trẻ cao 1 m – 1,39 m: giá trẻ em', 'Trẻ cao từ 1,4 m: giá người lớn']
const SEAT_NOTE = 'Trẻ em ngồi chung ghế với bố mẹ: miễn phí xe; muốn có ghế riêng phụ thu 100.000đ/trẻ/ngày'
const DAILY_VALID = 'Giá áp dụng từ 16/04/2026 đến khi có thông báo mới'
const COMBO_VALID = 'Giá áp dụng từ 15/04/2026 đến khi có thông báo mới, không áp dụng dịp lễ, Tết'
const CANCEL_GENERIC = ['Điều kiện hoàn, hủy theo hợp đồng ký khi đặt tour; tư vấn viên gửi chi tiết khi giữ chỗ.']
const ID_NOTE = 'Mang theo CCCD hoặc hộ chiếu; trẻ dưới 14 tuổi mang giấy khai sinh'
const ORDER_NOTE = 'Hướng dẫn viên có thể đổi thứ tự điểm tham quan theo thời tiết, thực tế nhưng đủ điểm trong chương trình'

const foreignNote = (adult: number, child?: number) =>
  `Khách quốc tịch nước ngoài: phụ thu ${vnd(adult)}/người lớn${child ? `, ${vnd(child)}/trẻ em` : ''}`

const DAILY_BASE = {
  market: 'DOMESTIC' as const,
  durationDays: 1,
  durationNights: 0,
  departureCities: ['Đà Nẵng'],
  region: 'Miền Trung',
  transportModes: ['BUS' as const],
  transportLegs: [],
  includes: DAILY_INCLUDES,
  excludes: DAILY_EXCLUDES,
  cancellationPolicy: CANCEL_GENERIC,
  departures: [],
  priceOptions: [],
  isFeatured: false,
  status: 'PUBLISHED' as const,
  sourceRef: 'Bảng giá tour daily Đà Nẵng 2026 + chương trình',
}

const daily = (
  over: Partial<GroupTour> & Pick<GroupTour, 'id' | 'slug' | 'name' | 'summary' | 'countries' | 'destinations' | 'highlights' | 'itinerary' | 'gallery' | 'position'>,
  recurrence: GroupTour['recurrence'],
): GroupTour => ({
  ...DAILY_BASE,
  themes: ['Tour trong ngày', 'Khởi hành hàng ngày', 'Đà Nẵng'],
  transportNote: 'Xe du lịch đời mới đón tại khách sạn hoặc điểm hẹn trong trung tâm Đà Nẵng.',
  childPolicy: [...DAILY_CHILD_DEFAULT, SEAT_NOTE],
  notes: [DAILY_VALID, ORDER_NOTE, ID_NOTE],
  ...over,
  recurrence,
})

// Tour trong ngày ------------------------------------------------------------------

export const daNangBaNa: GroupTour = daily(
  {
    id: ID(1),
    slug: 'da-nang-ba-na-hills-1-ngay',
    name: 'Bà Nà Hills 1 ngày: Cầu Vàng – Làng Pháp – Fantasy Park',
    route: 'Đà Nẵng – Bà Nà Hills – Đà Nẵng',
    summary:
      'Khởi hành hàng ngày từ Đà Nẵng: cáp treo Bà Nà, Cầu Vàng, vườn hoa Le Jardin D\'Amour, chùa Linh Ứng Bà Nà, Làng Pháp, buffet trưa và khu vui chơi Fantasy Park.',
    countries: ['Đà Nẵng'],
    destinations: ['Bà Nà Hills', 'Cầu Vàng', 'Làng Pháp', 'Fantasy Park'],
    themes: ['Tour trong ngày', 'Khởi hành hàng ngày', 'Bà Nà Hills'],
    highlights: [
      'Cáp treo Bà Nà vượt biển mây',
      'Check-in Cầu Vàng nổi tiếng thế giới',
      'Vườn hoa Le Jardin D\'Amour, hầm rượu Debay',
      'Làng Pháp và khu vui chơi Fantasy Park',
      'Buffet trưa trên đỉnh Bà Nà (gói có ăn)',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Đà Nẵng – Bà Nà Hills – Đà Nẵng',
        meals: 'Trưa (buffet, gói có ăn)',
        description:
          '08:00 xe và hướng dẫn viên đón tại khách sạn, khởi hành đi Bà Nà – Núi Chúa.\n09:00 đi cáp treo hiện đại bậc nhất Đông Nam Á, ngắm toàn cảnh núi rừng.\n09:30 check-in Cầu Vàng, hầm rượu Debay, vườn hoa Le Jardin D\'Amour, viếng chùa Linh Ứng Bà Nà và tượng Phật Thích Ca 27 m.\n11:00 chụp ảnh Làng Pháp.\n12:00 buffet trưa tại Bà Nà (gói có ăn).\n13:00 tự do vui chơi khu Fantasy Park, khu vui chơi trong nhà lớn tại Việt Nam.\n15:00 xuống cáp treo, về Đà Nẵng; 17:00 kết thúc chương trình tại khách sạn.',
      },
    ],
    includes: ['Xe du lịch đời mới đưa đón khách sạn ở Đà Nẵng', 'Hướng dẫn viên', 'Vé cáp treo Bà Nà khứ hồi', 'Buffet trưa (gói có ăn)', 'Nước suối, khăn lạnh'],
    childPolicy: [...DAILY_CHILD_HEIGHT, SEAT_NOTE],
    notes: [DAILY_VALID, `Người cao tuổi có giá riêng: ${vnd(sell(1_150_000))} gói kèm buffet, ${vnd(sell(870_000))} gói không ăn`, foreignNote(50_000, 50_000), 'Thời gian tour 08:00 – 17:00', ID_NOTE],
    priceOptions: [
      { label: 'Kèm buffet trưa', priceAdult: sell(1_250_000), note: `Người cao tuổi: ${vnd(sell(1_150_000))}. Trẻ em (1 m – 1,39 m): ${vnd(sell(1_000_000))}` },
      { label: 'Không gồm ăn trưa', priceAdult: sell(1_050_000), note: `Người cao tuổi: ${vnd(sell(870_000))}. Trẻ em (1 m – 1,39 m): ${vnd(sell(870_000))}` },
    ],
    gallery: [G.banaCable, G.banaCastle, G.beach],
    internalNote:
      'Nguồn: bảng giá daily (từ 16/04/2026) + chương trình Bà Nà. Giá web = giá bảng + 150.000đ (người dùng 30/11). Cột "CT" = người cao tuổi (người dùng 30/11), cũng cộng 150.000đ. Không đăng các dòng giá "khách Đà Nẵng" (người dùng đồng ý 30/11, khách của Minh Việt từ ngoài vào). Giá trẻ em cũng cộng 150.000đ (người dùng 30/11). Ảnh: cắt từ ảnh nhỏ bên lề chương trình, không có logo.',
    position: 101,
  },
  {
    pattern: 'DAILY',
    weekdays: [],
    priceAdult: sell(1_250_000),
    priceChild: sell(1_000_000),
    priceChildNote: 'cao 1 m – 1,39 m',
    priceInfantNote: 'Miễn phí (dưới 1 m)',
    note: 'Gói kèm buffet trưa; gói không ăn xem bảng giá bên dưới',
  },
)

export const daNangCuLaoCham: GroupTour = daily(
  {
    id: ID(2),
    slug: 'cu-lao-cham-1-ngay-lan-ngam-san-ho',
    name: 'Cù Lao Chàm 1 ngày: cano cao tốc, lặn ngắm san hô',
    route: 'Đà Nẵng / Hội An – cảng Cửa Đại – Cù Lao Chàm',
    summary:
      'Khởi hành hàng ngày: làng đá mỹ nghệ Non Nước, cano cao tốc ra Cù Lao Chàm, khu bảo tồn biển, giếng cổ Chăm Pa, chùa Hải Tạng, lặn ngắm san hô và bữa trưa hải sản.',
    countries: ['Hội An'],
    destinations: ['Cù Lao Chàm', 'Bãi Làng', 'Chùa Hải Tạng', 'Làng đá Non Nước'],
    themes: ['Tour trong ngày', 'Khởi hành hàng ngày', 'Biển đảo'],
    transportModes: ['BUS'],
    transportNote: 'Xe đón tại Đà Nẵng hoặc Hội An, cano cao tốc khứ hồi ra đảo. Có gói tự đến cảng (09:00 – 15:00).',
    highlights: ['Cano cao tốc ra đảo', 'Lặn ngắm san hô, sinh vật biển', 'Khu bảo tồn biển, giếng cổ Chăm Pa, chùa Hải Tạng', 'Bữa trưa hải sản trên đảo'],
    itinerary: [
      {
        day: 1,
        title: 'Đà Nẵng / Hội An – Cù Lao Chàm',
        meals: 'Trưa',
        description:
          '08:00 xe và hướng dẫn viên đón khách đi bến cảng sông Hoài, Hội An; trên đường ghé làng đá mỹ nghệ Non Nước – Ngũ Hành Sơn.\n09:15 cano cao tốc khởi hành ra Cù Lao Chàm.\n09:45 tham quan khu bảo tồn sinh vật biển, giếng cổ Chăm Pa, chùa Hải Tạng, khu dân cư Bãi Làng, tự do mua sắm chợ Tân Hiệp.\n11:00 lặn ngắm san hô, sinh vật biển.\n12:00 ăn trưa, nghỉ ngơi tại nhà hàng.\n14:30 tạm biệt Cù Lao Chàm, xe đưa về Đà Nẵng, kết thúc chương trình.',
      },
    ],
    includes: ['Xe du lịch (gói đón tại Đà Nẵng, Hội An)', 'Hướng dẫn viên', 'Cano cao tốc khứ hồi', 'Vé tham quan đảo và lặn ngắm san hô', 'Ăn trưa', 'Nước suối, khăn lạnh'],
    notes: [DAILY_VALID, foreignNote(50_000, 40_000), 'Lịch cano phụ thuộc thời tiết, biển động có thể dời ngày', ID_NOTE],
    priceOptions: [
      { label: 'Đón tại Đà Nẵng hoặc Hội An (08:00 – 15:00)', priceAdult: sell(520_000), note: `Trẻ em 5 – 9 tuổi: ${vnd(sell(416_000))}` },
      { label: 'Tự đến cảng (09:00 – 15:00)', priceAdult: sell(450_000), note: `Trẻ em 5 – 9 tuổi: ${vnd(sell(360_000))}` },
    ],
    childPolicy: ['Dưới 5 tuổi: 50% giá người lớn', '5 – 9 tuổi: giá trẻ em', 'Từ 10 tuổi: giá người lớn', SEAT_NOTE],
    gallery: [G.clcHero, G.clcBoat, G.clcBeach],
    internalNote: 'Nguồn: bảng giá daily + chương trình Cù Lao Chàm. Giá web = giá bảng + 150.000đ, cả giá trẻ em.',
    position: 102,
  },
  {
    pattern: 'DAILY',
    weekdays: [],
    priceAdult: sell(520_000),
    priceChild: sell(416_000),
    priceChildNote: '5 – 9 tuổi',
    priceInfantNote: '50% giá người lớn (dưới 5 tuổi)',
    note: 'Giá gói đón tại Đà Nẵng, Hội An; gói tự đến cảng xem bảng giá bên dưới',
  },
)

export const daNangHoiAnAfternoon: GroupTour = daily(
  {
    id: ID(3),
    slug: 'da-nang-hoi-an-chieu-toi',
    name: 'Chiều tối Sơn Trà – Ngũ Hành Sơn – phố cổ Hội An',
    route: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn / rừng dừa Bảy Mẫu – Hội An',
    summary:
      'Tour buổi chiều khởi hành hàng ngày, 14:30 – 21:00, có bữa tối: chùa Linh Ứng Bãi Bụt, Ngũ Hành Sơn hoặc rừng dừa Bảy Mẫu, rồi dạo phố cổ Hội An lên đèn. Chọn một trong ba lộ trình.',
    countries: ['Đà Nẵng', 'Hội An'],
    destinations: ['Bán đảo Sơn Trà', 'Ngũ Hành Sơn', 'Rừng dừa Bảy Mẫu', 'Phố cổ Hội An'],
    themes: ['Tour trong ngày', 'Khởi hành hàng ngày', 'Phố cổ Hội An'],
    highlights: ['Chùa Linh Ứng Bãi Bụt và tượng Quan Thế Âm 67 m', 'Làng đá Non Nước, động Huyền Không', 'Phố cổ Hội An về đêm', 'Bữa tối tại Hội An'],
    itinerary: [
      {
        day: 1,
        title: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn – Hội An',
        meals: 'Tối',
        description:
          '14:30 xe và hướng dẫn viên đón tại khách sạn. Bán đảo Sơn Trà: chùa Linh Ứng Bãi Bụt, tượng Phật Quan Thế Âm cao 67 m (lộ trình có Sơn Trà).\nDanh thắng Ngũ Hành Sơn: làng nghề điêu khắc đá Non Nước, tháp Xá Lợi, chùa Linh Ứng, động Tàng Chơn, động Huyền Không, chùa Tam Thai, Vọng Giang Đài. Lộ trình rừng dừa Bảy Mẫu thay Ngũ Hành Sơn bằng đi thúng chai trong rừng dừa.\nĂn tối tại Hội An, đi bộ phố cổ: Chùa Cầu, nhà cổ, hội quán, phố đèn lồng.\n20:30 – 21:00 về lại Đà Nẵng, kết thúc chương trình.',
      },
    ],
    notes: [DAILY_VALID, 'Khách quốc tịch nước ngoài: phụ thu 100.000đ/người lớn, 50.000đ/trẻ em', 'Lộ trình có rừng dừa Bảy Mẫu khởi hành từ 4 khách', ID_NOTE],
    priceOptions: [
      { label: 'Sơn Trà – rừng dừa Bảy Mẫu – Hội An', priceAdult: sell(600_000), note: `Trẻ em 5 – 9 tuổi: ${vnd(sell(300_000))}. Từ 4 khách` },
      { label: 'Sơn Trà – Ngũ Hành Sơn – Hội An', priceAdult: sell(400_000), note: `Trẻ em 5 – 9 tuổi: ${vnd(sell(200_000))}` },
      { label: 'Ngũ Hành Sơn – Hội An', priceAdult: sell(350_000), note: `Trẻ em 5 – 9 tuổi: ${vnd(sell(175_000))}` },
    ],
    gallery: [G.hoiAn, G.ladyBuddha, G.marble],
    internalNote: 'Nguồn: 3 dòng tour chiều (14h30 – 21h, ăn tối) trong bảng giá daily, gộp thành 1 tour 3 lựa chọn. Không có ảnh chương trình riêng, lịch trình viết từ chương trình combo ngày 1; để NHÁP theo yêu cầu người dùng 30/11. Giá web = giá bảng + 150.000đ, cả giá trẻ em.',
    position: 103,
    status: 'DRAFT', // no programme image of its own (user, 30/11)
  },
  { pattern: 'DAILY', weekdays: [], priceChildNote: 'theo lộ trình (bảng bên dưới)', priceInfantNote: 'Miễn phí (dưới 5 tuổi)', note: 'Buổi chiều 14:30 – 21:00, có bữa tối' },
)

export const daNangHue: GroupTour = daily(
  {
    id: ID(4),
    slug: 'da-nang-kinh-thanh-hue-1-ngay',
    name: 'Kinh thành Huế 1 ngày: Lăng Cô – Khải Định – Đại Nội – Thiên Mụ',
    route: 'Đà Nẵng – Lăng Cô – Huế – Đà Nẵng',
    summary:
      'Khởi hành hàng ngày từ Đà Nẵng, đi xe qua hầm Hải Vân hoặc tàu hỏa di sản qua đèo: vịnh Lăng Cô, lăng vua Khải Định, Đại Nội, chùa Thiên Mụ và bữa trưa đặc sản Huế.',
    countries: ['Huế'],
    destinations: ['Vịnh Lăng Cô', 'Lăng Khải Định', 'Đại Nội Huế', 'Chùa Thiên Mụ'],
    themes: ['Tour trong ngày', 'Khởi hành hàng ngày', 'Di sản Huế'],
    transportModes: ['BUS', 'TRAIN'],
    transportNote: 'Đi xe: 07:30 – 18:00 qua hầm Hải Vân. Đi tàu: 06:00 – 18:00, tàu hỏa từ ga Đà Nẵng đến Lăng Cô qua đèo Hải Vân, sau đó đi xe.',
    highlights: ['Vịnh Lăng Cô, một trong những vịnh đẹp nhất thế giới', 'Lăng vua Khải Định', 'Đại Nội: Ngọ Môn, Lầu Ngũ Phụng, Cung Diên Thọ', 'Chùa Thiên Mụ', 'Lựa chọn tàu hỏa di sản qua đèo Hải Vân'],
    itinerary: [
      {
        day: 1,
        title: 'Đà Nẵng – Lăng Cô – Kinh thành Huế – Đà Nẵng',
        meals: 'Trưa',
        description:
          'Gói đi xe: 07:30 xe đón tại điểm hẹn, qua hầm đường bộ Hải Vân dài 6,3 km.\nGói đi tàu: 06:30 đón tại khách sạn ra ga Đà Nẵng, 07:25 tàu hỏa qua đèo Hải Vân, 09:00 đến ga Lăng Cô, xe đón.\n09:00 check-in vịnh Lăng Cô, khu chế tác ngọc trai và làng nghề tinh dầu tràm.\n10:30 lăng vua Khải Định.\n12:00 ăn trưa đặc sản Huế.\n13:00 Đại Nội: Ngọ Môn, Lầu Ngũ Phụng, Cung Diên Thọ, Cung Trường Sanh, Hiển Lâm Các, Thế Miếu.\n15:00 chùa Thiên Mụ.\n16:00 thưởng thức bánh kẹo, trà cung đình, mua đặc sản.\n16:30 về Đà Nẵng, 18:00 kết thúc chương trình.',
      },
    ],
    notes: [DAILY_VALID, foreignNote(100_000, 50_000), ID_NOTE],
    priceOptions: [
      { label: 'Đi xe qua hầm Hải Vân (07:30 – 18:00)', priceAdult: sell(650_000), note: `Trẻ em 5 – 9 tuổi: ${vnd(sell(325_000))}` },
      { label: 'Đi tàu hỏa qua đèo Hải Vân (06:00 – 18:00)', priceAdult: sell(900_000), note: `Trẻ em 5 – 9 tuổi: ${vnd(sell(550_000))}` },
    ],
    gallery: [G.hueHero, G.khaiDinh, G.ngoMon, G.thienMu],
    internalNote: 'Nguồn: bảng giá daily + chương trình Huế đi xe và Huế tàu. Giá web = giá bảng + 150.000đ, cả giá trẻ em.',
    position: 104,
  },
  { pattern: 'DAILY', weekdays: [], priceAdult: sell(650_000), priceChild: sell(325_000), priceChildNote: '5 – 9 tuổi, đi xe', priceInfantNote: 'Miễn phí (dưới 5 tuổi)', note: 'Giá gói đi xe; gói tàu hỏa xem bảng giá bên dưới' },
)

export const daNangThanTai: GroupTour = daily(
  {
    id: ID(5),
    slug: 'cong-vien-suoi-khoang-nong-nui-than-tai-1-ngay',
    name: 'Công viên suối khoáng nóng Núi Thần Tài 1 ngày',
    route: 'Đà Nẵng – Núi Thần Tài – Đà Nẵng',
    summary: 'Khởi hành hàng ngày: hồ bơi Jacuzzi, sông lười trong động Long Tiên, tắm khoáng nóng, buffet trưa, tự do vui chơi công viên nước.',
    countries: ['Đà Nẵng'],
    destinations: ['Núi Thần Tài', 'Động Long Tiên'],
    themes: ['Tour trong ngày', 'Khởi hành hàng ngày', 'Nghỉ dưỡng khoáng nóng'],
    highlights: ['Hồ Jacuzzi và sông lười trong động Long Tiên', 'Tắm khoáng nóng tự nhiên', 'Buffet trưa', 'Phù hợp gia đình có trẻ nhỏ'],
    itinerary: [
      {
        day: 1,
        title: 'Đà Nẵng – công viên Núi Thần Tài – Đà Nẵng',
        meals: 'Trưa (buffet)',
        description:
          '08:00 xe và hướng dẫn viên đón tại điểm hẹn đi công viên suối khoáng Núi Thần Tài.\n09:00 làm thủ tục, tự do vui chơi: hồ bơi Jacuzzi, sông lười dài 250 m trong động Long Tiên, công viên nước.\n11:30 buffet trưa.\n13:30 tắm khoáng nóng, luộc trứng ở suối khoáng (chi phí tự túc).\n15:00 xe đưa về Đà Nẵng, kết thúc chương trình.',
      },
    ],
    includes: ['Xe du lịch đời mới', 'Hướng dẫn viên', 'Vé vào cổng công viên', 'Ăn trưa buffet', 'Nước suối, khăn lạnh'],
    childPolicy: [...DAILY_CHILD_HEIGHT, SEAT_NOTE],
    notes: [DAILY_VALID, foreignNote(50_000, 25_000), 'Tắm bùn và một số dịch vụ trong công viên tính phí riêng', ID_NOTE],
    gallery: [G.mudBath, G.beach],
    internalNote: 'Nguồn: bảng giá daily + chương trình Núi Thần Tài. Giá web = giá bảng + 150.000đ, cả giá trẻ em. Ảnh tắm bùn cắt từ ảnh bên lề chương trình.',
    position: 105,
  },
  { pattern: 'DAILY', weekdays: [], priceAdult: sell(850_000), priceChild: sell(425_000), priceChildNote: 'cao 1 m – 1,39 m', priceInfantNote: 'Miễn phí (dưới 1 m)' },
)

export const daNangBayMau: GroupTour = daily(
  {
    id: ID(6),
    slug: 'rung-dua-bay-mau-hoi-an-1-ngay',
    name: 'Rừng dừa Bảy Mẫu – Hội An 1 ngày: đi thúng chai',
    route: 'Đà Nẵng – rừng dừa Bảy Mẫu (Cẩm Thanh) – Hội An',
    summary: 'Khởi hành hàng ngày từ 4 khách, 08:00 – 15:00: đi thúng chai trong rừng dừa nước Bảy Mẫu, xem biểu diễn quay thúng, ăn trưa và ghé Hội An.',
    countries: ['Hội An'],
    destinations: ['Rừng dừa Bảy Mẫu', 'Hội An'],
    themes: ['Tour trong ngày', 'Khởi hành hàng ngày', 'Sông nước'],
    groupSizeNote: 'Khởi hành từ 4 khách',
    highlights: ['Đi thúng chai trong rừng dừa nước', 'Xem biểu diễn quay thúng', 'Bữa trưa món địa phương'],
    itinerary: [
      {
        day: 1,
        title: 'Đà Nẵng – rừng dừa Bảy Mẫu – Đà Nẵng',
        meals: 'Trưa',
        description:
          '08:00 xe và hướng dẫn viên đón tại điểm hẹn, đi Cẩm Thanh, Hội An.\nĐi thúng chai len lỏi rừng dừa nước Bảy Mẫu, xem biểu diễn quay thúng, trải nghiệm cùng người dân địa phương.\nĂn trưa tại nhà hàng.\nChiều về Đà Nẵng, 15:00 kết thúc chương trình.',
      },
    ],
    notes: [DAILY_VALID, foreignNote(100_000, 50_000), ORDER_NOTE, ID_NOTE],
    gallery: [G.hoiAn, G.marble],
    internalNote: 'Nguồn: dòng "Rừng dừa Bảy Mẫu 8h – 15h" bảng giá daily (ghi từ 4 khách). Không có ảnh chương trình riêng, lịch trình viết chung; để NHÁP theo yêu cầu người dùng 30/11. Giá web = giá bảng + 150.000đ, cả giá trẻ em.',
    position: 106,
    status: 'DRAFT', // no programme image of its own (user, 30/11)
  },
  { pattern: 'DAILY', weekdays: [], priceAdult: sell(450_000), priceChild: sell(225_000), priceChildNote: '5 – 9 tuổi', priceInfantNote: 'Miễn phí (dưới 5 tuổi)', note: 'Khởi hành từ 4 khách' },
)

export const daNangCity: GroupTour = daily(
  {
    id: ID(7),
    slug: 'da-nang-city-tour-1-ngay',
    name: 'Đà Nẵng City Tour: Ngũ Hành Sơn – Linh Ứng – Nhà thờ Con Gà',
    route: 'Đà Nẵng – Ngũ Hành Sơn – Sơn Trà – trung tâm thành phố',
    summary: 'Khởi hành hàng ngày từ 4 khách, 09:00 – 15:00: Ngũ Hành Sơn và làng đá Non Nước, chùa Linh Ứng Bãi Bụt, Nhà thờ Chánh Tòa, bữa trưa hải sản, mua đặc sản.',
    countries: ['Đà Nẵng'],
    destinations: ['Ngũ Hành Sơn', 'Chùa Linh Ứng Bãi Bụt', 'Nhà thờ Chánh Tòa Đà Nẵng', 'Biển Mỹ Khê'],
    groupSizeNote: 'Khởi hành từ 4 khách',
    highlights: ['Ngũ Hành Sơn, động Huyền Không, Vọng Giang Đài', 'Tượng Quan Thế Âm 67 m chùa Linh Ứng Bãi Bụt', 'Nhà thờ Chánh Tòa (Nhà thờ Con Gà) xây năm 1923', 'Bữa trưa 11 món'],
    itinerary: [
      {
        day: 1,
        title: 'Khám phá thành phố Đà Nẵng',
        meals: 'Trưa',
        description:
          '09:00 xe và hướng dẫn viên đón tại điểm hẹn, nghe thuyết minh về phố biển, bãi biển Mỹ Khê.\n09:30 làng nghề điêu khắc đá Non Nước, tháp Xá Lợi, chùa Linh Ứng, động Tàng Chơn, động Huyền Không, chùa Tam Thai, Vọng Giang Đài ngắm 5 ngọn Kim, Mộc, Thủy, Hỏa, Thổ.\n11:00 chùa Linh Ứng Bãi Bụt, tượng Phật Quan Thế Âm cao 67 m.\n12:00 ăn trưa tại nhà hàng.\n13:00 chụp ảnh Nhà thờ Chánh Tòa (Nhà thờ Con Gà), kiến trúc Gothic xây năm 1923.\n14:00 mua sắm đặc sản Đà Nẵng, xe đưa về điểm đón ban đầu.',
      },
    ],
    notes: [DAILY_VALID, foreignNote(100_000, 50_000), ID_NOTE],
    gallery: [G.ladyBuddha, G.marble, G.cathedral, G.dragon],
    internalNote: 'Nguồn: bảng giá daily (City Đà Nẵng, từ 4 khách) + chương trình City Tour. Giá web = giá bảng + 150.000đ, cả giá trẻ em.',
    position: 107,
  },
  { pattern: 'DAILY', weekdays: [], priceAdult: sell(500_000), priceChild: sell(250_000), priceChildNote: '5 – 9 tuổi', priceInfantNote: 'Miễn phí (dưới 5 tuổi)', note: 'Khởi hành từ 4 khách' },
)

// Combo nhiều ngày -------------------------------------------------------------------

const HOTELS_3 = 'Bella Merry, Golden Sun, Ocean Bliss, Bliss Luxury, Kamala, Chill Place hoặc tương đương'
const HOTELS_4 = 'The Sail, Seven Sea, The Code, Gemma, Grand Gold, Như Minh Plaza, CN Palace, Santa Luxury hoặc tương đương'
const HOTELS_3_HUE_QB = 'Huế: Baly, Cosiana; Quảng Bình: CKC Thiên Đường'
const HOTELS_4_HUE_QB = 'Huế: Romance; Quảng Bình: Duy Tân'

const day1: Omit<ItineraryDay, 'day'> = {
  title: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn – Hội An',
  meals: 'Tối',
  description:
    'Sáng: xe đón tại sân bay, ga tàu hoặc bến xe Đà Nẵng, về khách sạn nghỉ ngơi (nhận phòng từ 14:00).\n14:30 bán đảo Sơn Trà: chùa Linh Ứng Bãi Bụt, tượng Phật Quan Thế Âm cao 67 m.\n15:30 danh thắng Ngũ Hành Sơn: làng đá Non Nước, tháp Xá Lợi, động Tàng Chơn, động Huyền Không, chùa Tam Thai, Vọng Giang Đài.\n18:00 ăn tối tại Hội An, dạo phố cổ lung linh đèn lồng: Chùa Cầu, nhà cổ, hội quán.\n20:30 về Đà Nẵng, nghỉ đêm.',
  overnight: 'Khách sạn tại Đà Nẵng (gói có khách sạn)',
}
const dayBaNa: Omit<ItineraryDay, 'day'> = {
  title: 'Bà Nà Hills – Cầu Vàng',
  meals: 'Sáng, trưa (buffet)',
  description:
    'Ăn sáng buffet, 08:00 xe đưa đi Bà Nà – Núi Chúa. Cáp treo lên đỉnh, check-in Cầu Vàng, hầm rượu Debay, vườn hoa Le Jardin D\'Amour, chùa Linh Ứng Bà Nà, Làng Pháp.\n12:00 buffet trưa tại Bà Nà. Chiều vui chơi Fantasy Park.\n15:00 xuống cáp treo về Đà Nẵng. Tối tự do, gợi ý du thuyền sông Hàn (tự túc).',
  overnight: 'Khách sạn tại Đà Nẵng (gói có khách sạn)',
}
const dayCuLaoCham: Omit<ItineraryDay, 'day'> = {
  title: 'Cù Lao Chàm – lặn ngắm san hô',
  meals: 'Sáng, trưa',
  description:
    'Ăn sáng, xe đưa đi cảng sông Hoài, Hội An. Cano cao tốc ra Cù Lao Chàm: khu bảo tồn sinh vật biển, giếng cổ Chăm Pa, chùa Hải Tạng, Bãi Làng, chợ Tân Hiệp.\nLặn ngắm san hô, ăn trưa trên đảo.\n14:30 cano về đất liền, xe đưa về Đà Nẵng.',
  overnight: 'Khách sạn tại Đà Nẵng (gói có khách sạn)',
}
const dayHue: Omit<ItineraryDay, 'day'> = {
  title: 'Đà Nẵng – Lăng Cô – Kinh thành Huế',
  meals: 'Sáng, trưa',
  description:
    'Ăn sáng, 07:30 đi Huế qua hầm Hải Vân (hoặc tàu di sản qua đèo, phụ thu 250.000đ/khách). Check-in vịnh Lăng Cô, lăng vua Khải Định.\nĂn trưa đặc sản Huế. Chiều tham quan Đại Nội, chùa Thiên Mụ, mua đặc sản cung đình. Gợi ý ca Huế trên sông Hương (tự túc).',
  overnight: 'Khách sạn tại Đà Nẵng (gói có khách sạn)',
}
const dayBayMau: Omit<ItineraryDay, 'day'> = {
  title: 'Rừng dừa Bảy Mẫu – Hội An',
  meals: 'Sáng, trưa',
  description: 'Ăn sáng, xe đưa đi rừng dừa Bảy Mẫu Cẩm Thanh: đi thúng chai len lỏi rừng dừa nước, xem biểu diễn quay thúng. Ăn trưa, chiều về Đà Nẵng tự do tắm biển Mỹ Khê.',
  overnight: 'Khách sạn tại Đà Nẵng (gói có khách sạn)',
}
const dayThanTai: Omit<ItineraryDay, 'day'> = {
  title: 'Công viên suối khoáng nóng Núi Thần Tài',
  meals: 'Sáng, trưa (buffet)',
  description: 'Ăn sáng, xe đưa đi công viên Núi Thần Tài: hồ Jacuzzi, sông lười trong động Long Tiên, tắm khoáng nóng, công viên nước. Buffet trưa. 15:00 về Đà Nẵng.',
  overnight: 'Khách sạn tại Đà Nẵng (gói có khách sạn)',
}
const dayHueStay: Omit<ItineraryDay, 'day'> = { ...dayHue, overnight: 'Khách sạn tại Huế (gói có khách sạn)' }
const dayPhongNha: Omit<ItineraryDay, 'day'> = {
  title: 'Huế – Thánh địa La Vang – động Phong Nha',
  meals: 'Sáng, trưa',
  description: 'Ăn sáng, trả phòng, đi Quảng Bình. Trên đường ghé Thánh địa La Vang.\n12:00 ăn trưa tại Phong Nha. Chiều đi thuyền ngược sông Son tham quan động Phong Nha.',
  overnight: 'Khách sạn tại Quảng Bình hoặc Đà Nẵng theo chương trình (gói có khách sạn)',
}
const dayEnd = (extra = ''): Omit<ItineraryDay, 'day'> => ({
  title: 'Mua sắm – tiễn sân bay',
  meals: 'Sáng',
  description: `${extra}Ăn sáng buffet, tự do tắm biển, làm thủ tục trả phòng. Mua đặc sản Đà Nẵng làm quà, xe đưa ra sân bay, ga tàu hoặc bến xe. Kết thúc chương trình.`,
})
const lastDayWith = (d: Omit<ItineraryDay, 'day'>): Omit<ItineraryDay, 'day'> => ({
  ...d,
  title: `${d.title} – tiễn sân bay`,
  description: `${d.description}\nSau tour, xe đưa ra sân bay, ga tàu hoặc bến xe (chuyến bay về nên sau 19:00). Kết thúc chương trình.`,
  overnight: undefined,
})

type ComboSpec = {
  n: number
  code: string
  slug: string
  name: string
  route: string
  summary: string
  days: Array<Omit<ItineraryDay, 'day'>>
  /** Table prices: không khách sạn, 3 sao, 4 sao. */
  table: [number, number, number]
  foreign: number
  destinations: string[]
  countries: string[]
  highlights: string[]
  gallery: { src: string; alt: string }[]
  hasCuLaoCham?: boolean
  hasHue?: boolean
  hueQb?: boolean
  /** No programme image of its own: kept as DRAFT until one arrives (user, 30/11). */
  draft?: boolean
}

const combo = (s: ComboSpec): GroupTour => {
  const days = s.days.length
  const nights = days - 1
  const [none, three, four] = s.table.map((p) => sell(p, days))
  const single = days === 3 ? '600.000đ/khách (3 sao), 800.000đ/khách (4 sao)' : days === 4 ? '900.000đ/khách (3 sao), 1.200.000đ/khách (4 sao)' : undefined
  return {
    id: ID(s.n),
    market: 'DOMESTIC',
    code: s.code,
    slug: s.slug,
    name: s.name,
    route: s.route,
    summary: s.summary,
    durationDays: days,
    durationNights: nights,
    departureCities: ['Đà Nẵng'],
    region: 'Miền Trung',
    countries: s.countries,
    destinations: s.destinations,
    themes: ['Combo Đà Nẵng', 'Khởi hành hàng ngày', 'Chọn hạng khách sạn'],
    transportModes: ['BUS'],
    transportLegs: [],
    transportNote:
      'Xe du lịch đời mới đón, tiễn tại sân bay, ga tàu hoặc bến xe Đà Nẵng và đưa đi theo chương trình. Chưa gồm vé máy bay hoặc tàu đến Đà Nẵng (Minh Việt có thể đặt kèm theo yêu cầu).',
    hotelStarsMin: 3,
    hotelStarsMax: 4,
    hotelNote: `Chọn gói không khách sạn, khách sạn 3 sao hoặc 4 sao. 2 – 3 khách/phòng. 3 sao: ${HOTELS_3}. 4 sao: ${HOTELS_4}.${s.hueQb ? ` Ngoài Đà Nẵng, 3 sao: ${HOTELS_3_HUE_QB}; 4 sao: ${HOTELS_4_HUE_QB}.` : ''}`,
    singleSupplementNote: single ? `Ở phòng đơn phụ thu ${single}.` : 'Ở phòng đơn: phụ thu theo khách sạn, tư vấn viên báo khi giữ chỗ.',
    highlights: [...s.highlights, 'Khởi hành hàng ngày, chọn hạng khách sạn 3 sao hoặc 4 sao'],
    itinerary: s.days.map((d, i) => ({ ...d, day: i + 1 })),
    includes: [
      'Xe du lịch đời mới đưa đón theo chương trình',
      'Khách sạn theo hạng đã chọn, 2 – 3 khách/phòng (gói có khách sạn), ăn sáng buffet',
      'Các bữa chính theo chương trình (150.000đ/suất; buffet Bà Nà)',
      'Vé tham quan các điểm theo chương trình',
      ...(s.destinations.includes('Bà Nà Hills') ? ['Vé cáp treo Bà Nà'] : []),
      ...(s.hasCuLaoCham ? ['Cano cao tốc khứ hồi Cù Lao Chàm'] : []),
      ...(s.destinations.includes('Động Phong Nha') ? ['Vé thuyền động Phong Nha'] : []),
      'Hướng dẫn viên suốt tuyến',
      'Nước suối, khăn lạnh',
      'Bảo hiểm du lịch',
    ],
    excludes: [
      'Thuế VAT 8%',
      'Vé máy bay, tàu đến và rời Đà Nẵng',
      'Du thuyền sông Hàn, ca Huế trên sông Hương',
      ...(s.hasHue ? ['Đi tàu di sản qua đèo Hải Vân: phụ thu 250.000đ/khách'] : []),
      'Phụ thu phòng đơn, chi phí cá nhân',
      'Tiền tip cho lái xe, hướng dẫn viên (khách nước ngoài 3 USD/khách/ngày)',
    ],
    childPolicy: [
      `Dưới 5 tuổi: miễn phí tour${s.hasCuLaoCham ? '; riêng chuyến Cù Lao Chàm phụ thu 250.000đ/trẻ' : ''}`,
      '5 – 9 tuổi: 75% giá người lớn',
      'Từ 10 tuổi: 100% giá người lớn',
    ],
    notes: [COMBO_VALID, `Khách quốc tịch nước ngoài: phụ thu ${vnd(s.foreign)}/khách`, ORDER_NOTE, ID_NOTE],
    cancellationPolicy: CANCEL_GENERIC,
    gallery: s.gallery,
    departures: [],
    recurrence: {
      pattern: 'DAILY',
      weekdays: [],
      priceChildNote: '75% giá người lớn (5 – 9 tuổi)',
      priceInfantNote: 'Miễn phí tour (dưới 5 tuổi)',
      note: 'Ngày đi theo lịch bay, tàu của quý khách; không áp dụng lễ, Tết',
    },
    priceOptions: [
      { label: 'Không gồm khách sạn', priceAdult: none, note: 'Tự đặt khách sạn hoặc ở nhà người thân' },
      { label: 'Khách sạn 3 sao', priceAdult: three, note: s.hueQb ? `${HOTELS_3}; ${HOTELS_3_HUE_QB}` : HOTELS_3 },
      { label: 'Khách sạn 4 sao', priceAdult: four, note: s.hueQb ? `${HOTELS_4}; ${HOTELS_4_HUE_QB}` : HOTELS_4 },
    ],
    internalNote: `Nguồn: bảng giá combo Đà Nẵng (15/04 – 31/08/2026 hoặc đến khi có giá mới), dòng ${s.code}. Giá web = giá bảng + ${vnd(MARKUP_BY_DAYS[days])} (combo ${days} ngày, người dùng 30/11). ${['COMBO-01', 'COMBO-02', 'COMBO-03', 'COMBO-04', 'COMBO-05'].includes(s.code) ? 'Lịch trình theo ảnh chương trình.' : 'Không có ảnh chương trình riêng: lịch trình ghép từ các ngày của combo khác, viết chung. Để NHÁP (ẩn trên web) theo yêu cầu người dùng 30/11, bật lại khi có chương trình.'}`,
    sourceRef: `Bảng giá combo Đà Nẵng 2026, ${s.code}`,
    isFeatured: s.n === 11 || s.n === 14,
    position: 100 + s.n,
    status: s.draft ? 'DRAFT' : 'PUBLISHED',
  }
}

const BA_NA_HL = ['Cáp treo Bà Nà, Cầu Vàng, Làng Pháp', 'Buffet trưa trên đỉnh Bà Nà']
const HOI_AN_HL = ['Chùa Linh Ứng Bãi Bụt, Ngũ Hành Sơn', 'Phố cổ Hội An về đêm']
const CLC_HL = ['Cano ra Cù Lao Chàm, lặn ngắm san hô']
const HUE_HL = ['Lăng Khải Định, Đại Nội, chùa Thiên Mụ']

export const daNangCombo01 = combo({
  n: 11,
  code: 'COMBO-01',
  slug: 'combo-da-nang-hoi-an-ba-na-3n2d',
  name: 'Combo Đà Nẵng – Hội An – Bà Nà Hills 3N2Đ',
  route: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn – Hội An – Bà Nà Hills',
  summary: 'Ba ngày Đà Nẵng khởi hành hàng ngày: Sơn Trà, Ngũ Hành Sơn, phố cổ Hội An về đêm và trọn ngày Bà Nà Hills với Cầu Vàng. Chọn không khách sạn, khách sạn 3 sao hoặc 4 sao.',
  days: [day1, dayBaNa, dayEnd()],
  table: [1_790_000, 2_390_000, 2_690_000],
  foreign: 200_000,
  countries: ['Đà Nẵng', 'Hội An'],
  destinations: ['Bán đảo Sơn Trà', 'Ngũ Hành Sơn', 'Phố cổ Hội An', 'Bà Nà Hills'],
  highlights: [...HOI_AN_HL, ...BA_NA_HL],
  gallery: [G.banaCastle, G.hoiAn, G.ladyBuddha, G.banaCable, G.beach],
})

export const daNangCombo02 = combo({
  n: 12,
  code: 'COMBO-02',
  slug: 'combo-da-nang-hoi-an-cu-lao-cham-3n2d',
  name: 'Combo Đà Nẵng – Hội An – Cù Lao Chàm 3N2Đ',
  route: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn – Hội An – Cù Lao Chàm',
  summary: 'Ba ngày biển đảo khởi hành hàng ngày: Sơn Trà, Ngũ Hành Sơn, phố cổ Hội An, cano ra Cù Lao Chàm lặn ngắm san hô. Chọn không khách sạn, 3 sao hoặc 4 sao.',
  days: [day1, dayCuLaoCham, dayEnd()],
  table: [1_190_000, 1_790_000, 2_090_000],
  foreign: 200_000,
  countries: ['Đà Nẵng', 'Hội An'],
  destinations: ['Bán đảo Sơn Trà', 'Ngũ Hành Sơn', 'Phố cổ Hội An', 'Cù Lao Chàm'],
  highlights: [...HOI_AN_HL, ...CLC_HL],
  gallery: [G.clcHero, G.hoiAn, G.clcBoat, G.ladyBuddha, G.clcBeach],
  hasCuLaoCham: true,
})

export const daNangCombo03 = combo({
  n: 13,
  code: 'COMBO-03',
  slug: 'combo-da-nang-hoi-an-kinh-thanh-hue-3n2d',
  name: 'Combo Đà Nẵng – Hội An – Kinh thành Huế 3N2Đ',
  route: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn – Hội An – Huế',
  summary: 'Ba ngày hai di sản khởi hành hàng ngày: Sơn Trà, Ngũ Hành Sơn, phố cổ Hội An và một ngày Kinh thành Huế qua Lăng Cô. Chọn không khách sạn, 3 sao hoặc 4 sao.',
  days: [day1, dayHue, dayEnd()],
  table: [1_290_000, 1_890_000, 2_190_000],
  foreign: 200_000,
  countries: ['Đà Nẵng', 'Hội An', 'Huế'],
  destinations: ['Bán đảo Sơn Trà', 'Ngũ Hành Sơn', 'Phố cổ Hội An', 'Kinh thành Huế', 'Vịnh Lăng Cô'],
  highlights: [...HOI_AN_HL, ...HUE_HL],
  gallery: [G.hueHero, G.hoiAn, G.khaiDinh, G.ladyBuddha, G.thienMu],
  hasHue: true,
})

export const daNangCombo012 = combo({
  n: 14,
  code: 'COMBO-012',
  slug: 'combo-da-nang-hoi-an-ba-na-cu-lao-cham-3n2d',
  draft: true,
  name: 'Combo Đà Nẵng – Hội An – Bà Nà – Cù Lao Chàm 3N2Đ',
  route: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn – Hội An – Bà Nà Hills – Cù Lao Chàm',
  summary: 'Ba ngày trọn vẹn khởi hành hàng ngày: Hội An về đêm, Bà Nà Hills với Cầu Vàng và Cù Lao Chàm lặn ngắm san hô trước khi ra sân bay. Chọn không khách sạn, 3 sao hoặc 4 sao.',
  days: [day1, dayBaNa, lastDayWith(dayCuLaoCham)],
  table: [2_350_000, 2_950_000, 3_250_000],
  foreign: 300_000,
  countries: ['Đà Nẵng', 'Hội An'],
  destinations: ['Bán đảo Sơn Trà', 'Ngũ Hành Sơn', 'Phố cổ Hội An', 'Bà Nà Hills', 'Cù Lao Chàm'],
  highlights: [...HOI_AN_HL, ...BA_NA_HL, ...CLC_HL],
  gallery: [G.banaCable, G.clcHero, G.hoiAn, G.banaCastle, G.clcBeach],
  hasCuLaoCham: true,
})

export const daNangCombo013 = combo({
  n: 15,
  code: 'COMBO-013',
  slug: 'combo-da-nang-hoi-an-ba-na-hue-3n2d',
  draft: true,
  name: 'Combo Đà Nẵng – Hội An – Bà Nà – Huế 3N2Đ',
  route: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn – Hội An – Bà Nà Hills – Huế',
  summary: 'Ba ngày khởi hành hàng ngày: Hội An về đêm, Bà Nà Hills với Cầu Vàng và Kinh thành Huế trước khi ra sân bay. Chọn không khách sạn, 3 sao hoặc 4 sao.',
  days: [day1, dayBaNa, lastDayWith(dayHue)],
  table: [2_450_000, 3_050_000, 3_350_000],
  foreign: 300_000,
  countries: ['Đà Nẵng', 'Hội An', 'Huế'],
  destinations: ['Bán đảo Sơn Trà', 'Ngũ Hành Sơn', 'Phố cổ Hội An', 'Bà Nà Hills', 'Kinh thành Huế'],
  highlights: [...HOI_AN_HL, ...BA_NA_HL, ...HUE_HL],
  gallery: [G.banaCastle, G.ngoMon, G.hoiAn, G.banaCable, G.khaiDinh],
  hasHue: true,
})

export const daNangCombo04 = combo({
  n: 16,
  code: 'COMBO-04',
  slug: 'combo-da-nang-hoi-an-ba-na-rung-dua-bay-mau-4n3d',
  name: 'Combo Đà Nẵng – Hội An – Bà Nà – rừng dừa Bảy Mẫu 4N3Đ',
  route: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn – Hội An – Bà Nà Hills – rừng dừa Bảy Mẫu',
  summary: 'Bốn ngày khởi hành hàng ngày: Hội An về đêm, Bà Nà Hills, đi thúng chai rừng dừa Bảy Mẫu và một buổi tự do mua sắm. Chọn không khách sạn, 3 sao hoặc 4 sao.',
  days: [day1, dayBaNa, dayBayMau, dayEnd()],
  table: [2_290_000, 3_190_000, 3_640_000],
  foreign: 300_000,
  countries: ['Đà Nẵng', 'Hội An'],
  destinations: ['Bán đảo Sơn Trà', 'Ngũ Hành Sơn', 'Phố cổ Hội An', 'Bà Nà Hills', 'Rừng dừa Bảy Mẫu'],
  highlights: [...HOI_AN_HL, ...BA_NA_HL, 'Đi thúng chai rừng dừa Bảy Mẫu'],
  gallery: [G.banaCable, G.hoiAn, G.banaCastle, G.ladyBuddha, G.beach],
})

export const daNangCombo05 = combo({
  n: 17,
  code: 'COMBO-05',
  slug: 'combo-da-nang-hoi-an-ba-na-cu-lao-cham-4n3d',
  name: 'Combo Đà Nẵng – Hội An – Bà Nà – Cù Lao Chàm 4N3Đ',
  route: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn – Hội An – Bà Nà Hills – Cù Lao Chàm',
  summary: 'Bốn ngày khởi hành hàng ngày: Hội An về đêm, Bà Nà Hills, Cù Lao Chàm lặn ngắm san hô và một buổi tự do mua sắm. Chọn không khách sạn, 3 sao hoặc 4 sao.',
  days: [day1, dayBaNa, dayCuLaoCham, dayEnd()],
  table: [2_390_000, 3_290_000, 3_740_000],
  foreign: 300_000,
  countries: ['Đà Nẵng', 'Hội An'],
  destinations: ['Bán đảo Sơn Trà', 'Ngũ Hành Sơn', 'Phố cổ Hội An', 'Bà Nà Hills', 'Cù Lao Chàm'],
  highlights: [...HOI_AN_HL, ...BA_NA_HL, ...CLC_HL],
  gallery: [G.clcBeach, G.banaCastle, G.hoiAn, G.clcBoat, G.banaCable],
  hasCuLaoCham: true,
})

export const daNangCombo06 = combo({
  n: 18,
  code: 'COMBO-06',
  slug: 'combo-da-nang-hoi-an-ba-na-hue-4n3d',
  draft: true,
  name: 'Combo Đà Nẵng – Hội An – Bà Nà – Huế 4N3Đ',
  route: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn – Hội An – Bà Nà Hills – Huế',
  summary: 'Bốn ngày khởi hành hàng ngày: Hội An về đêm, Bà Nà Hills, Kinh thành Huế và một buổi tự do mua sắm. Chọn không khách sạn, 3 sao hoặc 4 sao.',
  days: [day1, dayBaNa, dayHue, dayEnd()],
  table: [2_490_000, 3_390_000, 3_840_000],
  foreign: 300_000,
  countries: ['Đà Nẵng', 'Hội An', 'Huế'],
  destinations: ['Bán đảo Sơn Trà', 'Ngũ Hành Sơn', 'Phố cổ Hội An', 'Bà Nà Hills', 'Kinh thành Huế'],
  highlights: [...HOI_AN_HL, ...BA_NA_HL, ...HUE_HL],
  gallery: [G.ngoMon, G.banaCable, G.hoiAn, G.thienMu, G.banaCastle],
  hasHue: true,
})

export const daNangCombo07 = combo({
  n: 19,
  code: 'COMBO-07',
  slug: 'combo-da-nang-hoi-an-ba-na-nui-than-tai-4n3d',
  draft: true,
  name: 'Combo Đà Nẵng – Hội An – Bà Nà – Núi Thần Tài 4N3Đ',
  route: 'Đà Nẵng – Sơn Trà – Ngũ Hành Sơn – Hội An – Bà Nà Hills – Núi Thần Tài',
  summary: 'Bốn ngày khởi hành hàng ngày: Hội An về đêm, Bà Nà Hills, một ngày tắm khoáng nóng Núi Thần Tài và một buổi tự do mua sắm. Chọn không khách sạn, 3 sao hoặc 4 sao.',
  days: [day1, dayBaNa, dayThanTai, dayEnd()],
  table: [2_650_000, 3_550_000, 4_000_000],
  foreign: 300_000,
  countries: ['Đà Nẵng', 'Hội An'],
  destinations: ['Bán đảo Sơn Trà', 'Ngũ Hành Sơn', 'Phố cổ Hội An', 'Bà Nà Hills', 'Núi Thần Tài'],
  highlights: [...HOI_AN_HL, ...BA_NA_HL, 'Tắm khoáng nóng Núi Thần Tài'],
  gallery: [G.mudBath, G.banaCable, G.hoiAn, G.banaCastle, G.beach],
})

export const daNangCombo08 = combo({
  n: 20,
  code: 'COMBO-08',
  slug: 'combo-da-nang-hoi-an-ba-na-cu-lao-cham-hue-5n4d',
  draft: true,
  name: 'Combo Đà Nẵng – Hội An – Bà Nà – Cù Lao Chàm – Huế 5N4Đ',
  route: 'Đà Nẵng – Hội An – Bà Nà Hills – Cù Lao Chàm – Huế',
  summary: 'Năm ngày miền Trung khởi hành hàng ngày: Hội An về đêm, Bà Nà Hills, Cù Lao Chàm, Kinh thành Huế và một buổi tự do mua sắm. Chọn không khách sạn, 3 sao hoặc 4 sao.',
  days: [day1, dayBaNa, dayCuLaoCham, dayHue, dayEnd()],
  table: [3_190_000, 4_390_000, 4_990_000],
  foreign: 400_000,
  countries: ['Đà Nẵng', 'Hội An', 'Huế'],
  destinations: ['Bán đảo Sơn Trà', 'Ngũ Hành Sơn', 'Phố cổ Hội An', 'Bà Nà Hills', 'Cù Lao Chàm', 'Kinh thành Huế'],
  highlights: [...HOI_AN_HL, ...BA_NA_HL, ...CLC_HL, ...HUE_HL],
  gallery: [G.banaCable, G.clcHero, G.hueHero, G.hoiAn, G.banaCastle, G.thienMu],
  hasCuLaoCham: true,
  hasHue: true,
})

export const daNangCombo09 = combo({
  n: 21,
  code: 'COMBO-09',
  slug: 'combo-da-nang-hoi-an-ba-na-hue-phong-nha-5n4d',
  draft: true,
  name: 'Combo Đà Nẵng – Hội An – Bà Nà – Huế – Phong Nha 5N4Đ',
  route: 'Đà Nẵng – Hội An – Bà Nà Hills – Huế – La Vang – Phong Nha',
  summary: 'Năm ngày qua ba tỉnh miền Trung, khởi hành hàng ngày: Hội An về đêm, Bà Nà Hills, Kinh thành Huế, Thánh địa La Vang và động Phong Nha. Chọn không khách sạn, 3 sao hoặc 4 sao.',
  days: [day1, dayBaNa, dayHueStay, dayPhongNha, dayEnd('Về Đà Nẵng (nếu nghỉ đêm tại Quảng Bình). ')],
  table: [4_590_000, 5_790_000, 6_390_000],
  foreign: 500_000,
  countries: ['Đà Nẵng', 'Hội An', 'Huế', 'Quảng Bình'],
  destinations: ['Phố cổ Hội An', 'Bà Nà Hills', 'Kinh thành Huế', 'Thánh địa La Vang', 'Động Phong Nha'],
  highlights: [...HOI_AN_HL, ...BA_NA_HL, ...HUE_HL, 'Thuyền trên sông Son vào động Phong Nha'],
  gallery: [G.phongNha, G.huePhongNha, G.banaCable, G.laVang, G.hoiAn, G.ngoMon],
  hasHue: true,
  hueQb: true,
})

// Huế – Phong Nha 2N1Đ: programme image only, no price in either table.
export const daNangHuePhongNha2n1d: GroupTour = {
  id: ID(22),
  market: 'DOMESTIC',
  slug: 'da-nang-hue-phong-nha-2n1d',
  name: 'Đà Nẵng – Huế – Phong Nha 2N1Đ',
  route: 'Đà Nẵng – Lăng Cô – Huế – La Vang – Phong Nha – Đà Nẵng',
  summary: 'Hai ngày từ Đà Nẵng: Lăng Cô, lăng Khải Định, Đại Nội, chùa Thiên Mụ, nghỉ đêm tại Huế; hôm sau Thánh địa La Vang và thuyền sông Son vào động Phong Nha.',
  durationDays: 2,
  durationNights: 1,
  departureCities: ['Đà Nẵng'],
  region: 'Miền Trung',
  countries: ['Huế', 'Quảng Bình'],
  destinations: ['Vịnh Lăng Cô', 'Lăng Khải Định', 'Đại Nội Huế', 'Chùa Thiên Mụ', 'Thánh địa La Vang', 'Động Phong Nha'],
  themes: ['Di sản Huế', 'Khởi hành hàng ngày', 'Động Phong Nha'],
  transportModes: ['BUS'],
  transportLegs: [],
  transportNote: 'Xe du lịch đời mới đón tại Đà Nẵng, thuyền du lịch trên sông Son.',
  hotelStarsMin: 3,
  hotelStarsMax: 3,
  hotelNote: 'Khách sạn 3 sao tại Huế.',
  highlights: ['Vịnh Lăng Cô, làng nghề tinh dầu tràm', 'Lăng Khải Định, Đại Nội, chùa Thiên Mụ', 'Nghỉ đêm tại Huế', 'Thánh địa La Vang', 'Thuyền ngược sông Son vào động Phong Nha'],
  itinerary: [
    {
      day: 1,
      title: 'Đà Nẵng – Kinh thành Huế',
      meals: 'Trưa',
      description:
        '07:30 xe và hướng dẫn viên đón khách đi Huế, ghé khu chế tác ngọc trai vịnh Lăng Cô và làng nghề tinh dầu tràm.\n10:30 lăng vua Khải Định.\n12:30 ăn trưa món Huế.\n13:30 Đại Nội.\n15:30 chùa Thiên Mụ.\n16:00 thưởng thức bánh kẹo, trà, rượu cung đình, mua đặc sản.\n16:30 nhận phòng khách sạn tại Huế, tự do (bữa tối tự túc).',
      overnight: 'Khách sạn 3 sao tại Huế',
    },
    {
      day: 2,
      title: 'Huế – La Vang – Phong Nha – Đà Nẵng',
      meals: 'Sáng, trưa',
      description:
        'Ăn sáng buffet, trả phòng, đi Quảng Bình; trên đường ghé Thánh địa La Vang.\n12:00 ăn trưa tại Phong Nha.\nChiều đi thuyền ngược dòng sông Son tham quan động Phong Nha.\n15:30 khởi hành về Đà Nẵng, kết thúc chương trình (bữa tối tự túc).',
    },
  ],
  includes: [
    'Xe du lịch đời mới',
    'Khách sạn 3 sao tại Huế',
    'Hướng dẫn viên',
    'Vé tham quan các điểm, vé thuyền Phong Nha',
    '2 bữa chính theo thực đơn, 1 bữa sáng buffet tại khách sạn',
    'Nước suối, khăn lạnh',
  ],
  excludes: ['Thuế VAT 8%', 'Các bữa ăn ngoài chương trình', 'Chi phí cá nhân'],
  childPolicy: ['Chính sách trẻ em: tư vấn viên báo khi giữ chỗ'],
  notes: [ORDER_NOTE, ID_NOTE],
  cancellationPolicy: CANCEL_GENERIC,
  gallery: [G.huePhongNha, G.phongNha, G.ngoMon, G.laVang],
  departures: [],
  priceOptions: [],
  recurrence: { pattern: 'DAILY', weekdays: [], note: 'Liên hệ để nhận giá và xác nhận ngày đi' },
  internalNote: 'Nguồn: ảnh chương trình Huế – Quảng Bình 2N1Đ. Cả hai bảng giá không có dòng 2N1Đ nên chưa đăng giá; khi có giá bảng thì cộng 250.000đ (người dùng 30/11). Ngày khởi hành để hàng ngày theo quy ước combo, cần xác nhận.',
  sourceRef: 'chương trình Huế – Quảng Bình 2N1Đ',
  isFeatured: false,
  position: 122,
  status: 'PUBLISHED',
}

export const daNangTours: GroupTour[] = [
  daNangBaNa,
  daNangCuLaoCham,
  daNangHoiAnAfternoon,
  daNangHue,
  daNangThanTai,
  daNangBayMau,
  daNangCity,
  daNangCombo01,
  daNangCombo02,
  daNangCombo03,
  daNangCombo012,
  daNangCombo013,
  daNangCombo04,
  daNangCombo05,
  daNangCombo06,
  daNangCombo07,
  daNangCombo08,
  daNangCombo09,
  daNangHuePhongNha2n1d,
]
