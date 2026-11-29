/**
 * Content for the /ve-may-bay service page.
 *
 * Minh Việt sells flight tickets on its own booking site
 * (minhvietbooking.com). This page introduces the service, answers
 * questions for SEO, and sends every search/booking intent there. It shows
 * no fares: prices change by the minute and live only on the booking site.
 *
 * Facts about Minh Việt (channels, payment methods, hotline, office) come
 * from minhvietbooking.com itself. Airline rules are written as general
 * guidance and always point the reader to the airline's own conditions.
 * Answers marked `confirm: true` are listed in
 * docs/flight/VE-MAY-BAY-SERVICE-PAGE.md for the business to double-check.
 */

export const FLIGHT_BOOKING_SITE = 'https://minhvietbooking.com'
export const FLIGHT_HOTLINE_DISPLAY = '0934 368 132'
export const FLIGHT_HOTLINE_TEL = 'tel:0934368132'
export const FLIGHT_ZALO_HREF = 'https://zalo.me/0934368132'
export const FLIGHT_OFFICE_ADDRESS =
  'Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Gia Viên, Hải Phòng'

/** Booking-site link tagged so Minh Việt can see in analytics which visits came from this page. */
export function bookingSiteHref(placement: string) {
  const params = new URLSearchParams({
    utm_source: 'minhviettravel.com',
    utm_medium: 'referral',
    utm_campaign: 've-may-bay',
    utm_content: placement,
  })
  return `${FLIGHT_BOOKING_SITE}/?${params.toString()}`
}

export const flightServiceSeo = {
  title: 'Vé máy bay nội địa & quốc tế giá tốt tại Hải Phòng | Minh Việt Travel',
  description:
    'Đặt vé máy bay nội địa, quốc tế cùng Phòng vé Minh Việt tại Hải Phòng. Tìm chuyến và so sánh giá trên minhvietbooking.com, tư vấn qua hotline 0934 368 132, thanh toán chuyển khoản, QR hoặc tại văn phòng.',
  canonicalPath: '/ve-may-bay',
  ogImage: '/images/combo/da-nang.jpg',
}

export type FlightDestination = {
  city: string
  country: string
  note: string
  image: { src: string; alt: string }
}

/** Visual inspiration only: no fares and no claim of a direct route from Hải Phòng. */
export const flightDestinations: FlightDestination[] = [
  {
    city: 'Đà Nẵng',
    country: 'Việt Nam',
    note: 'Cầu Vàng Bà Nà, biển Mỹ Khê, phố cổ Hội An',
    image: { src: '/dest-vietnam.webp', alt: 'Cầu Vàng trên đỉnh Bà Nà, Đà Nẵng' },
  },
  {
    city: 'Phú Quốc',
    country: 'Việt Nam',
    note: 'Đảo ngọc, nghỉ dưỡng quanh năm',
    image: { src: '/images/combo/phu-quoc-sunset.jpg', alt: 'Khu nghỉ dưỡng ven biển Phú Quốc lúc hoàng hôn' },
  },
  {
    city: 'Bangkok',
    country: 'Thái Lan',
    note: 'Mua sắm, chùa chiền, ẩm thực đường phố',
    image: { src: '/dest-thailand.webp', alt: 'Chùa Thái Lan rực rỡ' },
  },
  {
    city: 'Seoul',
    country: 'Hàn Quốc',
    note: 'Cung điện, mùa lá đỏ, K-culture',
    image: { src: '/tour-korea.webp', alt: 'Cung điện cổ Hàn Quốc' },
  },
  {
    city: 'Tokyo',
    country: 'Nhật Bản',
    note: 'Mùa hoa anh đào, phố hiện đại',
    image: { src: '/tour-tokyo.webp', alt: 'Tokyo về đêm' },
  },
]

export type FlightFaqItem = {
  id: string
  question: string
  answer: string
  /** True when the business should double-check the wording before relying on it. */
  confirm?: boolean
}

export type FlightFaqGroup = {
  id: string
  title: string
  items: FlightFaqItem[]
}

export const flightFaqGroups: FlightFaqGroup[] = [
  {
    id: 'dat-ve',
    title: 'Đặt vé',
    items: [
      {
        id: 'dat-ve-o-dau',
        question: 'Đặt vé máy bay của Minh Việt Travel ở đâu?',
        answer:
          'Quý khách tìm chuyến và đặt vé trực tuyến trên website Phòng vé Minh Việt tại minhvietbooking.com. Nếu cần hỗ trợ, Quý khách có thể nhắn Zalo hoặc Facebook Messenger, gọi hotline 0934 368 132, hoặc đến trực tiếp văn phòng tại Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Hải Phòng.',
      },
      {
        id: 'vi-sao-trang-khac',
        question: 'Vì sao khi bấm tìm chuyến bay tôi được chuyển sang minhvietbooking.com?',
        answer:
          'minhvietbooking.com là website đặt vé máy bay chính thức của Minh Việt (Phòng vé Minh Việt). Toàn bộ việc tìm chuyến, xem giá theo thời gian thực, đặt chỗ và tra cứu đơn hàng đều thực hiện tại đây để giá và chỗ luôn được cập nhật chính xác. Trang minhviettravel.com giới thiệu dịch vụ và giải đáp thắc mắc.',
      },
      {
        id: 'noi-dia-quoc-te',
        question: 'Minh Việt có bán vé máy bay quốc tế không, hay chỉ nội địa?',
        answer:
          'Có cả hai. Trên minhvietbooking.com Quý khách tìm được chuyến bay nội địa và quốc tế, một chiều hoặc khứ hồi. Với hành trình nhiều chặng hoặc cần kết hợp visa, khách sạn, Quý khách gọi hotline để được tư vấn trọn gói.',
      },
      {
        id: 'cach-tim-chuyen',
        question: 'Tìm chuyến bay trên minhvietbooking.com như thế nào?',
        answer:
          'Chọn điểm đi, điểm đến, ngày đi (và ngày về nếu khứ hồi), số người lớn, trẻ em, em bé rồi bấm "Tìm chuyến bay". Website có tùy chọn tìm vé giá rẻ trong tháng để Quý khách so sánh giá giữa các ngày trước khi chọn.',
      },
      {
        id: 'dat-ho',
        question: 'Tôi có thể đặt vé hộ người thân hoặc đồng nghiệp không?',
        answer:
          'Được. Quý khách nhập đúng họ tên của từng hành khách theo giấy tờ tùy thân họ sẽ dùng khi bay, còn thông tin liên hệ có thể là của người đặt. Mã đặt chỗ và thông tin chuyến bay sẽ gửi về liên hệ người đặt để chuyển tiếp cho hành khách.',
      },
      {
        id: 'xem-lai-don',
        question: 'Làm sao xem lại đơn hàng đã đặt?',
        answer:
          'Vào mục "Đơn hàng" trên minhvietbooking.com và tra cứu bằng mã đơn hàng hoặc mã đặt chỗ. Nếu không tìm thấy, Quý khách gọi hotline 0934 368 132 để nhân viên kiểm tra giúp.',
      },
      {
        id: 'ngoai-gio',
        question: 'Tôi cần hỗ trợ ngoài giờ hành chính thì liên hệ ai?',
        answer:
          'Tổng đài Phòng vé Minh Việt 0934 368 132 nhận cuộc gọi cả ngoài giờ hành chính, kể cả cuối tuần. Quý khách cũng có thể nhắn Zalo theo số này để được phản hồi.',
        confirm: true,
      },
    ],
  },
  {
    id: 'gia-thanh-toan',
    title: 'Giá vé & thanh toán',
    items: [
      {
        id: 'gia-thay-doi',
        question: 'Vì sao giá vé máy bay thay đổi liên tục?',
        answer:
          'Các hãng bay bán vé theo nhiều hạng giá. Khi hạng giá thấp hết chỗ, giá sẽ chuyển lên hạng cao hơn. Giá còn phụ thuộc ngày bay, giờ bay, mùa cao điểm và thời điểm đặt. Vì vậy giá Quý khách thấy trên minhvietbooking.com là giá tại thời điểm tìm kiếm.',
      },
      {
        id: 'gia-gom-thue-phi',
        question: 'Giá hiển thị đã gồm thuế, phí chưa?',
        answer:
          'Giá cơ bản hiển thị ở phần gợi ý là giá cho một người, chưa gồm thuế phí. Ở bước xác nhận đặt chỗ, website hiển thị tổng tiền đã gồm thuế, phí sân bay và các dịch vụ Quý khách chọn thêm như hành lý ký gửi, chỗ ngồi.',
        confirm: true,
      },
      {
        id: 'san-ve-re',
        question: 'Làm sao để mua được vé máy bay giá rẻ?',
        answer:
          'Một số cách thường hiệu quả: đặt sớm, nhất là cho dịp Tết và hè; linh hoạt ngày bay và dùng tính năng tìm vé giá rẻ trong tháng để so sánh; cân nhắc các chuyến sáng sớm hoặc tối muộn; chỉ mua thêm hành lý ký gửi khi thực sự cần. Vé giá rẻ thường có điều kiện đổi, hoàn chặt hơn, nên đọc kỹ điều kiện trước khi thanh toán.',
      },
      {
        id: 'hinh-thuc-thanh-toan',
        question: 'Có những hình thức thanh toán nào?',
        answer:
          'Quý khách có thể thanh toán tại văn phòng Phòng vé Minh Việt; quét mã QR bằng ứng dụng ngân hàng hoặc ví điện tử; qua cổng thanh toán điện tử ZaloPay, OnePay bằng thẻ nội địa hoặc quốc tế; tại cửa hàng tiện lợi qua hệ thống Payoo; hoặc chuyển khoản ngân hàng qua ATM, quầy giao dịch, Internet Banking.',
      },
      {
        id: 'tai-khoan-ngan-hang',
        question: 'Tôi lấy thông tin tài khoản ngân hàng để chuyển khoản ở đâu?',
        answer:
          'Thông tin tài khoản chính thức được đăng ở mục "Thông tin chuyển khoản" trên minhvietbooking.com. Để tránh bị lừa đảo, Quý khách chỉ chuyển khoản vào tài khoản đứng tên công ty được công bố tại đây, và gọi 0934 368 132 để xác nhận nếu có ai gửi số tài khoản khác.',
      },
      {
        id: 'noi-dung-chuyen-khoan',
        question: 'Khi chuyển khoản tôi nên ghi gì trong nội dung?',
        answer:
          'Ghi mã đơn hàng (hoặc mã đặt chỗ) và số điện thoại của Quý khách để nhân viên đối soát nhanh và xuất vé đúng đơn.',
        confirm: true,
      },
      {
        id: 'thoi-han-thanh-toan',
        question: 'Đặt chỗ xong bao lâu thì phải thanh toán?',
        answer:
          'Thời hạn giữ chỗ phụ thuộc hãng bay và hạng giá, có khi chỉ vài giờ, nhất là vé giá rẻ hoặc gần ngày bay. Thời hạn cụ thể được ghi trên đơn hàng. Quá hạn mà chưa thanh toán, chỗ có thể bị hủy và giá có thể thay đổi khi đặt lại.',
      },
      {
        id: 'hoa-don',
        question: 'Tôi muốn lấy hóa đơn cho công ty thì làm thế nào?',
        answer:
          'Khi đặt vé, Quý khách chọn xuất hóa đơn và nhập tên công ty, mã số thuế, địa chỉ, email nhận hóa đơn. Nếu đã đặt mà quên, Quý khách gọi hotline 0934 368 132 sớm để được hỗ trợ.',
        confirm: true,
      },
      {
        id: 'an-toan',
        question: 'Đặt vé online có an toàn không?',
        answer:
          'Minh Việt là doanh nghiệp lữ hành có văn phòng tại Hải Phòng. Sau khi thanh toán, Quý khách nhận mã đặt chỗ và có thể tự kiểm tra trên website hoặc ứng dụng của hãng bay. Thanh toán thẻ đi qua cổng thanh toán điện tử, website không yêu cầu Quý khách gửi mật khẩu hay mã OTP cho nhân viên.',
      },
    ],
  },
  {
    id: 'doi-hoan',
    title: 'Đổi, hoàn vé & sửa thông tin',
    items: [
      {
        id: 'doi-huy',
        question: 'Tôi đổi ý, muốn đổi ngày bay hoặc hủy vé thì sao?',
        answer:
          'Việc đổi, hoàn phụ thuộc điều kiện hạng vé Quý khách đã mua. Có hạng cho đổi mất phí, có hạng không được hoàn. Quý khách gọi hotline càng sớm càng tốt, nhân viên sẽ báo rõ khoản phí và chênh lệch giá (nếu có) trước khi thực hiện.',
      },
      {
        id: 'sai-ten',
        question: 'Tôi nhập sai tên hành khách thì có sửa được không?',
        answer:
          'Hầu hết hãng bay không cho đổi sang người khác, nhưng một số lỗi chính tả nhỏ có thể được sửa theo quy định và có thể mất phí. Hãy liên hệ ngay sau khi phát hiện, vì sửa trước khi xuất vé luôn dễ hơn sau khi xuất vé.',
      },
      {
        id: 'chuyen-bay-delay',
        question: 'Chuyến bay bị hoãn hoặc hủy thì tôi làm gì?',
        answer:
          'Quý khách liên hệ hotline để được hỗ trợ đổi chuyến hoặc làm thủ tục hoàn theo chính sách của hãng. Quyền lợi khi chuyến bay chậm, hủy (bố trí chuyến khác, hoàn vé, phục vụ ăn uống...) do hãng bay thực hiện theo quy định hàng không hiện hành.',
      },
      {
        id: 'hoan-tien-bao-lau',
        question: 'Hoàn vé thì bao lâu nhận lại tiền?',
        answer:
          'Thời gian hoàn tiền tùy hãng bay và hình thức thanh toán ban đầu. Nhân viên sẽ báo khoản được hoàn và thời gian dự kiến khi tiếp nhận yêu cầu.',
      },
    ],
  },
  {
    id: 'hanh-ly-thu-tuc',
    title: 'Hành lý, giấy tờ & thủ tục',
    items: [
      {
        id: 'hanh-ly',
        question: 'Hành lý xách tay và ký gửi được mang bao nhiêu kg?',
        answer:
          'Mức hành lý miễn cước khác nhau theo hãng bay và hạng vé. Nhiều vé giá rẻ chỉ gồm hành lý xách tay, hành lý ký gửi phải mua thêm. Mức áp dụng cho vé của Quý khách được ghi trong chi tiết chuyến bay khi đặt. Mua thêm hành lý khi đặt vé thường rẻ hơn mua tại sân bay.',
      },
      {
        id: 'vat-cam',
        question: 'Những đồ vật nào không được mang lên máy bay?',
        answer:
          'Pin dự phòng và pin lithium rời không được để trong hành lý ký gửi, phải mang theo người. Chất lỏng trong hành lý xách tay trên chuyến bay quốc tế phải đựng trong chai không quá 100 ml, cho vào túi nhựa trong. Vật sắc nhọn, chất dễ cháy nổ bị cấm theo quy định an ninh hàng không. Quý khách nên xem danh mục chi tiết trên website của hãng bay trước khi đóng đồ.',
      },
      {
        id: 'giay-to-noi-dia',
        question: 'Bay nội địa cần mang giấy tờ gì?',
        answer:
          'Hành khách từ 14 tuổi trở lên dùng căn cước công dân, hộ chiếu hoặc tài khoản định danh điện tử VNeID mức 2. Trẻ dưới 14 tuổi dùng giấy khai sinh hoặc giấy tờ tùy thân hợp lệ khác. Quy định có thể được cập nhật, Quý khách nên kiểm tra lại trên website hãng bay trước ngày bay.',
        confirm: true,
      },
      {
        id: 'giay-to-quoc-te',
        question: 'Bay quốc tế cần chuẩn bị giấy tờ gì?',
        answer:
          'Hộ chiếu còn hạn (nhiều nước yêu cầu còn ít nhất 6 tháng tính từ ngày nhập cảnh) và visa nếu điểm đến yêu cầu. Minh Việt có dịch vụ tư vấn visa, Quý khách xem thêm tại mục Visa của website.',
      },
      {
        id: 'co-mat-san-bay',
        question: 'Nên có mặt ở sân bay trước giờ bay bao lâu?',
        answer:
          'Khuyến nghị chung là khoảng 2 tiếng trước giờ khởi hành với chuyến nội địa và 3 tiếng với chuyến quốc tế, sớm hơn vào dịp lễ, Tết. Quầy thủ tục đóng trước giờ bay theo quy định riêng của từng hãng và sân bay, đến muộn có thể bị từ chối vận chuyển.',
      },
      {
        id: 'check-in-online',
        question: 'Tôi có thể làm thủ tục check-in online không?',
        answer:
          'Phần lớn các hãng bay cho phép check-in online trên website hoặc ứng dụng của hãng trong khoảng thời gian trước giờ bay. Quý khách dùng mã đặt chỗ và họ tên để check-in. Nếu có hành lý ký gửi, Quý khách vẫn cần ra quầy gửi hành lý.',
      },
      {
        id: 'san-bay-hai-phong',
        question: 'Bay từ Hải Phòng thì đi sân bay nào?',
        answer:
          'Hải Phòng có Cảng hàng không quốc tế Cát Bi (mã HPH). Khi chọn điểm đi trên minhvietbooking.com, Quý khách chọn "Hải Phòng (HPH)". Với hành trình không có chuyến từ Cát Bi, Quý khách có thể tìm chuyến từ Nội Bài (HAN).',
      },
    ],
  },
  {
    id: 'tre-em-doan',
    title: 'Trẻ em, vé đoàn & doanh nghiệp',
    items: [
      {
        id: 'tre-em',
        question: 'Vé trẻ em và em bé tính thế nào?',
        answer:
          'Khi đặt vé, trẻ em là từ 2 đến dưới 12 tuổi, em bé là dưới 2 tuổi, tính theo ngày bay. Giá vé trẻ em, em bé áp dụng theo chính sách từng hãng. Em bé thường ngồi cùng người lớn và mỗi người lớn chỉ đi kèm được một em bé.',
      },
      {
        id: 'tre-di-mot-minh',
        question: 'Trẻ em đi máy bay một mình được không?',
        answer:
          'Một số hãng có dịch vụ trẻ em đi một mình với điều kiện về độ tuổi, giấy tờ và phí dịch vụ riêng. Dịch vụ này cần đăng ký trước, Quý khách gọi hotline để được tư vấn theo hãng cụ thể.',
      },
      {
        id: 've-doan',
        question: 'Đặt vé đoàn cho công ty hoặc nhóm đông người thế nào?',
        answer:
          'Với đoàn đông người, Quý khách gọi 0934 368 132 hoặc gửi yêu cầu qua trang Liên hệ, nêu hành trình, ngày bay và số khách. Nhân viên sẽ báo giá và hướng dẫn giữ chỗ theo đoàn. Minh Việt cũng tổ chức tour, hội nghị, sự kiện (MICE) cho doanh nghiệp nên có thể kết hợp vé máy bay với khách sạn và chương trình.',
      },
      {
        id: 'cong-tac',
        question: 'Doanh nghiệp có thể giao Minh Việt lo vé công tác thường xuyên không?',
        answer:
          'Có. Minh Việt đang phục vụ hơn 50 doanh nghiệp. Quý doanh nghiệp liên hệ để trao đổi về cách đặt, thanh toán và xuất hóa đơn phù hợp với quy trình nội bộ.',
        confirm: true,
      },
    ],
  },
]

export const allFlightFaqs = flightFaqGroups.flatMap((group) => group.items)
