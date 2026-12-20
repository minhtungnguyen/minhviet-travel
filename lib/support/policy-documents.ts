import type { PolicyPageContent } from '@/lib/support/policy-pages'

/**
 * Văn bản chính sách thương mại điện tử Minh Việt Travel ban hành ngày
 * 11/12/2026 (bộ hồ sơ thông báo website TMĐT với Bộ Công Thương), chép
 * nguyên văn từ file chủ dự án gửi ngày 20/12/2026. Chỉ bỏ dòng "HỒ SƠ ĐĂNG KÝ…"
 * và phần chữ ký; văn bản bảo vệ dữ liệu cá nhân thêm 1 câu về thanh cookie
 * (chủ dự án duyệt 20/12). Đây chỉ là nội dung mặc định: sửa trong Admin →
 * Nội dung trang, bản đã lưu ở đó được ưu tiên.
 */

export const POLICY_FOOTER_LABELS = {
  "chinh-sach-bao-mat": "Bảo vệ dữ liệu cá nhân",
  "giai-quyet-khieu-nai": "Giải quyết khiếu nại",
  "chinh-sach-gia": "Chính sách giá",
  "huong-dan-thanh-toan": "Chính sách thanh toán",
  "dieu-kien-dich-vu": "Điều kiện cung cấp dịch vụ",
  "doi-huy-hoan-tien": "Đổi, hủy và hoàn tiền",
  "ho-tro-khach-hang": "Hỗ trợ khách hàng"
} as const

const doc = (title: string, description: string, intro: string, issued: string, sections: { heading: string; body: string }[]): PolicyPageContent => ({
  seo: { title: `${title} | Minh Việt Travel`, description },
  page: {
    published: true,
    eyebrow: 'Chính sách',
    title,
    intro,
    effectiveNote: `Ban hành ngày ${issued}. Áp dụng từ ngày công bố trên website.`,
    sections,
    contactNote: 'Cần giải thích thêm? Gọi hotline hoặc nhắn cho Minh Việt Travel.',
  },
})

export const POLICY_DOCUMENTS = {
  "chinh-sach-bao-mat": doc(
    "Chính sách bảo vệ dữ liệu cá nhân",
    "Cách Minh Việt Travel thu thập, sử dụng, lưu trữ và bảo vệ dữ liệu cá nhân của khách hàng.",
    "CÔNG TY CỔ PHẦN THƯƠNG MẠI VÀ DỊCH VỤ DU LỊCH MINH VIỆT (sau đây gọi là “Minh Việt Travel”, “Công ty” hoặc “chúng tôi”) thông báo cách thức thu thập, sử dụng, lưu trữ và bảo vệ dữ liệu cá nhân của khách hàng khi truy cập website, gửi yêu cầu tư vấn hoặc giao dịch dịch vụ với Công ty. Công ty thực hiện việc xử lý theo quy định pháp luật hiện hành, gồm Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và văn bản hướng dẫn, Luật Thương mại điện tử số 122/2025/QH15 và văn bản hướng dẫn, cùng các quy định liên quan về bảo vệ quyền lợi người tiêu dùng.",
    "11/12/2026",
    [
      {
        "heading": "Dữ liệu có thể được thu thập",
        "body": "Tùy nội dung yêu cầu và dịch vụ khách hàng lựa chọn, dữ liệu có thể gồm họ tên; số điện thoại; địa chỉ email; địa chỉ liên hệ; thông tin người đi cùng; ngày sinh; thông tin giấy tờ tùy thân hoặc hộ chiếu; thông tin giao dịch, đặt chỗ, thanh toán và trao đổi với Công ty. Khách hàng chỉ cần cung cấp giấy tờ nhạy cảm hoặc thông tin bổ sung khi cần thiết để thực hiện dịch vụ, theo yêu cầu của nhà cung cấp hoặc quy định pháp luật.\n\nKhi khách truy cập website, hệ thống có thể ghi nhận dữ liệu kỹ thuật cần thiết cho việc vận hành, bảo mật và cải thiện website, theo cấu hình thực tế của website và các lựa chọn/cài đặt quyền riêng tư được cung cấp.\n\nWebsite chỉ dùng cookie để đo lượt truy cập khi khách bấm “Đồng ý” trên thanh thông báo cookie. Khách có thể đổi lựa chọn bất cứ lúc nào tại mục “Cài đặt cookie” ở cuối trang."
      },
      {
        "heading": "Mục đích xử lý dữ liệu",
        "body": "- Tiếp nhận yêu cầu, tư vấn, trao đổi và gửi báo giá dịch vụ du lịch.\n- Tiếp nhận và xử lý đặt tour, vé máy bay, khách sạn, du thuyền, xe, vé tham quan, combo, visa, bảo hiểm, MICE và dịch vụ khác được Công ty cung cấp.\n- Thực hiện giao dịch, thanh toán, xuất chứng từ, hóa đơn và hỗ trợ khách trước, trong hoặc sau khi sử dụng dịch vụ.\n- Chuyển thông tin cần thiết cho đơn vị trực tiếp thực hiện dịch vụ, cơ quan có thẩm quyền hoặc đơn vị xử lý giao dịch trong phạm vi cần thiết và phù hợp với mục đích đã thông báo.\n- Bảo vệ quyền, lợi ích hợp pháp; xử lý phản ánh, khiếu nại; thực hiện nghĩa vụ kế toán, thuế và nghĩa vụ pháp lý khác."
      },
      {
        "heading": "Phạm vi chia sẻ",
        "body": "Minh Việt Travel không kinh doanh dữ liệu cá nhân của khách hàng. Trong phạm vi cần thiết để thực hiện dịch vụ, dữ liệu có thể được chia sẻ với hãng hàng không, đơn vị vận chuyển, khách sạn, khu nghỉ dưỡng, du thuyền, đơn vị cho thuê xe, điểm tham quan, công ty bảo hiểm, đơn vị hỗ trợ visa, nhà cung cấp dịch vụ MICE, ngân hàng/cổng thanh toán, đơn vị công nghệ đang xử lý dữ liệu cho Công ty và cơ quan nhà nước có thẩm quyền theo quy định. Chỉ chia sẻ dữ liệu cần thiết cho mục đích tương ứng."
      },
      {
        "heading": "Thời hạn lưu trữ",
        "body": "Dữ liệu được lưu trong thời gian cần thiết để tư vấn, thực hiện dịch vụ, giải quyết phát sinh và đáp ứng yêu cầu lưu trữ hồ sơ theo pháp luật. Khi mục đích xử lý đã hoàn tất, Công ty xóa, hủy hoặc ẩn danh dữ liệu khi pháp luật không yêu cầu tiếp tục lưu trữ và không còn căn cứ hợp pháp khác để giữ dữ liệu. Yêu cầu xóa dữ liệu không làm mất hiệu lực nghĩa vụ lưu trữ hồ sơ mà pháp luật bắt buộc."
      },
      {
        "heading": "Quyền và yêu cầu của khách hàng",
        "body": "Khách hàng có thể gửi yêu cầu liên quan đến dữ liệu cá nhân như xem, cập nhật, điều chỉnh, rút lại sự đồng ý, hạn chế hoặc yêu cầu xóa dữ liệu trong phạm vi pháp luật cho phép. Công ty sẽ xác minh người gửi yêu cầu, xem xét phạm vi yêu cầu và phản hồi theo quy định áp dụng. Một số yêu cầu có thể không thực hiện được ngay nếu dữ liệu cần được giữ để hoàn tất dịch vụ, xử lý tranh chấp hoặc tuân thủ nghĩa vụ pháp lý; Công ty sẽ giải thích lý do phù hợp.\n\nGửi yêu cầu qua Điện thoại: 0934 368 132, 0906 001 359, (0225) 662 7777; Email: info@minhviettravel.com hoặc gửi văn bản đến trụ sở chính của Công ty. Vui lòng nêu thông tin đủ để xác định giao dịch và yêu cầu; không gửi mật khẩu, mã OTP hoặc thông tin thẻ thanh toán đầy đủ qua email/tin nhắn."
      },
      {
        "heading": "Bảo vệ dữ liệu và trách nhiệm của khách hàng",
        "body": "Công ty áp dụng các biện pháp quản lý và kỹ thuật phù hợp với tính chất dữ liệu, mục đích xử lý và rủi ro có thể phát sinh. Không có phương thức truyền hoặc lưu trữ điện tử nào được bảo đảm an toàn tuyệt đối; nếu phát sinh sự cố, Công ty xử lý và thông báo theo yêu cầu của pháp luật. Khách hàng cần kiểm tra thông tin trước khi gửi và sử dụng kênh liên hệ chính thức để trao đổi dữ liệu đặt dịch vụ."
      },
      {
        "heading": "Đơn vị kiểm soát và liên hệ",
        "body": "Tên đơn vị: CÔNG TY CỔ PHẦN THƯƠNG MẠI VÀ DỊCH VỤ DU LỊCH MINH VIỆT. Mã số thuế: 0201320592. Trụ sở chính: Số 3/39 Mỹ Thịnh, Phường Kiến An, Thành phố Hải Phòng, Việt Nam. Địa điểm kinh doanh: Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên, Thành phố Hải Phòng, Việt Nam. Địa điểm kinh doanh nêu trên là địa chỉ giao dịch; không thay thế địa chỉ trụ sở chính của Công ty.\n\nĐiện thoại: 0934 368 132, 0906 001 359, (0225) 662 7777; Email: info@minhviettravel.com\n\nChính sách này được áp dụng từ ngày công bố trên website. Khi có thay đổi, phiên bản cập nhật sẽ được đăng trên website cùng ngày áp dụng."
      }
    ],
  ),
  "giai-quyet-khieu-nai": doc(
    "Quy trình tiếp nhận và giải quyết phản ánh, yêu cầu, khiếu nại",
    "Kênh tiếp nhận và các bước Minh Việt Travel giải quyết phản ánh, yêu cầu, khiếu nại của khách hàng.",
    "Minh Việt Travel tiếp nhận phản ánh, yêu cầu hỗ trợ và khiếu nại liên quan đến nội dung website, tư vấn, thanh toán, đặt chỗ, chất lượng dịch vụ và việc thực hiện cam kết. Công ty xem xét từng vụ việc dựa trên thông tin giao dịch, chứng từ, điều kiện dịch vụ đã thông báo và quy định pháp luật.",
    "11/12/2026",
    [
      {
        "heading": "Kênh tiếp nhận",
        "body": "- Điện thoại: 0934 368 132, 0906 001 359 hoặc (0225) 662 7777 trong giờ làm việc từ 08:00 đến 17:30, thứ Hai đến thứ Bảy, trừ ngày nghỉ/lễ theo thông báo.\n- Email: info@minhviettravel.com. Khách hàng nên ghi tiêu đề “Phản ánh/Khiếu nại”, họ tên và mã đặt dịch vụ nếu có.\n- Biểu mẫu liên hệ trên www.minhviettravel.com và các kênh trực tuyến chính thức đang được Công ty công bố.\n- Trực tiếp tại địa điểm kinh doanh: Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên, Thành phố Hải Phòng, Việt Nam.\n\nYêu cầu gửi ngoài giờ làm việc được ghi nhận khi hệ thống/kênh tiếp nhận hoạt động và được nhân viên xem xét trong giờ làm việc tiếp theo. Công ty không cam kết nhân viên phản hồi tức thời ngoài giờ làm việc."
      },
      {
        "heading": "Thông tin nên cung cấp",
        "body": "- Họ tên và thông tin liên hệ của người gửi yêu cầu.\n- Mã đơn hàng, hợp đồng, mã vé/voucher hoặc thông tin giúp xác định dịch vụ.\n- Nội dung sự việc, thời điểm phát sinh, yêu cầu mong muốn và tài liệu liên quan nếu có.\n\nKhách hàng chỉ gửi giấy tờ tùy thân hoặc dữ liệu cá nhân cần thiết cho việc xác minh; không gửi mật khẩu, mã OTP hoặc thông tin thẻ thanh toán đầy đủ."
      },
      {
        "heading": "Các bước xử lý",
        "body": "- Tiếp nhận và ghi nhận: Công ty xác định nội dung, kênh liên hệ, dịch vụ liên quan và thông tin cần bổ sung. Khi có đủ thông tin liên hệ, Công ty xác nhận đã tiếp nhận trong thời gian làm việc phù hợp.\n- Kiểm tra: Bộ phận phụ trách đối chiếu báo giá, xác nhận đặt dịch vụ, thanh toán, trao đổi với khách hàng và làm việc với đơn vị trực tiếp cung cấp dịch vụ khi cần.\n- Phản hồi phương án: Công ty thông báo kết quả kiểm tra, phương án xử lý hoặc thông tin còn cần xác minh. Nếu phải chờ nhà cung cấp hoặc bên thứ ba, Công ty cập nhật tình trạng và thời gian dự kiến khi có cơ sở.\n- Thực hiện và kết thúc: Sau khi thống nhất phương án, các bên thực hiện nội dung đã xác nhận. Công ty lưu nhận xét và kết quả xử lý theo quy trình nội bộ.\n\nThời gian xử lý phụ thuộc tính chất vụ việc, mức độ đầy đủ của thông tin và thời gian phản hồi của nhà cung cấp. Công ty không áp dụng một thời hạn giải quyết chung cho mọi khiếu nại; nếu vụ việc kéo dài, khách hàng sẽ được cập nhật tình trạng trong phạm vi thông tin có thể cung cấp."
      },
      {
        "heading": "Tranh chấp",
        "body": "Công ty ưu tiên trao đổi để giải quyết trên cơ sở hồ sơ giao dịch và thỏa thuận giữa các bên. Nếu không đạt được phương án thống nhất, khách hàng hoặc Công ty có quyền yêu cầu cơ quan, tổ chức có thẩm quyền giải quyết theo quy định pháp luật. Quy trình này không hạn chế quyền khiếu nại, khởi kiện hoặc quyền hợp pháp khác của khách hàng."
      },
      {
        "heading": "Thông tin doanh nghiệp",
        "body": "CÔNG TY CỔ PHẦN THƯƠNG MẠI VÀ DỊCH VỤ DU LỊCH MINH VIỆT, mã số thuế 0201320592. Trụ sở chính: Số 3/39 Mỹ Thịnh, Phường Kiến An, Thành phố Hải Phòng, Việt Nam. Địa điểm kinh doanh: Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên, Thành phố Hải Phòng, Việt Nam. Điện thoại: 0934 368 132, 0906 001 359, (0225) 662 7777; Email: info@minhviettravel.com"
      }
    ],
  ),
  "chinh-sach-gia": doc(
    "Chính sách giá và thông tin chi phí dịch vụ",
    "Cách Minh Việt Travel thể hiện giá, thuế, phụ thu và các khoản chi phí dịch vụ du lịch.",
    "Chính sách này giải thích cách Minh Việt Travel thể hiện giá, thuế, phụ thu và các khoản chi phí liên quan. Minh Việt Travel là đơn vị tiếp nhận yêu cầu, tư vấn, báo giá và giao dịch với khách hàng; dịch vụ có thể do đối tác đủ điều kiện trực tiếp thực hiện theo nội dung đã xác nhận.",
    "11/12/2026",
    [
      {
        "heading": "Phạm vi dịch vụ và đồng tiền",
        "body": "Phạm vi gồm tour trong nước và quốc tế; tour ghép, tour riêng và tour thiết kế; vé máy bay; khách sạn, khu nghỉ dưỡng, du thuyền; xe thuê và vận chuyển; vé tham quan, vui chơi; combo; visa; bảo hiểm du lịch; MICE, hội nghị, gala, team building và dịch vụ du lịch khác được Công ty công bố. Giá niêm yết hoặc báo giá được thể hiện bằng Đồng Việt Nam (VNĐ), trừ khi thông tin giao dịch ghi rõ loại tiền khác."
      },
      {
        "heading": "Cách thể hiện giá",
        "body": "Tùy sản phẩm, website có thể công bố giá cố định, giá tham khảo, giá từ hoặc yêu cầu khách gửi thông tin để nhận báo giá. Với giá tham khảo hoặc “giá từ”, giá cuối cùng chỉ được xác định sau khi kiểm tra ngày sử dụng, số lượng khách, hạng dịch vụ, tình trạng chỗ và yêu cầu cụ thể. Trước khi khách xác nhận hoặc thanh toán, Công ty gửi tổng giá áp dụng và các điều kiện liên quan để khách xem xét."
      },
      {
        "heading": "Các khoản bao gồm và không bao gồm",
        "body": "Báo giá hoặc chương trình dịch vụ cần nêu rõ các hạng mục đã bao gồm và chưa bao gồm trong phạm vi phù hợp với sản phẩm. Các khoản có thể phát sinh gồm thuế, phí sân bay, phí xuất/đổi vé, phụ thu phòng đơn, phụ thu ngày lễ hoặc cao điểm, chi phí hành lý, phí phương tiện, tiền ăn/uống ngoài chương trình, chi phí cá nhân, phí visa/lãnh sự và các khoản do nhà cung cấp thu. Chỉ áp dụng khoản phí có căn cứ và đã được thông báo trước khi khách xác nhận giao dịch."
      },
      {
        "heading": "Giá thay đổi và thời hạn báo giá",
        "body": "Giá có thể thay đổi theo tình trạng chỗ, thời điểm đặt, hạng vé/phòng/xe, số lượng khách, tỷ giá hoặc điều kiện của nhà cung cấp. Báo giá ghi rõ thời hạn hiệu lực hoặc thời điểm cần xác nhận. Nếu giá hoặc điều kiện thay đổi trước khi khách chấp nhận, Công ty thông báo để khách quyết định; không tự ý thay đổi giá đã được hai bên xác nhận, trừ trường hợp khách đồng ý hoặc thỏa thuận/pháp luật cho phép."
      },
      {
        "heading": "Hóa đơn và chứng từ",
        "body": "Hóa đơn điện tử và chứng từ được lập, cung cấp theo giao dịch thực tế và quy định thuế hiện hành. Khách hàng cần cung cấp thông tin xuất hóa đơn chính xác trong thời hạn được thông báo. Thuế, phí và nội dung thể hiện trên hóa đơn được xác định theo quy định áp dụng cho từng dịch vụ."
      },
      {
        "heading": "Cam kết về chi phí",
        "body": "Minh Việt Travel không thu khoản phí ngoài báo giá, xác nhận đặt dịch vụ hoặc hợp đồng đã được khách hàng chấp thuận, trừ khoản phát sinh do khách yêu cầu thay đổi hoặc do điều kiện dịch vụ đã được thông báo trước. Nếu phát sinh yêu cầu điều chỉnh, Công ty thông báo chi phí và chỉ thực hiện sau khi khách xác nhận."
      },
      {
        "heading": "Liên hệ",
        "body": "CÔNG TY CỔ PHẦN THƯƠNG MẠI VÀ DỊCH VỤ DU LỊCH MINH VIỆT, mã số thuế 0201320592. Trụ sở chính: Số 3/39 Mỹ Thịnh, Phường Kiến An, Thành phố Hải Phòng, Việt Nam. Địa điểm kinh doanh: Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên, Thành phố Hải Phòng, Việt Nam. Điện thoại: 0934 368 132, 0906 001 359, (0225) 662 7777; Email: info@minhviettravel.com"
      }
    ],
  ),
  "huong-dan-thanh-toan": doc(
    "Chính sách thanh toán",
    "Các phương thức, thời hạn và cách xác nhận thanh toán dịch vụ tại Minh Việt Travel.",
    "Phương thức thanh toán áp dụng cho từng giao dịch được thể hiện tại báo giá, xác nhận đặt dịch vụ, hợp đồng hoặc màn hình thanh toán trước khi khách thanh toán. Chỉ sử dụng phương thức đang được Công ty công bố và vận hành tại thời điểm giao dịch.",
    "11/12/2026",
    [
      {
        "heading": "Các phương thức thanh toán",
        "body": "- Chuyển khoản ngân hàng vào tài khoản chính thức mang tên Công ty, theo thông tin và nội dung chuyển khoản được cung cấp trong báo giá, xác nhận hoặc hợp đồng.\n- Thanh toán trực tiếp bằng phương thức được chấp nhận tại địa điểm kinh doanh của Công ty; khách hàng nên xác nhận phương thức hiện có trước khi đến.\n- Thanh toán theo tiến độ hoặc đặt cọc đối với dịch vụ đoàn/doanh nghiệp khi được ghi rõ trong báo giá hoặc hợp đồng.\n- Thanh toán trực tuyến qua ngân hàng, ví điện tử, thẻ hoặc cổng thanh toán chỉ áp dụng khi phương thức đó được hiển thị rõ tại bước giao dịch tương ứng.\n\nKhông chuyển tiền vào tài khoản cá nhân hoặc theo hướng dẫn không xuất phát từ kênh chính thức của Công ty nếu chưa xác minh lại với nhân viên phụ trách. Công ty không yêu cầu khách cung cấp mật khẩu ngân hàng hoặc mã OTP."
      },
      {
        "heading": "Thời hạn và xác nhận thanh toán",
        "body": "Thời hạn thanh toán, số tiền đặt cọc và tiến độ thanh toán được ghi trong báo giá, xác nhận giữ chỗ hoặc hợp đồng. Với vé máy bay, phòng khách sạn và dịch vụ có thời hạn giữ chỗ, khách cần thanh toán trước hạn được ghi trong xác nhận để tránh việc nhà cung cấp tự động hủy chỗ hoặc thay đổi giá.\n\nGiao dịch được ghi nhận là đã thanh toán sau khi tiền được xác nhận vào tài khoản Công ty hoặc cổng thanh toán xác nhận giao dịch thành công. Thông báo trên trình duyệt hoặc ảnh chụp giao dịch chưa phải là xác nhận cuối cùng. Trạng thái thanh toán cũng không thay thế xác nhận chỗ của nhà cung cấp."
      },
      {
        "heading": "Thanh toán trực tuyến và dữ liệu thẻ",
        "body": "Khi thanh toán trực tuyến được cung cấp, giao dịch có thể được xử lý bởi ngân hàng hoặc đơn vị cung cấp dịch vụ thanh toán. Khách hàng cần kiểm tra tên người nhận, số tiền và nội dung giao dịch trước khi xác nhận. Thông tin thẻ được xử lý theo phương thức và chính sách của đơn vị thanh toán; Minh Việt Travel không yêu cầu khách gửi đầy đủ thông tin thẻ qua email, điện thoại hoặc tin nhắn."
      },
      {
        "heading": "Kênh đặt vé máy bay",
        "body": "Một số liên kết đặt vé máy bay từ website có thể dẫn khách đến minhvietbooking.com. Trước khi hoàn tất giao dịch tại kênh đó, khách cần đọc giá cuối cùng, thời hạn thanh toán, phương thức thanh toán và điều kiện đổi/hoàn được hiển thị cho đặt chỗ cụ thể. Nếu thông tin giữa các kênh khác nhau, khách nên liên hệ Công ty để xác minh trước khi thanh toán."
      },
      {
        "heading": "Liên hệ và xác minh",
        "body": "Tên tài khoản nhận tiền của Công ty: CÔNG TY CỔ PHẦN THƯƠNG MẠI VÀ DỊCH VỤ DU LỊCH MINH VIỆT. Trụ sở chính: Số 3/39 Mỹ Thịnh, Phường Kiến An, Thành phố Hải Phòng, Việt Nam. Địa điểm kinh doanh: Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên, Thành phố Hải Phòng, Việt Nam. Điện thoại: 0934 368 132, 0906 001 359, (0225) 662 7777; Email: info@minhviettravel.com"
      }
    ],
  ),
  "dieu-kien-dich-vu": doc(
    "Điều kiện và hạn chế cung cấp dịch vụ",
    "Điều kiện và hạn chế khi sử dụng dịch vụ du lịch do Minh Việt Travel tư vấn, bán hoặc đặt chỗ.",
    "Minh Việt Travel tiếp nhận yêu cầu, tư vấn, báo giá và giao dịch với khách hàng. Tùy dịch vụ, việc thực hiện có thể do đối tác như hãng vận chuyển, cơ sở lưu trú, đơn vị cho thuê xe, hãng hàng không, điểm tham quan, đơn vị bảo hiểm hoặc nhà cung cấp khác trực tiếp đảm nhiệm. Điều kiện cụ thể của sản phẩm sẽ được thông báo trong báo giá, chương trình, hợp đồng hoặc xác nhận đặt dịch vụ trước khi khách chấp thuận.",
    "11/12/2026",
    [
      {
        "heading": "Người giao dịch và người sử dụng dịch vụ",
        "body": "Người đặt dịch vụ cần cung cấp thông tin chính xác và có quyền đại diện cho người đi cùng khi thực hiện giao dịch. Yêu cầu về độ tuổi, người giám hộ, giấy ủy quyền hoặc người đại diện được áp dụng theo loại dịch vụ, độ tuổi của hành khách, quy định pháp luật và điều kiện của nhà cung cấp. Trẻ em/người chưa thành niên có thể cần giấy tờ hoặc người đi kèm theo quy định của hành trình và đơn vị vận chuyển."
      },
      {
        "heading": "Sức khỏe và yêu cầu đặc thù",
        "body": "Khách hàng cần thông báo trước các yêu cầu sức khỏe, khả năng di chuyển, chế độ ăn hoặc nhu cầu hỗ trợ có thể ảnh hưởng đến việc tham gia chương trình. Một số dịch vụ, hoạt động hoặc hành trình có thể có điều kiện riêng về sức khỏe, an toàn hoặc khả năng đáp ứng. Công ty sẽ trao đổi với khách hàng và nhà cung cấp khi nhận được thông tin; việc tiếp nhận yêu cầu không đồng nghĩa mọi yêu cầu đều có thể được đáp ứng."
      },
      {
        "heading": "Giấy tờ tùy thân và xuất nhập cảnh",
        "body": "Khách hàng chịu trách nhiệm cung cấp thông tin chính xác và mang giấy tờ tùy thân hợp lệ. Loại giấy tờ, thời hạn hộ chiếu, visa, giấy đồng ý cho trẻ em và điều kiện nhập cảnh phụ thuộc điểm đến, quốc tịch, hãng vận chuyển và cơ quan có thẩm quyền. Khách cần kiểm tra yêu cầu áp dụng cho hành trình cụ thể trước khi thanh toán và khởi hành; Công ty có thể hỗ trợ thông tin nhưng không thay thế quyết định của cơ quan nhà nước hoặc nhà vận chuyển."
      },
      {
        "heading": "Điều kiện riêng của dịch vụ xe",
        "body": "Dịch vụ xe thuê hoặc vận chuyển áp dụng theo loại xe, hành trình và phương thức thuê được xác nhận. Nếu khách tự lái, điều kiện về tuổi, giấy phép lái xe, giấy tờ, tiền đặt cọc, bảo hiểm, nhận/trả xe, nhiên liệu, giới hạn sử dụng và trách nhiệm khi hư hỏng được thông báo trong báo giá hoặc hợp đồng trước khi khách xác nhận. Nếu thuê xe có lái hoặc xe do đối tác vận hành, lịch trình, điểm đón/trả, thời lượng và phụ phí áp dụng theo xác nhận dịch vụ."
      },
      {
        "heading": "Phạm vi và khả năng cung cấp",
        "body": "Website tiếp nhận yêu cầu từ khách hàng trong và ngoài Việt Nam. Khả năng cung cấp, điểm đón, ngày khởi hành, số chỗ, hạng dịch vụ và phạm vi địa lý phụ thuộc sản phẩm, tình trạng thực tế và xác nhận của nhà cung cấp. Thông tin hiển thị trên website có thể là thông tin tham khảo hoặc giá từ; việc gửi yêu cầu không tự động tạo thành xác nhận đặt dịch vụ."
      },
      {
        "heading": "Xác nhận giao dịch",
        "body": "Đặt dịch vụ được xác nhận khi khách hàng chấp thuận nội dung cuối cùng và nhận xác nhận từ Minh Việt Travel theo kênh đã đăng ký. Với dịch vụ cần kiểm tra chỗ, Công ty xác minh với nhà cung cấp trước khi xác nhận. Thanh toán, mã yêu cầu hoặc thông báo đã gửi biểu mẫu không tự nó chứng minh rằng chỗ đã được nhà cung cấp xác nhận."
      },
      {
        "heading": "Liên hệ",
        "body": "CÔNG TY CỔ PHẦN THƯƠNG MẠI VÀ DỊCH VỤ DU LỊCH MINH VIỆT, mã số thuế 0201320592. Trụ sở chính: Số 3/39 Mỹ Thịnh, Phường Kiến An, Thành phố Hải Phòng, Việt Nam. Địa điểm kinh doanh: Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên, Thành phố Hải Phòng, Việt Nam. Điện thoại: 0934 368 132, 0906 001 359, (0225) 662 7777; Email: info@minhviettravel.com"
      }
    ],
  ),
  "doi-huy-hoan-tien": doc(
    "Phương thức cung cấp dịch vụ, thay đổi, chấm dứt và hoàn tiền",
    "Quy trình đặt, cung cấp chứng từ, thay đổi, hủy dịch vụ và hoàn tiền tại Minh Việt Travel.",
    "Minh Việt Travel cung cấp thông tin, tiếp nhận yêu cầu, báo giá và xác nhận giao dịch với khách hàng. Tùy sản phẩm, dịch vụ được thực hiện trực tiếp bởi Công ty hoặc bởi nhà cung cấp/đối tác được nêu trong xác nhận. Chính sách dưới đây cần được đọc cùng báo giá, chương trình tour, hợp đồng và điều kiện đổi/hủy áp dụng cho từng đặt chỗ.",
    "11/12/2026",
    [
      {
        "heading": "Quy trình đặt và xác nhận",
        "body": "- Khách gửi yêu cầu và thông tin cần thiết. Việc gửi yêu cầu chưa phải xác nhận dịch vụ.\n- Nếu cần kiểm tra chỗ hoặc giá, Minh Việt Travel làm việc với nhà cung cấp và gửi báo giá cuối cùng, phạm vi dịch vụ, các khoản bao gồm/không bao gồm, thời hạn hiệu lực, hạn thanh toán và điều kiện thay đổi/hủy.\n- Khách xem xét và chấp thuận báo giá/điều kiện. Khách thanh toán theo hướng dẫn và thời hạn đã xác nhận.\n- Đơn hàng chỉ được xác nhận khi Minh Việt Travel thông báo xác nhận sau khi hoàn tất các bước cần thiết, bao gồm xác nhận của nhà cung cấp nếu có. Trạng thái đã thanh toán không tự động đồng nghĩa dịch vụ đã được nhà cung cấp xác nhận."
      },
      {
        "heading": "Cung cấp vé, voucher và chứng từ",
        "body": "Sau khi dịch vụ được xác nhận, Minh Việt Travel gửi loại chứng từ phù hợp như vé điện tử, mã đặt chỗ, voucher, xác nhận dịch vụ, chương trình tour hoặc hợp đồng qua email, kênh trực tuyến đã thống nhất hoặc phương thức khác ghi trong xác nhận. Thời điểm gửi phụ thuộc quy trình xuất vé/xác nhận của nhà cung cấp và được nêu trong xác nhận giao dịch; không áp dụng một thời hạn bàn giao chung cho mọi loại dịch vụ. Nếu khách chưa nhận được chứng từ theo thời điểm đã thông báo, khách liên hệ Công ty qua các kênh hỗ trợ.\n\nKhi nhận chứng từ, khách nên kiểm tra ngay họ tên, ngày sử dụng, hành trình, hạng dịch vụ và các thông tin quan trọng. Nếu phát hiện sai sót, vui lòng báo ngay để Công ty phối hợp xử lý. Thông báo sớm giúp giảm nguy cơ phát sinh phí hoặc không kịp điều chỉnh; nội dung này không làm mất quyền yêu cầu hỗ trợ hoặc quyền hợp pháp của khách hàng."
      },
      {
        "heading": "Thay đổi, hủy và chấm dứt dịch vụ",
        "body": "Điều kiện, thời hạn và phí đổi/hủy được xác định theo dịch vụ và nhà cung cấp cụ thể. Các điều kiện áp dụng phải được gửi hoặc hiển thị để khách xem trước khi chấp thuận giao dịch hoặc thanh toán. Báo giá/xác nhận cần nêu khoản phí có thể áp dụng, mốc thời gian, phần chi phí không hoàn lại và cách yêu cầu thay đổi/hủy. Không áp dụng một biểu phí chung cho mọi sản phẩm.\n\n- Vé máy bay: Áp dụng điều kiện của hãng và hạng vé cụ thể, gồm khả năng đổi/hoàn, phí hãng, chênh lệch giá và phí dịch vụ (nếu có). Thời điểm đặt chỗ, thanh toán và xuất vé cần được ghi rõ; mã đặt chỗ chưa chắc là vé đã xuất.\n\n- Khách sạn, khu nghỉ dưỡng, du thuyền, vé tham quan và combo: Áp dụng mốc miễn phí hủy, phí hủy hoặc điều kiện không hoàn theo chính sách của cơ sở/nhà cung cấp được nêu cho đặt chỗ cụ thể.\n\n- Tour, MICE và chương trình thiết kế riêng: Áp dụng điều kiện trong chương trình, báo giá và hợp đồng đã được khách chấp thuận, bao gồm chi phí đã phát sinh hoặc không thể thu hồi nếu đã được thông báo trước.\n\n- Xe thuê và vận chuyển: Áp dụng theo phương thức thuê, loại xe, thời điểm báo hủy, điều kiện đặt cọc, nhận/trả xe, thời gian chờ, nhiên liệu, hư hỏng và điều kiện của nhà cung cấp được ghi trong báo giá/hợp đồng. Không áp dụng khoản phí chưa được thông báo trước, trừ khoản phát sinh do yêu cầu thay đổi của khách hoặc trường hợp pháp luật cho phép.\n\n- Visa và bảo hiểm: Áp dụng theo tiến độ xử lý hồ sơ, lệ phí cơ quan tiếp nhận và thời điểm hợp đồng bảo hiểm có hiệu lực. Khoản đã nộp cho cơ quan/đối tác hoặc phần dịch vụ đã thực hiện chỉ được xử lý theo điều kiện đã thông báo và quy định áp dụng."
      },
      {
        "heading": "Yêu cầu hoàn tiền và xử lý",
        "body": "Khách gửi yêu cầu hủy/hoàn qua email info@minhviettravel.com hoặc kênh chính thức ghi trong xác nhận, kèm mã giao dịch và thông tin cần để xác minh. Minh Việt Travel kiểm tra điều kiện, làm rõ các khoản được hoàn và thông báo số tiền dự kiến trước khi thực hiện hoàn. Nếu cần chờ nhà cung cấp xác nhận hoặc hoàn quỹ, Công ty cập nhật tình trạng và không cam kết thời hạn nằm ngoài khả năng kiểm soát.\n\nTiền được hoàn về phương thức thanh toán ban đầu khi có thể; trường hợp cần chuyển khoản, Công ty xác minh người nhận là khách hàng đã thanh toán hoặc người được ủy quyền hợp lệ. Thời gian ngân hàng/cổng thanh toán ghi có có thể khác với thời gian Công ty gửi lệnh hoàn. Phí ngân hàng hoặc phí xử lý chỉ được khấu trừ khi có căn cứ và đã được thông báo."
      },
      {
        "heading": "Dịch vụ không thể thực hiện và sự kiện bất khả kháng",
        "body": "Nếu dịch vụ không thể thực hiện do sự kiện ngoài khả năng kiểm soát như thiên tai, thời tiết nguy hiểm, đóng cửa sân bay/biên giới, quyết định của cơ quan có thẩm quyền hoặc sự kiện tương tự, các bên phối hợp xem xét phương án đổi lịch, bảo lưu hoặc hoàn phần tiền theo điều kiện dịch vụ và pháp luật áp dụng. Các chi phí đã thanh toán cho nhà cung cấp chỉ được khấu trừ khi khoản đó thực tế không thể thu hồi, có căn cứ và phù hợp điều kiện đã thông báo.\n\nNếu Minh Việt Travel không thực hiện đúng nghĩa vụ do lỗi của Công ty, Công ty phối hợp với khách để khắc phục, bố trí phương án thay thế hoặc hoàn khoản tiền theo nội dung đã thỏa thuận và quy định pháp luật."
      },
      {
        "heading": "Liên hệ",
        "body": "CÔNG TY CỔ PHẦN THƯƠNG MẠI VÀ DỊCH VỤ DU LỊCH MINH VIỆT. Trụ sở chính: Số 3/39 Mỹ Thịnh, Phường Kiến An, Thành phố Hải Phòng, Việt Nam. Địa điểm kinh doanh: Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên, Thành phố Hải Phòng, Việt Nam. Điện thoại: 0934 368 132, 0906 001 359, (0225) 662 7777; Email: info@minhviettravel.com"
      }
    ],
  ),
  "ho-tro-khach-hang": doc(
    "Hình thức và thời gian hỗ trợ khách hàng",
    "Kênh liên hệ, giờ làm việc và cách Minh Việt Travel hỗ trợ khách hàng.",
    "Minh Việt Travel công bố các kênh hỗ trợ để khách hàng gửi yêu cầu tư vấn, hỏi về giao dịch và đề nghị hỗ trợ dịch vụ. Công ty chỉ cam kết thời gian phản hồi trong phạm vi đội ngũ có thể vận hành ổn định; việc gửi tin nhắn ngoài giờ không có nghĩa nhân viên đang trực hoặc sẽ phản hồi ngay.",
    "11/12/2026",
    [
      {
        "heading": "Kênh liên hệ",
        "body": "- Điện thoại: 0934 368 132, 0906 001 359 và (0225) 662 7777.\n- Email: info@minhviettravel.com.\n- Biểu mẫu liên hệ trên www.minhviettravel.com.\n- Facebook Messenger và các tài khoản mạng xã hội chính thức được liên kết/công bố trên website.\n\nTình trạng hoạt động và thời gian theo dõi của từng kênh có thể khác nhau. Khách hàng cần sử dụng thông tin liên hệ đang được hiển thị trên website hoặc chứng từ giao dịch để tránh nhầm với tài khoản giả mạo."
      },
      {
        "heading": "Giờ làm việc và phản hồi",
        "body": "Giờ làm việc trực tiếp tại địa điểm kinh doanh: 08:00–17:30, từ thứ Hai đến thứ Bảy, trừ ngày nghỉ/lễ theo thông báo. Trong giờ làm việc, nhân viên tiếp nhận và phản hồi theo thứ tự, mức độ khẩn cấp và nội dung yêu cầu. Công ty không cam kết một mốc phản hồi cụ thể cho mọi cuộc gọi, email hoặc tin nhắn.\n\nYêu cầu gửi ngoài giờ làm việc được xem xét trong thời gian làm việc tiếp theo. Nếu khách gửi biểu mẫu trên website, việc gửi thành công chỉ xác nhận hệ thống đã nhận thông tin (nếu có thông báo tương ứng), không xác nhận chỗ hoặc dịch vụ đã được đặt."
      },
      {
        "heading": "Hỗ trợ giao dịch đang thực hiện",
        "body": "Với dịch vụ đã xác nhận, khách hàng nên dùng thông tin liên hệ và mã đặt dịch vụ ghi trên vé, voucher hoặc hợp đồng. Nếu chuyến đi sắp khởi hành hoặc phát sinh cần xử lý gấp, hãy gọi số điện thoại được chỉ định trong chứng từ dịch vụ. Khả năng hỗ trợ ngoài giờ phụ thuộc thông tin liên hệ và bố trí thực tế được ghi cho dịch vụ đó; chính sách này không tuyên bố có tổng đài trực 24/7."
      },
      {
        "heading": "Hỗ trợ trực tiếp và thông tin doanh nghiệp",
        "body": "Khách hàng có thể liên hệ trực tiếp tại địa điểm kinh doanh trong giờ làm việc: Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên, Thành phố Hải Phòng, Việt Nam. Đây là địa điểm kinh doanh đã đăng ký, không phải địa chỉ trụ sở chính.\n\nTên doanh nghiệp: CÔNG TY CỔ PHẦN THƯƠNG MẠI VÀ DỊCH VỤ DU LỊCH MINH VIỆT. Mã số thuế: 0201320592. Trụ sở chính: Số 3/39 Mỹ Thịnh, Phường Kiến An, Thành phố Hải Phòng, Việt Nam. Điện thoại: 0934 368 132, 0906 001 359, (0225) 662 7777; Email: info@minhviettravel.com"
      }
    ],
  ),
} satisfies Record<string, PolicyPageContent>
