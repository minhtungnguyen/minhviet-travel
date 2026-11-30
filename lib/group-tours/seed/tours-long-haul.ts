import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'

/** Sri Lanka and Mỹ. Transcribed from tour-srilanka.docx and tour-my-hoa-anh-dao.docx (2026-11-30). */

export const sriLanka: GroupTour = {
  id: 'a7900000-0000-4000-8000-000000000003',
  market: 'INTERNATIONAL',
  slug: 'sri-lanka-colombo-sigiriya-kandy-nuwara-eliya',
  name: 'Sri Lanka, hòn ngọc Ấn Độ Dương: Colombo – Sigiriya – Kandy – Nuwara Eliya',
  route: 'Hà Nội/TP.HCM – Colombo – Negombo – Sigiriya – Minneriya – Kandy – Nuwara Eliya – Colombo',
  summary:
    'Bay Vietnam Airlines, nghỉ khách sạn 4 sao: núi đá Sư Tử Sigiriya, safari xe jeep ngắm voi ở Minneriya, chùa Răng Phật ở cố đô Kandy, đồi chè và thành phố cao nguyên Nuwara Eliya.',
  durationDays: 6,
  durationNights: 5,
  departureCities: ['Hà Nội', 'TP. Hồ Chí Minh'],
  region: 'Nam Á',
  countries: ['Sri Lanka'],
  destinations: ['Colombo', 'Negombo', 'Sigiriya', 'Minneriya', 'Kandy', 'Nuwara Eliya'],
  themes: ['Di sản', 'Thiên nhiên'],
  transportModes: ['FLIGHT', 'BUS'],
  carrier: 'Vietnam Airlines',
  transportLegs: [
    { code: 'VN215', from: 'Hà Nội (HAN)', to: 'TP.HCM (SGN)', departTime: '15:00', arriveTime: '17:10', note: 'Ngày 1, nối chuyến đi Colombo (đến 23:35)' },
    { code: 'VN210', from: 'Colombo (CMB)', to: 'TP.HCM (SGN)', departTime: '00:35', arriveTime: '07:15', note: 'Đêm ngày 5' },
    { code: 'VN210', from: 'TP.HCM (SGN)', to: 'Hà Nội (HAN)', departTime: '10:00', arriveTime: '12:10', note: 'Khách về Hà Nội' },
  ],
  transportNote: '7 kg xách tay, 23 kg ký gửi. Xe vận chuyển tham quan theo chương trình, safari bằng xe jeep 4x4.',
  hotelStarsMin: 4,
  hotelStarsMax: 4,
  hotelNote: '04 đêm khách sạn 4 sao, 2 khách/phòng, khách lẻ ghép phòng cùng giới tính.',
  groupSizeNote: 'Giá tour trọn gói áp dụng cho nhóm từ 15 khách.',
  singleSupplementNote: 'Chi phí phòng riêng tính thêm (nếu có).',
  highlights: [
    'Bay Vietnam Airlines',
    'Núi đá Sư Tử Sigiriya, di sản UNESCO',
    'Safari xe jeep ở Công viên quốc gia Minneriya',
    'Cố đô Kandy và chùa Răng Phật bên hồ Kandy',
    'Nhà máy và đồn điền chè ở Nuwara Eliya',
    'Khách sạn 4 sao gần thiên nhiên',
    'Thủ đô Colombo và mua sắm sản phẩm Sri Lanka',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hà Nội/TP.HCM – Colombo – Negombo',
      meals: 'Tối trên máy bay',
      description:
        '11:30 xe và hướng dẫn viên đón tại rạp xiếc Trung ương (67-69 Trần Nhân Tông, Hà Nội) ra Nội Bài, bay VN215 (15:00 – 17:10) vào TP.HCM nối chuyến đi Colombo.\n23:35 đến sân bay quốc tế Bandaranaike, xe đưa về Negombo nhận phòng.',
      overnight: 'Khách sạn 4 sao tại Negombo',
    },
    {
      day: 2,
      title: 'Negombo – Sigiriya',
      meals: 'Sáng, trưa, tối',
      description:
        'Đi Sigiriya. Tham quan Village Tour Hiriwadunna ở Habarana: đi xe bò kéo, chèo thuyền catamaran trên hồ, học nấu ăn cùng người dân và ăn trưa nấu bằng củi tại làng.\nChiều tham quan Sigiriya và núi đá Sư Tử: leo lên đỉnh pháo đài cao hơn 200 m, xem các bích họa cổ.\nĂn tối tại nhà hàng.',
      overnight: 'Khách sạn 4 sao tại Sigiriya',
    },
    {
      day: 3,
      title: 'Safari – Kandy',
      meals: 'Sáng (hộp), trưa, tối',
      description:
        'Safari bằng xe jeep tại Công viên quốc gia Minneriya, nổi tiếng với các đàn voi lớn.\nĂn trưa, đi Kandy, ghé vườn gia vị (Spice Garden).\nTham quan chùa Răng Phật (di sản UNESCO) bên hồ Kandy và bảo tàng Ngọc & Đá quý.\nĂn tối; nếu thời gian cho phép xem biểu diễn múa Kandyan.',
      overnight: 'Khách sạn 4 sao tại Kandy',
    },
    {
      day: 4,
      title: 'Kandy – Nuwara Eliya',
      meals: 'Sáng, trưa, tối',
      description:
        'Đi Nuwara Eliya, dọc đường tham quan:\n- Vườn thực vật hoàng gia Peradeniya\n- Đồn điền và nhà máy chè, xem quy trình sản xuất và thưởng trà Tích Lan\nĂn trưa. Chiều tham quan thành phố cao nguyên Nuwara Eliya (độ cao 1.868 m) với kiến trúc thuộc địa Anh.\nĂn tối.',
      overnight: 'Khách sạn 4 sao tại Nuwara Eliya',
    },
    {
      day: 5,
      title: 'Nuwara Eliya – Colombo – sân bay',
      meals: 'Sáng, trưa, tối',
      description:
        'Về Colombo, ăn trưa. Chiều tham quan chùa Gangaramaya, đền Hindu, nhà thờ Hồi giáo Jami Ul-Alfar, nhà thờ Hà Lan, khu Cinnamon Gardens, khu thương mại Fort, quảng trường Độc lập; mua sắm sản phẩm Sri Lanka.\nĂn tối, ra sân bay đáp chuyến bay VN210 (00:35 – 07:15).',
    },
    {
      day: 6,
      title: 'Colombo – Việt Nam',
      description:
        '07:15 hạ cánh Tân Sơn Nhất. Khách TP.HCM kết thúc chương trình.\nKhách Hà Nội nối chuyến VN210 (10:00 – 12:10) về Nội Bài, xe đưa về điểm đón ban đầu.',
    },
  ],
  includes: [
    'Xe đón tiễn sân bay Nội Bài',
    'Vé máy bay khứ hồi Vietnam Airlines Hà Nội/TP.HCM – Colombo, phụ thu nhiên liệu và thuế (7 kg xách tay, 23 kg ký gửi)',
    'Xe tham quan theo chương trình',
    'Visa nhập cảnh Sri Lanka',
    '04 đêm khách sạn 4 sao, 2 khách/phòng',
    'Các bữa trưa và tối tại nhà hàng địa phương',
    'Vé vào cổng tham quan (lần 1) và safari xe jeep 4x4 ở Minneriya',
    'Hướng dẫn viên địa phương và hướng dẫn viên Việt Nam suốt tuyến',
    'Bảo hiểm du lịch (tai nạn tối đa 400 triệu)',
    'Mũ và 1 chai nước/khách/ngày',
  ],
  excludes: [
    'Tip lái xe và hướng dẫn viên: 42 USD/khách',
    'Chi phí cá nhân, vé tham quan ngoài chương trình',
    'Chi phí phòng riêng (nếu có)',
    'Visa nhập lại Việt Nam cho Việt kiều có visa một lần',
  ],
  childPolicy: [
    'Dưới 2 tuổi: 30% giá người lớn',
    'Từ 2 đến dưới 6 tuổi: 70% giá người lớn (không có giường riêng)',
    'Từ 6 đến dưới 12 tuổi: 80% giá người lớn (không có giường riêng)',
    'Trẻ 2 – 11 tuổi có giường riêng: 90% giá người lớn',
    'Từ 12 tuổi: 100% giá người lớn',
  ],
  notes: [
    'Giá không áp dụng ngày lễ, Tết, cao điểm',
    'Khách ăn chay nên mang thêm đồ chay',
    'Phí visa không hoàn lại dù visa có được cấp hay không',
    'Hồ sơ visa: 2 ảnh 3,5 x 4,5 cm nền trắng, hộ chiếu còn hạn trên 6 tháng nộp trước 15 – 20 ngày',
    'Lịch trình có thể đổi thứ tự theo giờ bay, thời tiết nhưng đủ điểm tham quan',
  ],
  cancellationPolicy: [],
  priceOptions: [],
  gallery: [
    { src: '/images/tour-ghep/sri-lanka/01.webp', alt: 'Tượng Phật trắng trên đồi ở Sri Lanka lúc hoàng hôn' },
    { src: '/images/tour-ghep/sri-lanka/02.webp', alt: 'Bờ biển và khu nghỉ dưỡng ở Sri Lanka' },
    { src: '/images/tour-ghep/sri-lanka/03.webp', alt: 'Bảo tháp trắng ở Sri Lanka' },
  ],
  departures: [
    { departureDate: '2026-08-19', priceAdult: 29_990_000, priceChildNote: '70% – 80% không giường riêng, 90% có giường riêng (2 – 11 tuổi)', priceInfantNote: '30% giá người lớn', status: 'OPEN' },
    { departureDate: '2026-10-07', priceAdult: 29_990_000, priceChildNote: '70% – 80% không giường riêng, 90% có giường riêng (2 – 11 tuổi)', priceInfantNote: '30% giá người lớn', status: 'OPEN' },
    { departureDate: '2026-11-18', priceAdult: 29_990_000, priceChildNote: '70% – 80% không giường riêng, 90% có giường riêng (2 – 11 tuổi)', priceInfantNote: '30% giá người lớn', status: 'OPEN' },
    { departureDate: '2026-12-23', priceAdult: 33_990_000, priceChildNote: '70% – 80% không giường riêng, 90% có giường riêng (2 – 11 tuổi)', priceInfantNote: '30% giá người lớn', status: 'OPEN', note: 'Noel' },
    { departureDate: '2027-01-13', priceAdult: 32_990_000, priceChildNote: '70% – 80% không giường riêng, 90% có giường riêng (2 – 11 tuổi)', priceInfantNote: '30% giá người lớn', status: 'OPEN' },
    { departureDate: '2027-02-17', priceAdult: 33_990_000, priceChildNote: '70% – 80% không giường riêng, 90% có giường riêng (2 – 11 tuổi)', priceInfantNote: '30% giá người lớn', status: 'OPEN' },
  ],
  internalNote:
    'Nguồn: tour-srilanka.docx. Chốt 30/11: trẻ 2 – 11 tuổi có giường riêng = 90% giá người lớn; không giường riêng 70% (2 – dưới 6) và 80% (6 – dưới 12) theo mục giá trẻ em chi tiết. Ảnh trong file nhỏ (khoảng 450 px), nên bổ sung ảnh đẹp hơn. Ba ngày đầu (8, 10, 11/2026) đã qua, web tự ẩn.',
  sourceRef: 'tour-srilanka.docx',
  isFeatured: false,
  position: 3,
  status: 'PUBLISHED',
}

export const usaEastWest: GroupTour = {
  id: 'a7900000-0000-4000-8000-000000000005',
  market: 'INTERNATIONAL',
  slug: 'my-dong-tay-new-york-washington-las-vegas-san-francisco',
  name: 'Đông Tây nước Mỹ: New York – Washington DC – Las Vegas – Los Angeles – San Francisco',
  route:
    'New York – Philadelphia – Washington DC – Las Vegas – Grand Canyon – Los Angeles – San Diego – Solvang – San Francisco – Thung lũng Silicon',
  summary:
    'Hành trình 12 ngày qua 8 thành phố hai bờ Đông – Tây: tượng Nữ thần Tự do, Washington DC mùa hoa anh đào, Đại vực Grand Canyon, Las Vegas, Hollywood, làng Đan Mạch Solvang và Cầu Cổng Vàng.',
  durationDays: 12,
  durationNights: 11,
  departureCities: ['Hà Nội', 'TP. Hồ Chí Minh'],
  region: 'Châu Mỹ',
  countries: ['Mỹ'],
  destinations: ['New York', 'Philadelphia', 'Washington DC', 'Las Vegas', 'Grand Canyon', 'Los Angeles', 'San Diego', 'Solvang', 'San Francisco', 'San Jose'],
  themes: ['Hoa anh đào', 'Mua sắm'],
  transportModes: ['FLIGHT', 'BUS'],
  carrier: 'China Airlines / Cathay Pacific',
  transportLegs: [
    { from: 'Hà Nội/TP.HCM', to: 'New York (JFK)', note: 'Nối chuyến qua Đài Bắc hoặc Hong Kong, đến New York trong ngày khởi hành' },
    { from: 'Washington DC', to: 'Las Vegas', note: 'Chặng nội địa Mỹ, ngày 4' },
    { from: 'San Francisco', to: 'Hà Nội/TP.HCM', note: 'Bay đêm ngày 10, nối chuyến qua Đài Bắc hoặc Hong Kong, về ngày 12' },
  ],
  transportNote: 'Quốc tế: 2 kiện ký gửi 23 kg/kiện. Chặng nội địa: 1 kiện 23 kg. Xe theo tiêu chuẩn Hoa Kỳ.',
  hotelStarsMin: 3,
  hotelStarsMax: 4,
  hotelNote: 'Khách sạn 3–4 sao thuộc hệ thống Hilton, IHG, MGM hoặc Sheraton, 2 người/phòng.',
  groupSizeNote: 'Giá áp dụng cho đoàn từ 10 người lớn.',
  singleSupplementNote: 'Có phụ thu phòng đơn, tư vấn viên báo mức cụ thể khi giữ chỗ.',
  highlights: [
    'Hàng không China Airlines hoặc Cathay Pacific',
    'Khách sạn 3–4 sao hệ thống Hilton, MGM, IHG',
    'Vé du thuyền tượng Nữ thần Tự do và vé Đại vực Grand Canyon',
    'Washington DC: Nhà Trắng, Điện Capitol, hoa anh đào quanh hồ Tidal Basin',
    '01 bữa tôm hùm kiểu Mỹ (45 USD)',
    'Tư vấn và hỗ trợ thủ tục visa Mỹ',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hà Nội/TP.HCM – Đài Bắc/Hong Kong – New York',
      description:
        'Lựa chọn 1, khởi hành từ Việt Nam: 07:30 xe đưa đoàn ra sân bay, bay nối chuyến qua Đài Bắc hoặc Hong Kong; 20:20 hạ cánh sân bay JFK, nhận phòng.\nLựa chọn 2, tự túc đến Mỹ: xe đón miễn phí tại JFK lúc 21:00 cùng ngày.\nDo chênh lệch múi giờ, đoàn đến New York trong cùng ngày khởi hành.',
      overnight: 'New York',
    },
    {
      day: 2,
      title: 'New York – City tour – Tượng Nữ thần Tự do',
      meals: 'Sáng, trưa, tối',
      description:
        '- Tượng Nữ thần Tự do (đã gồm vé du thuyền)\n- Phố Wall, tượng bò Charging Bull, Đài tưởng niệm 11/9\nĂn trưa, tiếp tục:\n- Trụ sở Liên Hợp Quốc, Rockefeller Center, Đại lộ 5\n- Quảng trường Thời Đại\n(Chụp ảnh bên ngoài các điểm.)',
      overnight: 'New York',
    },
    {
      day: 3,
      title: 'New York – Philadelphia – Washington DC',
      meals: 'Sáng, trưa, tối',
      description:
        'Đi Philadelphia (khoảng 2 giờ 30 phút): Xưởng đúc tiền (nếu được vào), Independence Hall, Chuông Tự do.\nĂn trưa, đi Washington DC, dừng mua sắm tại Christiana Mall (bang Delaware, miễn thuế) nếu thời gian cho phép.',
      overnight: 'Washington DC',
    },
    {
      day: 4,
      title: 'Washington DC – Las Vegas',
      meals: 'Sáng, trưa, tối',
      description:
        'Tham quan (chụp ảnh bên ngoài): Nhà Trắng, Điện Capitol, Đài tưởng niệm Lincoln, Bức tường đen tưởng niệm cựu binh.\nĂn trưa, tham quan Bảo tàng Tự nhiên (nếu thời gian cho phép).\n19:45 bay đi Las Vegas.',
      overnight: 'Las Vegas',
    },
    {
      day: 5,
      title: 'Las Vegas – Grand Canyon – Night tour',
      meals: 'Sáng, trưa, tối',
      description:
        '- Hồ Lake Mead\n- Đại vực Grand Canyon (tour trực thăng mua thêm)\nĂn trưa tại nhà hàng bên trong Grand Canyon. Chiều về Las Vegas: biển Welcome to Las Vegas, khu Luxor, Mandalay Bay.\nTối: 1 giờ night tour miễn phí hoặc tự chọn show diễn.',
      overnight: 'Las Vegas',
    },
    {
      day: 6,
      title: 'Seven Magic Mountains – Quận Cam',
      meals: 'Sáng, trưa, tối',
      description:
        'Về Los Angeles bằng xe (khoảng 5 giờ): công trình nghệ thuật Seven Magic Mountains, mua sắm tại Outlet.\nĂn trưa bò Mỹ. Chiều về Quận Cam, tham quan trung tâm thương mại Phước Lộc Thọ. Ăn tối nhà hàng Việt.',
      overnight: 'Quận Cam',
    },
    {
      day: 7,
      title: 'Los Angeles – San Diego',
      meals: 'Sáng, trưa, tối',
      description:
        'Đi San Diego: bảo tàng tàu sân bay USS Midway (bên ngoài), tượng chàng lính và cô y tá.\nĂn trưa, dạo phố cổ Old Town. Tùy chọn đi Tijuana (Mexico) tự túc từ 150 USD/khách.\nVề Los Angeles, ăn tối nhà hàng Việt.',
      overnight: 'Quận Cam',
    },
    {
      day: 8,
      title: 'Hollywood – Solvang',
      meals: 'Sáng, trưa, tối',
      description: 'Đại lộ Danh vọng Hollywood, nhà hát Dolby.\nĂn trưa khu Hollywood, đi Solvang, làng cổ Đan Mạch giữa California.',
      overnight: 'Solvang',
    },
    {
      day: 9,
      title: 'Solvang – San Jose – Thung lũng Silicon',
      meals: 'Sáng, trưa, tối',
      description:
        'Ngắm bình minh ở Solvang, đi về phía San Francisco (khoảng 4 giờ). Ăn trưa tại khu cộng đồng Việt ở San Jose.\nChiều: Thung lũng Silicon, chụp ảnh trước Google, Apple; Vietnam Town và mua sắm.',
      overnight: 'San Jose',
    },
    {
      day: 10,
      title: 'San Francisco – Cầu Cổng Vàng – sân bay',
      meals: 'Sáng, trưa, tối',
      description:
        'Cầu Cổng Vàng, đường hoa Lombard, Bến Ngư Phủ, đỉnh Twin Peaks (nếu thời tiết tốt).\nĂn tối nhà hàng Việt, 19:00 ra sân bay San Francisco bay đêm về Việt Nam.',
      overnight: 'Trên máy bay',
    },
    { day: 11, title: 'Trên máy bay', description: 'Vượt tuyến đổi ngày, ăn nghỉ trên máy bay.', overnight: 'Trên máy bay' },
    {
      day: 12,
      title: 'Đài Bắc/Hong Kong – Hà Nội/TP.HCM',
      description: 'Nối chuyến tại Đài Bắc hoặc Hong Kong, về Nội Bài hoặc Tân Sơn Nhất vào buổi trưa. Kết thúc chương trình.',
    },
  ],
  includes: [
    'Vé máy bay quốc tế China Airlines/Cathay Pacific, 2 kiện 23 kg',
    'Vé máy bay nội địa Washington DC – Las Vegas, 1 kiện 23 kg',
    'Thuế sân bay, phụ thu nhiên liệu (có thể thay đổi theo hãng)',
    'Khách sạn 3–4 sao hệ thống Hilton, IHG, MGM hoặc Sheraton, 2 người/phòng',
    'Các bữa ăn 25 – 35 USD/người/bữa; 1 bữa tôm hùm 45 USD/khách',
    'Xe đón tiễn sân bay Nội Bài; xe theo tiêu chuẩn Hoa Kỳ',
    'Bảo hiểm du lịch mức 50.000 USD',
    'Vé tượng Nữ thần Tự do, Đại vực Grand Canyon',
    'Hướng dẫn viên tiếng Việt từ Việt Nam',
    '2 chai nước/người/ngày tại Mỹ',
    'Thuế',
  ],
  excludes: [
    'Phụ thu phòng đơn cho toàn hành trình',
    'Chi phí cá nhân, hành lý quá cước',
    'Lệ phí xin visa Mỹ 6.000.000đ (không hoàn lại)',
    'Tip hướng dẫn viên và lái xe nước ngoài: 120 USD/khách/hành trình',
    'Chi phí đổi ngày, đổi chặng bay, ngoài giờ (nếu có yêu cầu)',
  ],
  childPolicy: ['Dưới 12 tuổi: 90% giá người lớn, ngủ chung giường người lớn', 'Từ 12 tuổi: tính như người lớn'],
  notes: [
    'Quy trình visa: gửi thông tin DS-160 và ảnh 5x5, ký hợp đồng và đặt cọc 25.000.000đ/khách, phỏng vấn tại Hà Nội hoặc TP.HCM',
    'Không đạt visa: hoàn cọc sau khi trừ phí dịch vụ visa 6.000.000đ/người. Đạt visa nhưng không đi: phụ thu thêm 5.000.000đ/khách',
    'Khách từ 70 tuổi nên có người thân đi cùng, phụ thu bảo hiểm và hạn mức bồi thường giảm 50%',
    'Không nhận khách mang thai từ 5 tháng hoặc từ 80 tuổi trở lên',
    'Nhận phòng tại Mỹ sau 15:00, trả phòng trước 12:00',
    'Đoàn dưới 10 khách có thể dời ngày sau khi thỏa thuận với khách',
  ],
  cancellationPolicy: [],
  priceOptions: [],
  gallery: [
    { src: '/images/tour-ghep/my-dong-tay/01.webp', alt: 'Đường hoa Lombard ở San Francisco' },
    { src: '/images/tour-ghep/my-dong-tay/02.webp', alt: 'Cối xay gió ở làng Đan Mạch Solvang' },
    { src: '/dest-usa.webp', alt: 'Nước Mỹ' },
  ],
  departures: [
    { departureDate: '2027-03-15', status: 'OPEN' },
    { departureDate: '2027-04-05', status: 'OPEN' },
    { departureDate: '2027-05-09', status: 'OPEN' },
  ],
  internalNote:
    'Nguồn: tour-my-hoa-anh-dao.docx. File KHÔNG có giá tour (web hiện Liên hệ báo giá) và ngày khởi hành chỉ ghi "15/3, 5/4, 9/5" không có năm: theo trả lời 30/11 là năm 2027, giữ đúng số liệu file. Phụ thu phòng đơn ghi "24.000.0000 VNĐ" (không rõ số), web ghi chung. Ảnh trong file phần lớn là ảnh đoàn khách của nhà cung cấp, chỉ dùng 2 ảnh phong cảnh.',
  sourceRef: 'tour-my-hoa-anh-dao.docx',
  isFeatured: false,
  position: 5,
  status: 'PUBLISHED',
}
