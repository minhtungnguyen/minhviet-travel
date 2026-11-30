import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * Nhật Bản, Đài Loan, Hàn Quốc. Transcribed from the programme files the
 * business sent on 2026-11-30 (tour-nhat-ban-hoa-anh-dao.docx,
 * tour-dai-loan.docx, tour-han-quoc-truot-tuyet.docx). Prices are the retail
 * prices printed in those files; nothing is estimated.
 */

const CHILD_IN_BED_WITH_PARENTS = 'ngủ chung giường với bố mẹ'

export const japanSakura: GroupTour = {
  id: 'a7900000-0000-4000-8000-000000000001',
  market: 'INTERNATIONAL',
  slug: 'nhat-ban-mua-hoa-anh-dao-osaka-phu-si-tokyo',
  name: 'Nhật Bản mùa hoa anh đào: Osaka – Shirakawago – Phú Sĩ – Tokyo',
  route: 'Hà Nội – Nagoya – Nara – Osaka – Shirakawago – Takayama – Matsumoto – Núi Phú Sĩ – Tokyo',
  summary:
    'Bay thẳng Vietnam Airlines đúng mùa hoa anh đào: làng cổ Shirakawago, phố cổ Takayama, núi Phú Sĩ và làng Oshino Hakkai, công viên Ueno, tắm Onsen và thưởng thức bò Hida.',
  durationDays: 6,
  durationNights: 5,
  departureCities: ['Hà Nội'],
  region: 'Đông Bắc Á',
  countries: ['Nhật Bản'],
  destinations: ['Nara', 'Osaka', 'Shirakawago', 'Takayama', 'Matsumoto', 'Núi Phú Sĩ', 'Tokyo'],
  themes: ['Hoa anh đào', 'Di sản', 'Ẩm thực'],
  transportModes: ['FLIGHT', 'BUS'],
  carrier: 'Vietnam Airlines',
  transportLegs: [
    { code: 'VN348', from: 'Hà Nội (HAN)', to: 'Nagoya (NGO)', departTime: '00:15', arriveTime: '06:30', note: 'Bay đêm ngày 1, đến sáng ngày 2' },
    { code: 'VN385', from: 'Tokyo Haneda (HND)', to: 'Hà Nội (HAN)', departTime: '16:35', arriveTime: '19:55', note: 'Ngày 6' },
  ],
  transportNote: '10 kg hành lý xách tay, 23 kg ký gửi chiều đi và 46 kg ký gửi chiều về (02 kiện).',
  hotelStarsMin: 3,
  hotelStarsMax: 4,
  hotelNote: 'Khách sạn 3–4 sao, 2 khách/phòng; lẻ người ngủ ghép phòng 3. Mùa hoa anh đào khách sạn có thể ở xa trung tâm.',
  groupSizeNote: 'Giá áp dụng cho đoàn ghép từ 25 khách. Đoàn khởi hành khi đủ số khách tối thiểu.',
  singleSupplementNote: 'Phụ thu phòng đơn 6.000.000đ/tour (khi không ghép được phòng).',
  highlights: [
    'Bay thẳng Vietnam Airlines, 10 kg xách tay + 23 kg ký gửi chiều đi, 46 kg (2 kiện) chiều về',
    'Làng cổ Shirakawago và phố cổ Takayama',
    'Núi Phú Sĩ (lên trạm số 5 nếu thời tiết đẹp) và làng cổ Oshino Hakkai',
    'Ngắm hoa anh đào tại công viên Ueno',
    'Thưởng thức bò Hida, cua tuyết, thuyền Sashimi, kem phủ vàng và rượu Nhật',
    'Xem Geisha show, mặc Yukata và tắm suối khoáng nóng Onsen',
    'Hướng dẫn viên Việt Nam theo đoàn suốt tuyến',
    'Bảo hiểm du lịch quốc tế mức cao nhất 20.000 USD/trường hợp',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hà Nội – Nagoya',
      meals: 'Ăn trên máy bay',
      description:
        '20:30 tập trung tại Công viên Thống Nhất (Hà Nội). Xe và hướng dẫn viên đưa đoàn ra sân bay Nội Bài, đáp chuyến bay VN348 đi Nagoya (00:15 – 06:30).',
      overnight: 'Nghỉ đêm trên máy bay',
    },
    {
      day: 2,
      title: 'Nagoya – Nara – Osaka',
      meals: 'Trưa, tối',
      description:
        '06:30 đến sân bay quốc tế Nagoya, làm thủ tục nhập cảnh, xe đón đoàn đi Nara:\n- Công viên Deer Park (Lộc Uyển), chụp ảnh cùng đàn hươu đã được thuần hóa\n- Đền Todaiji, di sản thế giới UNESCO, tòa nhà gỗ lớn nhất thế giới\n- Lâu đài Osaka, một trong Tam đại danh thành của Nhật Bản, xung quanh là công viên hoa anh đào (chụp ảnh bên ngoài, tùy thời tiết)\nĂn tối tại nhà hàng, về khách sạn nhận phòng. Tự do khám phá thành phố về đêm.',
      overnight: 'Khách sạn tại Gifu',
    },
    {
      day: 3,
      title: 'Gifu – Shirakawago – Takayama – Matsumoto',
      meals: 'Sáng, trưa, tối',
      description:
        'Trả phòng, đi Gifu tham quan làng cổ Shirakawago dưới chân núi Haku-san, những ngôi nhà gỗ mái dốc gasshō-zukuri lợp cỏ tranh.\nĂn trưa với bò Hida, đặc sản vùng Gifu.\nChiều tham quan phố cổ Takayama và khu phố cổ Sanno Machi.\nĂn tối tại nhà hàng địa phương, di chuyển về Matsumoto nhận phòng.',
      overnight: 'Khách sạn tại Matsumoto',
    },
    {
      day: 4,
      title: 'Matsumoto – Phú Sĩ',
      meals: 'Sáng, trưa, tối',
      description:
        'Trả phòng, ăn trưa rồi khởi hành đi Phú Sĩ:\n- Núi Phú Sĩ: nếu thời tiết đẹp, đoàn lên trạm số 5; tự do tham quan, mua sắm khu vực Phú Sĩ\n- Làng cổ Oshino Hakkai với tám hồ nước nuôi bằng nước tuyết tan từ đỉnh Phú Sĩ\n- Mua sắm tại Gotemba Premium Outlet (nếu còn thời gian)\nĂn tối, trải nghiệm tắm Onsen.',
      overnight: 'Khách sạn 3 sao khu vực Phú Sĩ',
    },
    {
      day: 5,
      title: 'Phú Sĩ – Tokyo',
      meals: 'Sáng, trưa, tối',
      description:
        'Di chuyển về Tokyo, ăn trưa tại nhà hàng địa phương. Chiều tham quan:\n- Công viên Ueno, điểm ngắm hoa anh đào nổi tiếng của Tokyo (cuối tháng 3 đến đầu tháng 4)\n- Mua sắm đồ điện tử, gia dụng, mỹ phẩm tại Akihabara hoặc khu Ginza (nếu còn thời gian)\nĂn tối tại nhà hàng địa phương.',
      overnight: 'Khách sạn tại Tokyo',
    },
    {
      day: 6,
      title: 'Tokyo – Hà Nội',
      meals: 'Sáng, trưa',
      description:
        'Trả phòng, tham quan:\n- Chùa Asakusa Kannon và phố mua sắm Nakamise\n- Vịnh Odaiba, cầu Rainbow, bản sao tượng Nữ thần Tự do tại Odaiba Seaside Park\n- Ngắm tháp Tokyo Skytree từ sông Sumida (không bao gồm vé lên tháp)\nĂn trưa, ra sân bay Haneda đáp chuyến bay VN385 về Hà Nội (16:35 – 19:55). Xe đưa đoàn về điểm đón ban đầu.',
    },
  ],
  includes: [
    'Vé máy bay khứ hồi Vietnam Airlines: 2 kiện ký gửi 23 kg, 7 kg xách tay',
    'Xe đưa đón theo lịch trình',
    'Khách sạn 3–4 sao, 2 khách/phòng (lẻ người ngủ ghép 3, trẻ em ngủ chung với bố mẹ)',
    'Hướng dẫn viên tiếng Việt suốt tuyến',
    'Các bữa ăn theo chương trình (1.700 – 2.750 JPY/bữa)',
    'Vé tham quan các điểm theo lịch trình',
    'Phí làm visa và thư mời từ Nhật Bản',
    'Bảo hiểm du lịch quốc tế tối đa 20.000 USD/trường hợp (không áp dụng từ 80 tuổi)',
    'Quà tặng du lịch',
  ],
  excludes: [
    'Tip hướng dẫn viên và lái xe: 42 USD/khách (bắt buộc theo thông lệ quốc tế)',
    'Chi phí cá nhân, đồ uống',
    'Phụ thu phòng đơn 6.000.000đ/tour',
    'Thuế VAT',
    'Các chi phí không liệt kê trong mục bao gồm',
  ],
  childPolicy: [
    'Dưới 2 tuổi: 30% giá tour người lớn, ăn ngủ cùng bố mẹ, ngồi cùng bố mẹ trên máy bay',
    'Từ 2 đến dưới 10 tuổi: 85% giá tour người lớn, có suất ăn và chỗ ngồi riêng, ngủ chung giường với bố mẹ (tối đa 1 trẻ/phòng)',
    'Từ 10 tuổi trở lên: 100% giá tour người lớn',
  ],
  notes: [
    'Hộ chiếu còn hạn trên 6 tháng tính đến ngày về Việt Nam; trẻ em cũng phải có hộ chiếu',
    'Hồ sơ visa Nhật: hộ chiếu, 2 ảnh 3,5 x 4,5 nền trắng, xác nhận số dư tối thiểu 120 triệu/người, sao kê 6 tháng, giấy tờ chứng minh công việc',
    'Lịch khởi hành có thể dời nếu 10 ngày trước ngày đi đoàn chưa đủ số khách tối thiểu, hoặc gặp bất khả kháng',
    'Khách từ 70 đến dưới 75 tuổi ký cam kết sức khỏe; từ 75 tuổi cần giấy khám sức khỏe và người thân dưới 60 tuổi đi cùng',
    'Không nhận khách mang thai từ 5 tháng trở lên',
    'Hoa nở sớm hay muộn phụ thuộc thời tiết, đây là yếu tố bất khả kháng',
    'Thứ tự điểm tham quan có thể thay đổi nhưng đảm bảo đủ điểm',
  ],
  cancellationPolicy: [
    'Hủy trước 30 ngày: 30% tổng giá tour',
    'Hủy trước 15 ngày: 50% tổng giá tour',
    'Hủy trước 6 – 14 ngày: 75% tổng giá tour',
    'Hủy trước 2 – 5 ngày: 90% tổng giá tour',
    'Hủy vào ngày khởi hành: 100% giá tour',
  ],
  gallery: [
    { src: '/images/tour-ghep/nhat-ban-hoa-anh-dao/01.webp', alt: 'Hoa anh đào hai bên kênh ở Tokyo, tháp Tokyo phía xa' },
    { src: '/images/tour-ghep/nhat-ban-hoa-anh-dao/02.webp', alt: 'Núi Phú Sĩ và hoa anh đào' },
    { src: '/images/tour-ghep/nhat-ban-hoa-anh-dao/03.webp', alt: 'Nhà mái tranh làng cổ Shirakawago mùa xuân' },
    { src: '/images/tour-ghep/nhat-ban-hoa-anh-dao/04.webp', alt: 'Thuyền trên hào nước giữa hai hàng anh đào ở Tokyo' },
    { src: '/images/tour-ghep/nhat-ban-hoa-anh-dao/05.webp', alt: 'Vịnh Odaiba, cầu Rainbow và tượng Nữ thần Tự do' },
  ],
  departures: [
    { departureDate: '2027-03-18', priceAdult: 41_900_000, priceChildNote: '85% giá người lớn', priceInfantNote: '30% giá người lớn', status: 'OPEN' },
    { departureDate: '2027-03-31', priceAdult: 47_900_000, priceChildNote: '85% giá người lớn', priceInfantNote: '30% giá người lớn', status: 'OPEN' },
  ],
  internalNote:
    'Nguồn: tour-nhat-ban-hoa-anh-dao.docx. Tên chương trình ghi "Hà Nội – Osaka – Kyoto..." nhưng chuyến bay đến Nagoya và lịch trình ngày 3 ghi "Kyoto – Gifu – Matsumoto" mà không có điểm Kyoto: theo trả lời 30/11, web ghi chung: bỏ Kyoto khỏi tên và tiêu đề ngày 3. File ghi tối thiểu 15 khách (mục lưu ý) và 16 khách (ghi chú cuối): web ghi "đủ số khách tối thiểu".',
  sourceRef: 'tour-nhat-ban-hoa-anh-dao.docx',
  isFeatured: true,
  position: 1,
  status: 'PUBLISHED',
}

export const taiwan: GroupTour = {
  id: 'a7900000-0000-4000-8000-000000000002',
  market: 'INTERNATIONAL',
  slug: 'dai-loan-cao-hung-dai-trung-dai-bac',
  name: 'Đài Loan: Cao Hùng – Đài Trung – Đài Bắc',
  route: 'Hà Nội – Cao Hùng – Hồ Nhật Nguyệt – Đài Trung – Thập Phần – Đài Bắc – Hà Nội',
  summary:
    'Bay Vietnam Airlines vào Cao Hùng, ra Đài Bắc nên đỡ khoảng 320 km đường xe. Du thuyền hồ Nhật Nguyệt, thả đèn trời ở phố cổ Thập Phần, tàu nhỏ Ô Lai và chợ đêm Tây Môn Đình.',
  durationDays: 5,
  durationNights: 4,
  departureCities: ['Hà Nội'],
  region: 'Đông Bắc Á',
  countries: ['Đài Loan'],
  destinations: ['Cao Hùng', 'Hồ Nhật Nguyệt', 'Đài Trung', 'Thập Phần', 'Đài Bắc', 'Ô Lai'],
  themes: ['Ẩm thực', 'Thiên nhiên'],
  transportModes: ['FLIGHT', 'BUS'],
  carrier: 'Vietnam Airlines',
  transportLegs: [
    { code: 'VN584', from: 'Hà Nội (HAN)', to: 'Cao Hùng (KHH)', departTime: '07:30', arriveTime: '10:50', note: 'Ngày 1' },
    { code: 'VN577', from: 'Đài Bắc (TPE)', to: 'Hà Nội (HAN)', departTime: '13:10', arriveTime: '15:25', note: 'Ngày 5' },
  ],
  transportNote: '7 kg xách tay + 23 kg ký gửi. Xe du lịch máy lạnh đời mới suốt chương trình.',
  hotelNote: '04 đêm khách sạn tại Đài Loan: 2 đêm Đài Bắc, 2 đêm Đài Trung và Cao Hùng; 2 người/phòng, lẻ ở 3 người/phòng.',
  groupSizeNote: 'Áp dụng cho đoàn ghép từ 25 khách.',
  singleSupplementNote: 'Phụ thu phòng đơn 140 USD/khách.',
  highlights: [
    'Đường bay vào Cao Hùng, ra Đài Bắc: bớt khoảng 320 km và 5 giờ ngồi xe',
    'Du thuyền trên hồ Nhật Nguyệt',
    'Thả đèn trời ước nguyện ở phố cổ Thập Phần (4 khách/đèn)',
    'Đi tàu nhỏ khứ hồi ở Ô Lai và tàu điện ngầm ga Formosa (Cao Hùng)',
    'Tặng 1 bữa lẩu buffet Shabu (15 USD), 1 bữa beefsteak (12 USD) và 1 ly trà sữa Đài Loan',
    'Lớp học làm bánh dứa Đài Loan',
    'Chợ đêm và phố đi bộ Tây Môn Đình',
    'Bảo hiểm du lịch quốc tế 10.000 USD/vụ',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hà Nội – Cao Hùng',
      meals: 'Trưa, tối',
      description:
        '04:00 xe và hướng dẫn viên đón đoàn ra sân bay Nội Bài, đáp chuyến bay VN584 (07:30 – 10:50) đi Cao Hùng.\nĂn trưa tại nhà hàng địa phương, tham quan:\n- Phật Quang Sơn với tượng Phật đồng cao 108 m\n- Đầm Liên Trì và tháp Long Hổ\n- Trung tâm âm nhạc đương đại Cao Hùng (bên ngoài)\n- Ga tàu điện ngầm Formosa với mái vòm kính Dome of Light\nTối thưởng thức beefsteak Đài Loan, nhận phòng.',
      overnight: 'Khách sạn tại Cao Hùng',
    },
    {
      day: 2,
      title: 'Hồ Nhật Nguyệt – Đài Trung',
      meals: 'Sáng, trưa, tối',
      description:
        'Ăn sáng buffet, trả phòng:\n- Du thuyền trên hồ Nhật Nguyệt, hồ nước tự nhiên lớn nhất Đài Loan\n- Miếu Văn Võ bên bờ bắc hồ\nĂn trưa, di chuyển về Đài Trung (khoảng 200 km):\n- Trung tâm nghiên cứu nấm Linh chi\n- Cửa hàng trà, thưởng thức trà Ô Long\nĂn tối tại nhà hàng địa phương.',
      overnight: 'Khách sạn tại Đài Trung',
    },
    {
      day: 3,
      title: 'Phố cổ Thập Phần – Taipei 101 – Đài Bắc',
      meals: 'Sáng, trưa, tối',
      description:
        'Ăn sáng buffet, trả phòng:\n- Lớp học làm bánh dứa đặc sản\n- Phố cổ Thập Phần, thả đèn trời ước nguyện (4 khách/đèn)\nĂn trưa, chiều tham quan:\n- Tòa tháp Taipei 101 (vé lên đỉnh tháp tự túc)\n- Cửa hàng đá quý\nTối ăn lẩu buffet Đài Loan.',
      overnight: 'Khách sạn tại Đài Bắc',
    },
    {
      day: 4,
      title: 'Phố cổ Ô Lai – Tây Môn Đình',
      meals: 'Sáng, trưa, tối',
      description:
        'Ăn sáng buffet:\n- Phố cổ Ô Lai bên suối, các cửa hàng đồ thổ dân, thủ công\n- Đi tàu nhỏ khứ hồi duy nhất còn lại ở Đài Loan qua rừng và thung lũng sông\nĂn trưa, chiều:\n- Cửa hàng phong thủy tỳ hưu\n- Ẩm thực đường phố và mua sắm ở phố đi bộ Tây Môn Đình\nĂn tối tại nhà hàng địa phương.',
      overnight: 'Khách sạn tại Đài Bắc',
    },
    {
      day: 5,
      title: 'Đài tưởng niệm Trung Chính – Hà Nội',
      meals: 'Sáng, trưa trên máy bay',
      description:
        'Ăn sáng, trả phòng, tham quan Đài tưởng niệm Trung Chính và quảng trường 25 ha.\nRa sân bay Đào Viên đáp chuyến bay VN577 (13:10 – 15:25) về Hà Nội. Xe đón về điểm hẹn.',
    },
  ],
  includes: [
    'Vé máy bay khứ hồi Vietnam Airlines HAN/KHH – TPE/HAN (7 kg xách tay + 23 kg ký gửi)',
    'Xe đón tiễn sân bay Nội Bài khứ hồi',
    'Xe du lịch máy lạnh đời mới suốt chương trình',
    '04 đêm khách sạn tại Đài Loan, 2 người/phòng (lẻ ở 3 người/phòng)',
    '08 bữa chính + 04 bữa sáng tại khách sạn',
    'Tặng 1 bữa beefsteak 12 USD và 1 bữa lẩu buffet 15 USD',
    'Vé tham quan, vé tàu Ô Lai theo lịch trình',
    'Hướng dẫn viên tiếng Việt suốt tuyến',
    'Bảo hiểm du lịch mức cao nhất 10.000 USD',
    'Visa du lịch Đài Loan (visa Quan Hồng)',
  ],
  excludes: [
    'Hộ chiếu còn hạn trên 6 tháng + 2 ảnh 4 x 6 cm',
    'Phụ thu phòng đơn 140 USD/khách',
    'Chi phí cá nhân, ăn uống, vận chuyển ngoài chương trình',
    'Visa tái nhập Việt Nam (khách ngoại kiều) hoặc chi phí cho khách không đủ điều kiện visa Quan Hồng',
    'Visa Đài Loan dán trong hộ chiếu: 90 USD',
    'Tip hướng dẫn viên và tài xế: 5 USD x 5 ngày = 25 USD/khách',
  ],
  childPolicy: [
    'Dưới 2 tuổi: 25% giá tour, ngủ chung giường với người lớn',
    'Từ 2 đến dưới 10 tuổi: 90% giá tour, ngủ chung giường với người lớn; mỗi người lớn đi kèm 1 trẻ, mỗi phòng tối đa 1 trẻ',
  ],
  notes: [
    'Chương trình có các điểm mua sắm: phong thủy, bánh dứa, trà Ô Long, nấm Linh chi, đá quý. Không tham gia: phụ thu 50 USD/khách/điểm, riêng cửa hàng tỳ hưu 60 USD/khách/điểm',
    'Giá áp dụng cho khách quốc tịch Việt Nam; hộ chiếu nước ngoài phụ thu 100 USD/khách',
    'Không nhận khách từng lao động tại Đài Loan hoặc đang lao động, học tập tại Đài Loan',
    'Khách mang thai cần ý kiến bác sĩ; khách dưới 18 tuổi cần bố mẹ, người thân đi cùng hoặc giấy ủy quyền',
    'Cung cấp mặt hộ chiếu và giấy tờ ngay khi đăng ký để kiểm tra điều kiện visa',
    'Thứ tự điểm tham quan có thể thay đổi nhưng đảm bảo đủ điểm',
  ],
  cancellationPolicy: ['Điều kiện hoàn, hủy theo hợp đồng ký khi đặt tour; tư vấn viên gửi chi tiết khi giữ chỗ.'],
  gallery: [
    { src: '/images/tour-ghep/dai-loan/05.webp', alt: 'Cổng Đài tưởng niệm Trung Chính' },
    { src: '/images/tour-ghep/dai-loan/01.webp', alt: 'Du thuyền hồ Nhật Nguyệt lúc hoàng hôn' },
    { src: '/images/tour-ghep/dai-loan/02.webp', alt: 'Thả đèn trời ở phố cổ Thập Phần' },
    { src: '/images/tour-ghep/dai-loan/03.webp', alt: 'Tàu nhỏ Ô Lai' },
    { src: '/images/tour-ghep/dai-loan/04.webp', alt: 'Tháp Long Hổ ở đầm Liên Trì, Cao Hùng' },
    { src: '/images/tour-ghep/dai-loan/06.webp', alt: 'Tháp Taipei 101' },
  ],
  departures: [
    { departureDate: '2026-11-03', priceAdult: 14_990_000, priceChildNote: '90% giá người lớn', priceInfantNote: '25% giá người lớn', status: 'OPEN' },
    { departureDate: '2026-11-10', priceAdult: 14_990_000, priceChildNote: '90% giá người lớn', priceInfantNote: '25% giá người lớn', status: 'OPEN' },
    { departureDate: '2026-12-08', priceAdult: 14_990_000, priceChildNote: '90% giá người lớn', priceInfantNote: '25% giá người lớn', status: 'OPEN' },
    { departureDate: '2026-12-15', priceAdult: 14_990_000, priceChildNote: '90% giá người lớn', priceInfantNote: '25% giá người lớn', status: 'OPEN' },
    { departureDate: '2027-01-12', priceAdult: 14_990_000, priceChildNote: '90% giá người lớn', priceInfantNote: '25% giá người lớn', status: 'OPEN' },
    { departureDate: '2027-01-19', priceAdult: 14_990_000, priceChildNote: '90% giá người lớn', priceInfantNote: '25% giá người lớn', status: 'OPEN' },
    { departureDate: '2027-03-02', priceAdult: 16_490_000, priceChildNote: '90% giá người lớn', priceInfantNote: '25% giá người lớn', status: 'OPEN' },
    { departureDate: '2027-03-16', priceAdult: 16_490_000, priceChildNote: '90% giá người lớn', priceInfantNote: '25% giá người lớn', status: 'OPEN' },
  ],
  internalNote:
    'Nguồn: tour-dai-loan.docx. File không ghi hạng sao khách sạn và không có điều kiện hủy. Ảnh đầu file có logo, địa chỉ và mã QR của nhà cung cấp: KHÔNG dùng. Hai ngày tháng 11/2026 đã qua, web tự ẩn.',
  sourceRef: 'tour-dai-loan.docx',
  isFeatured: false,
  position: 2,
  status: 'PUBLISHED',
}

export const koreaSki: GroupTour = {
  id: 'a7900000-0000-4000-8000-000000000004',
  market: 'INTERNATIONAL',
  slug: 'han-quoc-seoul-truot-tuyet-lotte-world',
  name: 'Hàn Quốc mùa đông: Seoul – trượt tuyết Elysian – Lotte World',
  route: 'Hà Nội – Incheon – Seoul – Elysian Gangchon – Seoul – Hà Nội',
  summary:
    'Hành trình mùa Noel và Tết Dương lịch: tháp Namsan, làng Hanok Namsangol, khu trượt tuyết Elysian Gangchon, Lotte World, cung điện Gyeongbok và phố mua sắm Myeongdong.',
  durationDays: 5,
  durationNights: 4,
  departureCities: ['Hà Nội'],
  region: 'Đông Bắc Á',
  countries: ['Hàn Quốc'],
  destinations: ['Seoul', 'Incheon', 'Elysian Gangchon'],
  themes: ['Trượt tuyết', 'Noel & Năm mới'],
  transportModes: ['FLIGHT', 'BUS'],
  carrier: 'Sun PhuQuoc Airways',
  transportLegs: [
    { code: '9G410', from: 'Hà Nội (HAN)', to: 'Incheon (ICN)', departTime: '16:20', arriveTime: '22:45', note: 'Ngày 1' },
    { code: '9G411', from: 'Incheon (ICN)', to: 'Hà Nội (HAN)', departTime: '00:15', arriveTime: '03:10', note: 'Đêm ngày 4, về sáng ngày 5' },
  ],
  transportNote: '20 kg ký gửi (1 kiện) + 7 kg xách tay.',
  hotelStarsMin: 3,
  hotelStarsMax: 3,
  hotelNote:
    'Khách sạn 3 sao, 2 người/phòng. Dự kiến Incheon: SR Hotel, Stella Hotel, Air Sky. Seoul: Ramada, Golden City, Marinabay, Denim.',
  groupSizeNote: 'Áp dụng cho đoàn khách ghép lẻ.',
  singleSupplementNote: 'Phụ thu phòng đơn 5.500.000đ/người/tour.',
  highlights: [
    'Khu trượt tuyết Elysian Gangchon, có thuê dụng cụ và khu hướng dẫn cho người mới',
    'Công viên giải trí Lotte World và thư viện Starfield',
    'Cung điện Gyeongbok, Nhà Xanh và Bảo tàng dân gian',
    'Tháp Namsan và làng Hanok Namsangol',
    'Học làm Kim chi, mặc Hanbok chụp ảnh',
    'Mua sắm ở Myeongdong',
  ],
  itinerary: [
    {
      day: 1,
      title: 'Hà Nội – Incheon',
      meals: 'Tối trên máy bay',
      description:
        '13:00 xe đón tại điểm hẹn trong trung tâm Hà Nội ra sân bay Nội Bài (nhà ga T2), đáp chuyến bay 9G410 lúc 16:20 đi Hàn Quốc.\n22:45 đến sân bay quốc tế Incheon, nhập cảnh.',
      overnight: 'Khách sạn 3 sao tại Incheon',
    },
    {
      day: 2,
      title: 'Tháp Namsan – Khu trượt tuyết Elysian – Seoul',
      meals: 'Sáng, trưa, tối',
      description:
        '- Tháp Namsan, ngắm toàn cảnh Seoul (không bao gồm vé lên tháp)\n- Làng Hanok Namsangol với năm ngôi nhà cổ thời Joseon\n- Khu trượt tuyết Elysian Gangchon: trượt tuyết, chơi tuyết, chụp ảnh; có dịch vụ thuê dụng cụ, phù hợp người mới\nĂn tối tại nhà hàng địa phương.',
      overnight: 'Khách sạn tại Seoul',
    },
    {
      day: 3,
      title: 'Seoul – City tour – Lotte World',
      meals: 'Sáng, trưa, tối',
      description:
        '- Trung tâm nhân sâm Quốc gia\n- Trung tâm mỹ phẩm miễn thuế, hướng dẫn trang điểm\n- Học làm Kim chi, mặc Hanbok chụp ảnh\nĂn trưa, tiếp tục:\n- Công viên giải trí Lotte World (Lotte World Adventure trong nhà và Magic Island ngoài trời)\n- Thư viện Starfield\nĂn tối.',
      overnight: 'Khách sạn 3 sao tại Seoul',
    },
    {
      day: 4,
      title: 'Seoul – City tour',
      meals: 'Sáng, trưa, tối',
      description:
        '- Cửa hàng tinh dầu thông đỏ, cửa hàng sâm tươi\n- Cung điện Gyeongbok\n- Bảo tàng dân gian Quốc gia\n- Nhà Xanh (Dinh Tổng thống)\n- Phố mua sắm Myeongdong\nĂn tối, ghé siêu thị trên đường ra sân bay Incheon, đáp chuyến bay 9G411 (00:15 – 03:10) về Việt Nam.',
    },
    {
      day: 5,
      title: 'Về Hà Nội',
      meals: 'Suất ăn nhẹ trên máy bay',
      description: '03:10 về đến sân bay Nội Bài, xe đưa đoàn về điểm hẹn ban đầu.',
    },
  ],
  includes: [
    'Vé máy bay khứ hồi Sun PhuQuoc Airways Hà Nội – Seoul – Hà Nội (20 kg ký gửi/1 kiện + 7 kg xách tay)',
    'Xe đón tiễn sân bay Nội Bài',
    'Khách sạn 3 sao, 2 người/phòng (lẻ nam/nữ ở phòng 3); trẻ em ngủ chung với bố mẹ',
    'Các bữa ăn theo chương trình',
    'Phí dịch thuật công chứng và lệ phí visa Hàn Quốc',
    'Xe đưa đón, tham quan theo chương trình',
    'Hướng dẫn viên suốt chương trình',
    'Vé vào cửa các điểm theo chương trình (lần đầu)',
    'Bảo hiểm du lịch quốc tế',
    '01 chai nước/khách/ngày',
  ],
  excludes: [
    'Chi phí làm hộ chiếu',
    'Tip hướng dẫn viên và lái xe: 6 USD/người/ngày',
    'Vé trượt tuyết (nếu có)',
    'Phụ thu phòng đơn 5.500.000đ/người/tour',
    'Visa tái nhập Việt Nam (Việt kiều, người nước ngoài)',
    'Chi phí cá nhân, đồ uống trong bữa ăn',
    'Thuế VAT',
    'Khách quốc tịch nước ngoài hoặc đang sinh sống tại Hàn Quốc: phụ thu 250 USD/khách',
  ],
  childPolicy: [
    'Dưới 2 tuổi: 10% giá người lớn',
    `Từ 2 đến dưới 11 tuổi (${CHILD_IN_BED_WITH_PARENTS}): 90% giá người lớn`,
    'Trẻ em ngủ giường riêng tính như người lớn',
  ],
  notes: [
    'Đặt cọc khi đăng ký; thanh toán đủ khi có kết quả visa hoặc trước ngày khởi hành 8 ngày làm việc',
    'Trượt visa vì lý do khách quan từ Đại sứ quán: hoàn cọc sau khi trừ phí xét duyệt 2.500.000đ/người. Chuẩn bị hồ sơ chậm dẫn đến trượt visa sau khi đã xuất vé: không hoàn 11.000.000đ',
    'Trượt visa do không phối hợp cung cấp giấy tờ, vắng phỏng vấn, từng cư trú bất hợp pháp tại Hàn Quốc...: không hoàn 11.000.000đ/người',
    'Lịch có thể dời nếu 10 ngày trước ngày đi chưa đủ 15 người lớn',
    'Khách dưới 14 tuổi cần người giám hộ và giấy ủy quyền có xác nhận',
    'Không tách đoàn; tách đoàn phạt 300 USD/ngày',
    'Nhận phòng 12:00 – 14:00, trả phòng trước 12:00',
  ],
  cancellationPolicy: ['Đã có visa mà không khởi hành đúng ngày: áp dụng điều kiện hoàn hủy trong hợp đồng'],
  gallery: [
    { src: '/images/tour-ghep/han-quoc-truot-tuyet/01.webp', alt: 'Làng mái ngói Hàn Quốc phủ tuyết trắng' },
    { src: '/images/tour-ghep/han-quoc-truot-tuyet/02.webp', alt: 'Tháp N Seoul trên núi Namsan' },
    { src: '/images/tour-ghep/han-quoc-truot-tuyet/03.webp', alt: 'Trượt tuyết ở Hàn Quốc' },
    { src: '/images/tour-ghep/han-quoc-truot-tuyet/04.webp', alt: 'Khóa tình yêu trên tháp Namsan' },
  ],
  departures: [
    { departureDate: '2026-12-22', priceAdult: 16_990_000, priceChildNote: '90% giá người lớn', priceInfantNote: '10% giá người lớn', status: 'OPEN', note: 'Noel' },
    { departureDate: '2026-12-29', priceAdult: 17_990_000, priceChildNote: '90% giá người lớn', priceInfantNote: '10% giá người lớn', status: 'OPEN', note: 'Tết Dương lịch' },
  ],
  internalNote: 'Nguồn: tour-han-quoc-truot-tuyet.docx. Vé trượt tuyết không bao gồm.',
  sourceRef: 'tour-han-quoc-truot-tuyet.docx',
  isFeatured: true,
  position: 4,
  status: 'PUBLISHED',
}
