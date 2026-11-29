import type { ServiceFaqGroup } from '@/lib/service-page/contact'

/**
 * Process steps and grouped Q&A for the bright /insurance page.
 *
 * Every product fact (who can buy, age range, 180-day limit, zones,
 * family formula, plan limits, DBV hotline, rules reference) comes from
 * docs/insurance/Tờ rơi du lịch quốc tế DBV.pdf, the same source as the
 * benefit and premium tables. General claim advice always points to the
 * policy certificate and DBV's own instructions. Editable in Admin →
 * Hỏi đáp (page key `insurance`); this copy is the fallback.
 */

export const insuranceBuySteps = [
  {
    title: 'Tính phí theo hành trình',
    text: 'Chọn vùng đi (Đông Nam Á; Châu Á trừ Nhật Bản, Úc, New Zealand; Toàn cầu), ngày đi, ngày về và gói A, B hoặc C ngay trên trang này.',
  },
  {
    title: 'Gửi thông tin người được bảo hiểm',
    text: 'Bấm "Mua ngay" hoặc nhắn Zalo: họ tên, ngày sinh, số hộ chiếu đúng như trên hộ chiếu, ngày đi và nước đến.',
  },
  {
    title: 'Xác nhận và thanh toán',
    text: 'Chuyên viên Minh Việt kiểm tra thông tin, báo phí chính xác và hướng dẫn thanh toán.',
  },
  {
    title: 'Nhận giấy chứng nhận bảo hiểm',
    text: 'Bạn nhận giấy chứng nhận của DBV để nộp kèm hồ sơ visa và mang theo khi đi. Hãy lưu số tổng đài hỗ trợ in trên giấy chứng nhận.',
  },
]

export const insuranceClaimSteps = [
  {
    title: 'Gọi tổng đài ngay khi có sự cố',
    text: 'Gọi tổng đài CSKH DBV 1900 96 96 90 hoặc số hỗ trợ khẩn cấp in trên giấy chứng nhận, nhất là khi cần nhập viện hay vận chuyển y tế.',
  },
  {
    title: 'Giữ đầy đủ chứng từ gốc',
    text: 'Hóa đơn, biên lai, hồ sơ bệnh án; biên bản của công an, hãng bay hoặc khách sạn tùy sự việc.',
  },
  {
    title: 'Nộp hồ sơ yêu cầu bồi thường',
    text: 'Gửi hồ sơ cho DBV theo hướng dẫn, kèm giấy chứng nhận bảo hiểm và giấy tờ tùy thân. Minh Việt hỗ trợ bạn chuẩn bị hồ sơ khi về nước.',
  },
]

export const insuranceFaqGroups: ServiceFaqGroup[] = [
  {
    id: 'co-ban',
    title: 'Hiểu về bảo hiểm du lịch',
    items: [
      {
        id: 'bh-chi-tra-gi',
        question: 'Bảo hiểm du lịch quốc tế DBV chi trả những gì?',
        answer:
          'Chi phí y tế ở nước ngoài (nội trú, ngoại trú, thai sản, Covid-19), điều trị tiếp theo, vận chuyển y tế khẩn cấp, hồi hương, tử vong hoặc thương tật vĩnh viễn do tai nạn, trách nhiệm cá nhân, hủy hoặc hoãn chuyến đi, cắt ngắn và gián đoạn chuyến đi, chuyến bay trì hoãn, lỡ nối chuyến, hành lý đến chậm, thiệt hại hành lý, mất giấy tờ thông hành và trợ giúp 24/7. Mức chi trả từng quyền lợi xem ở bảng quyền lợi trên trang này.',
      },
      {
        id: 'bh-ai-mua-duoc',
        question: 'Ai được mua bảo hiểm này?',
        answer:
          'Công dân Việt Nam và người nước ngoài cư trú hợp pháp tại Việt Nam, từ 6 tuần tuổi đến 75 tuổi. Trẻ em dưới 10 tuổi phải có một người trưởng thành đi kèm và được bảo hiểm trong cùng một hợp đồng. Áp dụng cho cá nhân, gia đình, tổ chức và khách đi theo tour.',
      },
      {
        id: 'bh-thoi-han',
        question: 'Bảo hiểm có hiệu lực tối đa bao lâu?',
        answer: 'Mỗi chuyến đi được bảo hiểm tối đa 180 ngày. Phí tính theo số ngày của chuyến đi, chia thành các khung từ 1 đến 5 ngày tới 173 đến 180 ngày.',
      },
      {
        id: 'bh-vung',
        question: 'Có những vùng bảo hiểm nào? Đi Nhật Bản chọn vùng nào?',
        answer:
          'Có 3 vùng: Đông Nam Á; Châu Á (không gồm Nhật Bản), Úc và New Zealand; và Toàn cầu. Nhật Bản không nằm trong vùng Châu Á của sản phẩm này, nên đi Nhật Bản cần chọn vùng Toàn cầu. Đi châu Âu, Mỹ cũng chọn Toàn cầu.',
      },
      {
        id: 'bh-chon-goi',
        question: 'Nên chọn gói A, B hay C?',
        answer:
          'Ba gói khác nhau ở mức trách nhiệm: tổng hạn mức y tế 50.000 USD (gói A), 70.000 USD (gói B) và 100.000 USD (gói C), cùng các quyền lợi khác tăng theo. Gói A hợp chuyến ngắn, ngân sách tiết kiệm; gói B cân bằng cho phần lớn chuyến du lịch, công tác; gói C cho người đi xa, dài ngày hoặc muốn hạn mức cao nhất. Quyền lợi golf chỉ có ở gói B và C.',
      },
    ],
  },
  {
    id: 'phi-mua',
    title: 'Phí và cách mua',
    items: [
      {
        id: 'bh-phi-bao-nhieu',
        question: 'Phí bảo hiểm bao nhiêu?',
        answer:
          'Phí tùy vùng, số ngày và gói. Theo biểu phí của DBV, mức thấp nhất là 140.000 đồng mỗi người cho chuyến Đông Nam Á từ 1 đến 5 ngày, gói A. Dùng công cụ tính phí trên trang này để xem phí đúng hành trình của bạn; chuyên viên sẽ xác nhận lại trước khi phát hành.',
      },
      {
        id: 'bh-gia-dinh',
        question: 'Phí bảo hiểm cho gia đình tính như thế nào?',
        answer:
          'Phí gia đình bằng phí cá nhân nhân với (số người trong gia đình trừ 1). Ví dụ gia đình 4 người trả bằng phí của 3 người. Gói gia đình chỉ gồm bố, mẹ và các con hợp pháp, không áp dụng cho nhóm bạn bè hay đồng nghiệp.',
      },
      {
        id: 'bh-mua-khi-nao',
        question: 'Nên mua bảo hiểm khi nào?',
        answer:
          'Nên mua ngay khi đã chốt ngày đi. Nếu cần xin visa thì mua trước khi nộp hồ sơ, vì nhiều nước (đặc biệt khối Schengen) yêu cầu giấy chứng nhận bảo hiểm trong hồ sơ. Mua sớm còn giúp bạn được bảo vệ quyền lợi hủy hoặc hoãn chuyến theo điều khoản.',
      },
      {
        id: 'bh-mua-qua-minh-viet',
        question: 'Mua bảo hiểm qua Minh Việt Travel như thế nào?',
        answer:
          'Tính phí trên trang này rồi bấm "Mua ngay", hoặc nhắn Zalo, gọi hotline 0934 368 132. Chuyên viên Minh Việt liên hệ xác nhận thông tin người được bảo hiểm, hướng dẫn thanh toán và gửi giấy chứng nhận bảo hiểm cho bạn. Khách mua tour, vé máy bay, làm visa tại Minh Việt có thể mua cùng lúc.',
      },
      {
        id: 'bh-doanh-nghiep',
        question: 'Doanh nghiệp mua cho đoàn công tác, du lịch khen thưởng được không?',
        answer:
          'Được. Sản phẩm áp dụng cho cả tổ chức và khách đi theo tour. Gửi danh sách đoàn (họ tên, ngày sinh, số hộ chiếu), lịch trình và vùng đi, Minh Việt báo phí cho cả đoàn và có thể kết hợp cùng vé máy bay, visa, chương trình MICE.',
      },
    ],
  },
  {
    id: 'visa',
    title: 'Bảo hiểm và visa',
    items: [
      {
        id: 'bh-dung-xin-visa',
        question: 'Bảo hiểm này có dùng để xin visa được không?',
        answer:
          'Tờ giới thiệu sản phẩm của DBV ghi "Hợp lệ xin visa quốc tế". Mỗi nước có yêu cầu riêng về mức và phạm vi bảo hiểm, nên hãy báo nước bạn xin visa để chuyên viên chọn gói đáp ứng đúng yêu cầu.',
      },
      {
        id: 'bh-schengen',
        question: 'Xin visa Schengen cần bảo hiểm mức bao nhiêu?',
        answer:
          'Theo Bộ luật Thị thực EU, bảo hiểm y tế du lịch phải có mức tối thiểu 30.000 EUR, chi trả cấp cứu, nằm viện và hồi hương, hiệu lực toàn khối Schengen trong suốt chuyến đi. Khi mua, chọn vùng Toàn cầu và đúng ngày đi, ngày về như trong hồ sơ visa.',
      },
    ],
  },
  {
    id: 'boi-thuong',
    title: 'Khi cần bồi thường',
    items: [
      {
        id: 'bh-lien-he-ai',
        question: 'Gặp sự cố ở nước ngoài thì liên hệ ai?',
        answer:
          'Gọi ngay tổng đài CSKH DBV 1900 96 96 90 hoặc số hỗ trợ khẩn cấp in trên giấy chứng nhận bảo hiểm để được hướng dẫn, đặc biệt khi cần nhập viện hay vận chuyển y tế. Bạn cũng có thể báo cho Minh Việt qua hotline 0934 368 132 để được hỗ trợ thêm.',
      },
      {
        id: 'bh-ho-so-boi-thuong',
        question: 'Hồ sơ yêu cầu bồi thường gồm những gì?',
        answer:
          'Thường gồm: hóa đơn, biên lai chi phí bản gốc; hồ sơ bệnh án hoặc biên bản sự việc (của công an, hãng bay, khách sạn tùy trường hợp); giấy chứng nhận bảo hiểm và giấy tờ tùy thân. Danh mục chính xác theo hướng dẫn của DBV cho từng quyền lợi.',
      },
      {
        id: 'bh-hanh-ly-cham',
        question: 'Hành lý đến chậm hoặc bị thất lạc thì làm gì?',
        answer:
          'Báo ngay cho hãng bay tại sân bay và lấy biên bản bất thường hành lý (PIR), giữ hóa đơn các vật dụng thiết yếu phải mua thêm. Bảo hiểm có quyền lợi cho hành lý đến chậm và thiệt hại hành lý, giới hạn cụ thể xem trong bảng quyền lợi.',
      },
      {
        id: 'bh-khong-chi-tra',
        question: 'Những trường hợp nào bảo hiểm không chi trả?',
        answer:
          'Mỗi hợp đồng có danh sách điểm loại trừ riêng, ghi trong quy tắc bảo hiểm của DBV. Hãy đọc kỹ phần loại trừ trước khi mua, và hỏi chuyên viên nếu bạn có bệnh sẵn có hoặc dự định tham gia hoạt động mạo hiểm. Bài viết "Những trường hợp bảo hiểm du lịch thường không chi trả" trong mục Kiến thức có giải thích thêm.',
      },
    ],
  },
]

export const allInsuranceFaqs = insuranceFaqGroups.flatMap((group) => group.items)
