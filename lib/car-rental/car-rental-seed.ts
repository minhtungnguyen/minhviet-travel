import type { CarRentalContent } from '@/lib/car-rental/car-rental-content'

type Route = CarRentalContent['routeBoard']['routes'][number]

/** Xe ghép: price per seat, and for 2 seats booked together. Selling prices (owner, 06/12/2026). */
function ghep(id: string, from: string, to: string, seat: [number, number?], twoSeats: [number, number?]): Route {
  return {
    id,
    mode: 'ghep',
    from,
    to,
    bothWays: true,
    vehicles: '',
    priceMin: seat[0],
    priceMax: seat[1],
    twoSeatMin: twoSeats[0],
    twoSeatMax: twoSeats[1],
    priceConfirmed: true,
    schedule: '',
    note: '',
    show: true,
  }
}

/** Bao xe: price per car per trip, lowest to highest depending on the car size. */
function bao(id: string, from: string, to: string, vehicles: string, price: [number, number?], bothWays = true): Route {
  return {
    id,
    mode: 'bao',
    from,
    to,
    bothWays,
    vehicles,
    priceMin: price[0],
    priceMax: price[1],
    priceConfirmed: true,
    schedule: '',
    note: '',
    show: true,
  }
}

/**
 * Bao xe route whose price is not certain yet (owner 07/12/2026: anything
 * unsure shows "Liên hệ báo giá"). No price is stored, so nothing is guessed.
 */
function baoContact(id: string, from: string, to: string, vehicles: string, bothWays = true): Route {
  return { ...bao(id, from, to, vehicles, [0], bothWays), priceMin: undefined, priceMax: undefined, priceConfirmed: false }
}

const k = (thousands: number) => thousands * 1000

export const carRentalSeed: CarRentalContent = {
  seo: {
    title: 'Thuê xe du lịch, xe ghép, bao xe, đưa đón sân bay | Minh Việt Travel',
    description:
      'Đặt xe ghép, bao xe 5 – 45 chỗ, đưa đón sân bay Nội Bài và thuê xe tự lái tại Hải Phòng qua Minh Việt Travel. Tư vấn và điều phối xe từ đối tác vận tải, xác nhận giá trước khi đi.',
  },
  contact: {
    hotline: '0906 001 359',
    zaloHref: 'https://zalo.me/0906001359',
  },
  hero: {
    eyebrow: 'Thuê xe cùng Minh Việt',
    title: 'Đặt xe du lịch và xe đoàn',
    accent: 'cùng Minh Việt Travel',
    description:
      'Minh Việt tư vấn và điều phối phương tiện từ đối tác vận tải theo tuyến đường, lịch trình và số lượng khách. Bạn gửi hành trình, chuyên viên tìm xe phù hợp và báo giá trước khi chốt.',
    chips: ['Xe ghép & bao xe', 'Xe 5 – 45 chỗ', 'Đưa đón sân bay Nội Bài', 'Điều hành 24/7'],
    images: [{ src: '/images/thue-xe/dau-trang-thue-xe.webp', alt: 'Xe đa dụng màu đen đỗ bên đường trong thành phố (ảnh minh họa)' }],
    searchTitle: 'Bạn cần đi đâu?',
    searchButton: 'Tìm xe',
    quoteButton: 'Nhận báo giá',
    searchNote: 'Đây là yêu cầu báo giá, chưa phải xác nhận đặt xe. Chuyên viên sẽ xác nhận xe, giá và giờ đón với bạn.',
  },
  notice: {
    show: true,
    text: 'Giá trên trang là giá tham khảo theo tuyến, có thể thay đổi theo ngày đi, giờ đón và loại xe. Giá và chỗ chỉ chắc chắn khi chuyên viên Minh Việt xác nhận với bạn.',
  },
  modes: {
    eyebrow: 'Hình thức dịch vụ',
    title: 'Chọn cách đi hợp với bạn',
    description: 'Đi một mình hay cả đoàn, đi tuyến cố định hay theo lịch trình riêng, Minh Việt điều phối xe phù hợp.',
    items: [
      {
        mode: 'ghep',
        icon: 'users',
        title: 'Xe ghép',
        tagline: 'Đặt chỗ trên tuyến có lịch chạy',
        description: 'Bạn đặt một hoặc vài ghế trên xe chạy tuyến cố định, đi cùng khách khác. Tiết kiệm khi đi ít người.',
        priceBasis: 'Giá theo ghế',
        points: ['Có giá cho 1 ghế và 2 ghế', 'Đón trả theo điểm thống nhất khi đặt', 'Hợp khi đi 1 – 2 người'],
        ctaLabel: 'Đặt ghế',
      },
      {
        mode: 'bao',
        icon: 'car',
        title: 'Bao xe',
        tagline: 'Thuê nguyên xe cho riêng bạn',
        description: 'Cả xe chỉ chở nhóm của bạn, giờ đi do bạn chọn. Hợp gia đình, nhóm bạn, khách công tác.',
        priceBasis: 'Giá theo xe, theo chuyến',
        points: ['Xe 5, 7, 9, 16 chỗ', 'Xe 29 – 45 chỗ cho đoàn: liên hệ báo giá', 'Giờ đón theo yêu cầu'],
        ctaLabel: 'Bao xe',
      },
      {
        mode: 'san-bay',
        icon: 'plane',
        title: 'Đưa đón sân bay',
        tagline: 'Hải Phòng ⇄ sân bay Nội Bài',
        description: 'Đón hoặc tiễn sân bay theo giờ bay, chọn loại xe theo số người và hành lý.',
        priceBasis: 'Giá theo xe, 1 chiều',
        points: ['Xe 7 chỗ, 8 chỗ, Limousine 9 – 16 chỗ', 'Báo giờ bay khi đặt'],
        ctaLabel: 'Đặt đưa đón',
      },
      {
        mode: 'tu-lai',
        icon: 'key',
        title: 'Thuê xe tự lái',
        tagline: 'Xe điện VinFast VF 3 tại Hải Phòng',
        description: 'Tự lái xe điện nhỏ gọn đi lại trong thành phố, thuê theo ngày, tuần hoặc tháng.',
        priceBasis: 'Giá theo ngày, tuần, tháng',
        points: ['Khu vực nội thành Hải Phòng', 'Có giao nhận xe'],
        ctaLabel: 'Thuê tự lái',
      },
    ],
  },
  routeBoard: {
    eyebrow: 'Tuyến phổ biến',
    title: 'Tuyến xe ghép và bao xe',
    description:
      'Lọc theo hình thức và điểm đi, điểm đến. Chưa thấy tuyến của bạn? Cứ gửi yêu cầu, chuyên viên sẽ báo giá riêng.',
    areaNote: 'Nhận chuyển tuyến Nam Định – Thái Bình – Hải Phòng – Quảng Ninh – Hà Nội – Nội Bài và ngược lại.',
    noPriceLabel: 'Liên hệ báo giá',
    priceNote: 'Giá tham khảo. Xác nhận giá và chỗ với chuyên viên.',
    routes: [
      ghep('ghep-hai-phong-ha-long', 'Hải Phòng', 'Hạ Long', [k(300)], [k(400)]),
      ghep('ghep-ha-noi-hai-phong', 'Hà Nội', 'Hải Phòng', [k(450), k(500)], [k(750)]),
      ghep('ghep-ha-noi-ha-long', 'Hà Nội', 'Hạ Long', [k(500), k(550)], [k(850)]),
      ghep('ghep-ha-noi-cam-pha', 'Hà Nội', 'Cẩm Phả', [k(550), k(600)], [k(950)]),
      ghep('ghep-ha-noi-van-don', 'Hà Nội', 'Vân Đồn', [k(650)], [k(1050)]),
      ghep('ghep-ha-noi-hai-ha-mong-cai', 'Hà Nội', 'Hải Hà – Móng Cái', [k(650), k(750)], [k(1150)]),
      ghep('ghep-ha-noi-dong-trieu-uong-bi', 'Hà Nội', 'Đông Triều – Uông Bí', [k(350), k(450)], [k(650), k(750)]),
      ghep('ghep-nam-dinh-hai-phong', 'Nam Định', 'Hải Phòng', [k(400), k(450)], [k(650), k(750)]),
      ghep('ghep-nam-dinh-quang-ninh', 'Nam Định', 'Quảng Ninh', [k(500), k(550)], [k(850)]),
      ghep('ghep-nam-dinh-ha-noi', 'Nam Định', 'Hà Nội', [k(300)], [k(550)]),
      ghep('ghep-thai-binh-ha-noi', 'Thái Bình', 'Hà Nội', [k(300)], [k(550)]),
      ghep('ghep-thai-binh-hai-phong', 'Thái Bình', 'Hải Phòng', [k(350), k(400)], [k(500), k(550)]),
      ghep('ghep-thai-binh-quang-ninh', 'Thái Bình', 'Quảng Ninh', [k(450)], [k(750)]),
      ghep('ghep-hai-phong-quang-ninh', 'Hải Phòng', 'Quảng Ninh', [k(300)], [k(400)]),

      // Two different prices in the source tables: not certain.
      baoContact('bao-hai-phong-ha-long', 'Hải Phòng', 'Hạ Long', 'Xe 5 – 16 chỗ'),
      bao('bao-ha-noi-hai-phong', 'Hà Nội', 'Hải Phòng', 'Xe 5 – 9 chỗ', [k(950), k(1050)]),
      bao('bao-ha-noi-ha-long', 'Hà Nội', 'Hạ Long', 'Xe 5 – 9 chỗ', [k(1150), k(1250)]),
      bao('bao-ha-noi-cam-pha', 'Hà Nội', 'Cẩm Phả', 'Xe 5 – 9 chỗ', [k(1350), k(1450)]),
      bao('bao-ha-noi-van-don', 'Hà Nội', 'Vân Đồn', 'Xe 5 – 9 chỗ', [k(1550), k(1650)]),
      // Three price levels, car size per level unknown: not certain.
      baoContact('bao-ha-noi-hai-ha-mong-cai', 'Hà Nội', 'Hải Hà – Móng Cái', 'Xe 5 – 9 chỗ'),
      baoContact('bao-ha-noi-dong-trieu-uong-bi', 'Hà Nội', 'Đông Triều – Uông Bí', 'Xe 5 – 9 chỗ'),
      bao('bao-hai-phong-mong-cai', 'Hải Phòng', 'Móng Cái', 'Xe 5 – 9 chỗ', [k(1450), k(1550)]),
      // Direction not confirmed in the source: not certain.
      baoContact('bao-ha-long-mong-cai', 'Hạ Long', 'Móng Cái', 'Xe 5 – 9 chỗ', false),
      baoContact('bao-nam-dinh-ha-noi', 'Nam Định', 'Hà Nội', 'Xe 5 – 16 chỗ'),
      bao('bao-thai-binh-ha-noi', 'Thái Bình', 'Hà Nội', 'Xe 5 – 16 chỗ', [k(950), k(1050)]),
      baoContact('bao-ha-long-thai-binh', 'Hạ Long', 'Thái Bình', 'Xe 5 – 16 chỗ', false),
      bao('bao-ha-long-nam-dinh', 'Hạ Long', 'Nam Định', 'Xe 5 – 16 chỗ', [k(1150), k(1350)]),
      bao('bao-hai-phong-thai-binh', 'Hải Phòng', 'Thái Bình', 'Xe 5 – 16 chỗ', [k(550), k(750)]),
      bao('bao-hai-phong-nam-dinh', 'Hải Phòng', 'Nam Định', 'Xe 5 – 16 chỗ', [k(850), k(1050)]),
    ],
  },
  vehicles: {
    eyebrow: 'Nhóm xe',
    title: 'Xe theo số khách',
    description:
      'Đội xe đến từ nhiều đối tác vận tải nên mẫu xe cụ thể có thể khác nhau. Chuyên viên báo rõ loại xe trước khi bạn xác nhận.',
    items: [
      {
        id: 'xe-5-cho',
        seats: 5,
        title: 'Xe 5 chỗ',
        examples: '',
        luggage: '',
        amenities: [],
        serves: 'Xe ghép và bao xe các tuyến Hà Nội, Hải Phòng, Quảng Ninh, Nam Định, Thái Bình.',
        priceBasis: 'Có giá tham khảo theo tuyến',
        modes: ['bao', 'ghep'],
        images: [{ src: '/images/thue-xe/xe-5-cho-sedan.webp', alt: 'Xe sedan 5 chỗ màu bạc (ảnh minh họa)', credit: 'Ảnh: EurovisionNim, CC BY-SA 4.0, Wikimedia (đã chỉnh sửa)' }],
      },
      {
        id: 'xe-7-cho',
        seats: 7,
        title: 'Xe 7 – 8 chỗ',
        examples: 'Mitsubishi Xpander, VinFast Limo Green, Toyota 8 chỗ, Kia Carnival, Kia Sedona, VinFast VF 9',
        luggage: 'Hành lý nhiều có thể xếp nóc (xe 7 chỗ đưa đón sân bay)',
        amenities: [],
        serves: 'Bao xe theo tuyến, đưa đón sân bay Nội Bài, gia đình và nhóm nhỏ.',
        priceBasis: 'Có giá tham khảo theo tuyến',
        modes: ['bao', 'san-bay'],
        images: [{ src: '/images/thue-xe/xe-7-cho-mpv.webp', alt: 'Xe MPV 7 chỗ màu đỏ (ảnh minh họa)', credit: 'Ảnh: Captainmorlypogi1959, CC BY-SA 4.0, Wikimedia (đã chỉnh sửa)' }],
      },
      {
        id: 'xe-9-cho',
        seats: 9,
        title: 'Xe 9 chỗ Limousine',
        examples: '',
        luggage: '',
        amenities: [],
        serves: 'Bao xe theo tuyến, đưa đón sân bay, khách công tác cần xe rộng.',
        priceBasis: 'Có giá tham khảo theo tuyến',
        modes: ['bao', 'san-bay'],
        images: [{ src: '/images/thue-xe/xe-9-cho-limousine.webp', alt: 'Xe van cao cấp nhiều chỗ màu đen (ảnh minh họa)' }],
      },
      {
        id: 'xe-16-cho',
        seats: 16,
        title: 'Xe 16 chỗ',
        examples: '',
        luggage: '',
        amenities: [],
        serves: 'Nhóm 10 – 15 khách, bao xe liên tỉnh, đưa đón sân bay (Limousine 11 – 16 chỗ).',
        priceBasis: 'Có giá tham khảo theo tuyến',
        modes: ['bao', 'san-bay'],
        images: [{ src: '/images/thue-xe/xe-16-cho.webp', alt: 'Xe khách 16 chỗ màu bạc (ảnh minh họa)', credit: 'Ảnh: Ethan Llamas, CC BY-SA 4.0, Wikimedia (đã chỉnh sửa)' }],
      },
      {
        id: 'xe-29-cho',
        seats: 29,
        title: 'Xe 29 chỗ',
        examples: '',
        luggage: '',
        amenities: [],
        serves: 'Đoàn công ty, hội nghị, team building, đưa đón theo lịch trình.',
        priceBasis: 'Liên hệ báo giá',
        modes: ['bao'],
        images: [{ src: '/images/thue-xe/xe-29-cho.webp', alt: 'Xe khách cỡ nhỏ khoảng 29 chỗ, cửa lên xuống mở (ảnh minh họa)', credit: 'Ảnh: Ethan Llamas, CC BY-SA 4.0, Wikimedia (đã chỉnh sửa)' }],
      },
      {
        id: 'xe-35-cho',
        seats: 35,
        title: 'Xe 35 chỗ',
        examples: '',
        luggage: '',
        amenities: [],
        serves: 'Đoàn công ty, tour đoàn, sự kiện, MICE.',
        priceBasis: 'Liên hệ báo giá',
        modes: ['bao'],
        images: [{ src: '/images/thue-xe/xe-35-cho.webp', alt: 'Xe khách cỡ trung khoảng 35 chỗ màu trắng (ảnh minh họa)', credit: 'Ảnh: Ki hoon, CC BY-SA 4.0, Wikimedia (đã chỉnh sửa)' }],
      },
      {
        id: 'xe-45-cho',
        seats: 45,
        title: 'Xe 45 chỗ',
        examples: '',
        luggage: '',
        amenities: [],
        serves: 'Đoàn lớn, company trip, hội nghị nhiều xe.',
        priceBasis: 'Liên hệ báo giá',
        modes: ['bao'],
        images: [{ src: '/images/thue-xe/xe-45-cho.webp', alt: 'Xe khách du lịch 45 chỗ màu trắng (ảnh minh họa)', credit: 'Ảnh: Ki hoon, CC BY-SA 4.0, Wikimedia (đã chỉnh sửa)' }],
      },
    ],
  },
  airport: {
    eyebrow: 'Đưa đón sân bay',
    title: 'Hải Phòng ⇄ sân bay Nội Bài',
    description: 'Giá theo xe cho 1 chiều. Báo giờ bay và số hành lý khi đặt để chuyên viên chọn xe phù hợp.',
    items: [
      {
        id: 'noi-bai-7-cho',
        from: 'Hải Phòng',
        to: 'Sân bay Nội Bài',
        vehicle: 'Xe 7 chỗ',
        examples: 'Mitsubishi Xpander, VinFast Limo Green',
        note: 'Hành lý nhiều có thể xếp nóc xe',
        price: k(1250),
        unit: '1 chiều',
        priceConfirmed: true,
      },
      {
        id: 'noi-bai-8-cho',
        from: 'Hải Phòng',
        to: 'Sân bay Nội Bài',
        vehicle: 'Xe 7 – 8 chỗ rộng',
        examples: 'Toyota 8 chỗ, Kia Carnival, Kia Sedona, VinFast VF 9',
        note: '',
        price: k(1550),
        unit: '1 chiều',
        priceConfirmed: true,
      },
      {
        id: 'noi-bai-limousine',
        from: 'Hải Phòng',
        to: 'Sân bay Nội Bài',
        vehicle: 'Limousine 9, 11, 16 chỗ',
        examples: '',
        note: '',
        price: k(2050),
        unit: '1 chiều',
        priceConfirmed: true,
      },
    ],
  },
  selfDrive: {
    show: true,
    eyebrow: 'Thuê xe tự lái',
    title: 'Tự lái xe điện VinFast VF 3',
    description: 'Xe điện nhỏ gọn, tiết kiệm, hợp đi lại trong thành phố và đi ngắn ngày.',
    vehicleName: 'VinFast VF 3',
    area: 'Khu vực nội thành Hải Phòng',
    images: [{ src: '/images/thue-xe/thue-xe-tu-lai-vf3.webp', alt: 'Xe điện VinFast VF 3 màu vàng, nhìn từ phía trước (ảnh minh họa)' }],
    dailyRates: [
      { label: 'Thứ 2 – Thứ 6', price: k(450), unit: '/ngày' },
      { label: 'Thứ 7 – Chủ nhật', price: k(550), unit: '/ngày' },
      { label: 'Ngày lễ', price: k(650), unit: '/ngày' },
    ],
    longRates: [
      { label: '1 tuần', price: k(2850) },
      { label: '2 tuần', price: k(5050) },
      { label: '3 tuần', price: k(7050) },
      { label: '1 tháng', price: k(9050) },
    ],
    specs: [
      { label: 'Quãng đường mỗi lần sạc', value: 'Khoảng 210 km' },
      // Free km / extra-km basis not confirmed (per day or per rental): not certain.
      { label: 'Km miễn phí, phí vượt km', value: 'Liên hệ báo giá' },
    ],
    delivery: [
      { label: 'Giao nhận xe trong phạm vi 5 km (2 chiều)', value: '100.000đ' },
      { label: 'Giao nhận xe trong phạm vi 10 km (2 chiều)', value: '200.000đ' },
    ],
    terms: 'Phí giao nhận áp dụng khi đặt cọc bằng xe máy. Giấy tờ và thủ tục nhận xe: chuyên viên hướng dẫn khi xác nhận.',
    ctaLabel: 'Đặt thuê VF 3',
  },
  business: {
    eyebrow: 'Cho doanh nghiệp',
    title: 'Xe cho công ty, đoàn khách và sự kiện',
    description: 'Minh Việt điều phối xe theo lịch trình của doanh nghiệp, từ một chuyến đón chuyên gia đến nhiều xe cho cả đoàn.',
    items: [
      { icon: 'plane', title: 'Đưa đón sân bay, chuyên gia', description: 'Đón tiễn khách, chuyên gia và đối tác theo giờ bay.' },
      { icon: 'party', title: 'Hội nghị, sự kiện, MICE, team building', description: 'Xe đưa đón khách mời và đoàn tham dự theo lịch chương trình.' },
      { icon: 'bus', title: 'Company trip, đoàn khách', description: 'Xe 16 – 45 chỗ cho chuyến du lịch công ty và đoàn đông người.' },
      { icon: 'calendar', title: 'Xe theo lịch trình doanh nghiệp', description: 'Xe cho chuyến công tác, khảo sát, đưa đón theo lịch đặt trước.' },
    ],
    ctaLabel: 'Gửi nhu cầu doanh nghiệp',
  },
  process: {
    eyebrow: 'Quy trình',
    title: 'Đặt xe qua Minh Việt thế nào?',
    steps: [
      { title: 'Gửi yêu cầu', description: 'Điểm đón, điểm đến, ngày giờ, số khách và hành lý.' },
      { title: 'Xác nhận xe và giá', description: 'Chuyên viên kiểm tra xe với đối tác và báo giá cho bạn.' },
      { title: 'Bạn xác nhận', description: 'Bạn đồng ý xe, giá và giờ đón thì mới chốt chuyến.' },
      { title: 'Điều phối chuyến đi', description: 'Minh Việt gửi thông tin xe, tài xế và điểm đón trước giờ đi.' },
      { title: 'Hỗ trợ hành trình', description: 'Có thay đổi giữa đường, gọi hotline để được hỗ trợ.' },
    ],
  },
  policies: {
    eyebrow: 'Chính sách',
    title: 'Giá, đổi hủy và phụ phí',
    description: 'Mỗi chuyến có điều kiện riêng theo đối tác vận tải. Chuyên viên báo rõ trước khi bạn xác nhận.',
    items: [
      { title: 'Giá đã gồm gì', text: 'Đang thống nhất với đối tác, sẽ cập nhật.', show: false },
      { title: 'Đổi, hủy chuyến', text: 'Đang thống nhất với đối tác, sẽ cập nhật.', show: false },
      { title: 'Thời gian chờ', text: 'Đang thống nhất với đối tác, sẽ cập nhật.', show: false },
      { title: 'Cầu đường, bến bãi, phụ phí', text: 'Đang thống nhất với đối tác, sẽ cập nhật.', show: false },
    ],
  },
  faq: {
    eyebrow: 'Hỏi đáp',
    title: 'Câu hỏi thường gặp',
    items: [
      {
        question: 'Xe có phải của Minh Việt Travel không?',
        answer:
          'Minh Việt Travel là đại lý tư vấn, phân phối và điều phối xe từ mạng lưới đối tác vận tải. Bạn đặt dịch vụ qua Minh Việt, chuyên viên chọn xe phù hợp và theo dõi chuyến đi cùng bạn.',
      },
      {
        question: 'Xe ghép và bao xe khác nhau thế nào?',
        answer:
          'Xe ghép: bạn đặt ghế trên xe chạy tuyến, đi cùng khách khác, giá tính theo ghế. Bao xe: bạn thuê nguyên xe cho nhóm mình, giá tính theo xe và theo chuyến.',
      },
      {
        question: 'Gửi yêu cầu xong là đã đặt được xe chưa?',
        answer:
          'Chưa. Yêu cầu của bạn là yêu cầu báo giá. Chuyên viên sẽ kiểm tra xe, báo giá và giờ đón; chuyến đi chỉ được chốt khi bạn xác nhận.',
      },
      {
        question: 'Giá trên trang đã là giá cuối cùng chưa?',
        answer:
          'Đây là giá tham khảo theo tuyến. Giá có thể thay đổi theo ngày đi, giờ đón, loại xe và điểm đón trả. Chuyên viên sẽ báo giá chính xác cho chuyến của bạn.',
      },
      {
        question: 'Tôi cần xe 29, 35 hoặc 45 chỗ thì sao?',
        answer: 'Xe đoàn lớn được báo giá riêng theo lịch trình. Gửi yêu cầu kèm số khách và lịch trình, chuyên viên sẽ liên hệ báo giá.',
      },
      {
        question: 'Tuyến tôi cần không có trong danh sách?',
        answer: 'Bạn vẫn gửi yêu cầu bình thường. Danh sách chỉ là các tuyến phổ biến; chuyên viên sẽ tìm xe và báo giá cho tuyến của bạn.',
      },
    ],
  },
  quote: {
    eyebrow: 'Nhận báo giá',
    title: 'Gửi hành trình, nhận báo giá xe',
    description: 'Điền hành trình và cách liên hệ. Chuyên viên Minh Việt sẽ gọi hoặc nhắn Zalo để xác nhận xe và giá.',
    submitLabel: 'Gửi yêu cầu báo giá',
    nextSteps: 'Chuyên viên sẽ liên hệ để xác nhận xe, giá và giờ đón. Chuyến đi chỉ được chốt khi bạn đồng ý.',
  },
}
