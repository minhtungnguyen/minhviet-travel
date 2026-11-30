import type { ServiceFaqGroup } from '@/lib/service-page/contact'

/**
 * Content for the /visa service page.
 *
 * Rules for this file:
 * - Visa rules come from the official source linked on each country
 *   (embassy, visa application centre, government portal). Each country
 *   lists `sources` with the date we read them.
 * - Anything we could not read from an official page ourselves is marked
 *   `confirm: true` and listed in docs/visa/VISA-SERVICE-PAGE.md for the
 *   business to double-check before launch.
 * - No Minh Việt service fee, no "tỷ lệ đậu" and no guarantee: the
 *   decision belongs to the consulate.
 * - Consular fees are quoted only where the official page itself states
 *   them, with the source.
 */

export const visaServiceSeo = {
  title: 'Dịch vụ làm visa du lịch, công tác tại Hải Phòng | Minh Việt Travel',
  description:
    'Tư vấn và chuẩn bị hồ sơ visa Hàn Quốc, Nhật Bản, Trung Quốc, Đài Loan, Schengen, Anh, Mỹ, Úc. Checklist hồ sơ theo từng nước, quy trình rõ ràng, hotline 0934 368 132.',
  canonicalPath: '/visa',
  ogImage: '/images/thuc-te/hop-van-phong.webp',
}

export type VisaSource = { label: string; url: string; readOn?: string }

export type VisaCountry = {
  id: string
  name: string
  /** Short visa name as the issuing country calls it. */
  visaType: string
  region: 'asia' | 'europe' | 'americas-oceania'
  /** Where/how the application is lodged. */
  howToApply: string
  /** Facts worth knowing up front (time, validity, official fee where published). */
  keyFacts: string[]
  /** Documents typical for a tourist application. Always "tham khảo": the consulate may ask for more. */
  documents: string[]
  sources: VisaSource[]
  /** Photo from the site's own library. Countries without a matching photo get an illustrated postcard header. */
  image?: { src: string; alt: string }
  /** Gradient for the postcard header when there is no photo. */
  tint?: string
  /** True when at least one statement could not be checked on an official page yet. */
  confirm?: boolean
}

/** Documents nearly every tourist visa asks for. Shown once, above the country cards. */
export const commonVisaDocuments = [
  'Hộ chiếu bản gốc còn hạn (thường từ 6 tháng trở lên tính đến ngày về) và còn trang trống, kèm hộ chiếu cũ nếu có',
  'Ảnh thẻ nền trắng chụp gần đây, đúng kích thước của từng nước',
  'Tờ khai xin thị thực điền đầy đủ, trung thực, khớp với giấy tờ',
  'Căn cước công dân; giấy tờ quan hệ gia đình nếu đi cùng người thân',
  'Chứng minh công việc: hợp đồng lao động, đơn nghỉ phép có xác nhận, hoặc giấy phép kinh doanh nếu là chủ doanh nghiệp',
  'Chứng minh tài chính: sao kê tài khoản vài tháng gần nhất, sổ tiết kiệm, giấy tờ tài sản',
  'Lịch trình chuyến đi, xác nhận đặt phòng và đặt chỗ vé máy bay khứ hồi',
  'Bảo hiểm du lịch quốc tế (bắt buộc với Schengen, nên có với mọi nước)',
]

export const visaCountries: VisaCountry[] = [
  {
    id: 'han-quoc',
    image: { src: '/tour-korea.webp', alt: 'Cung điện cổ giữa mùa lá đỏ ở Seoul, Hàn Quốc' },
    name: 'Hàn Quốc',
    visaType: 'Visa du lịch ngắn hạn (C-3-9)',
    region: 'asia',
    howToApply:
      'Nộp hồ sơ tại Trung tâm tiếp nhận thị thực Hàn Quốc (KVAC) theo khu vực cư trú, Đại sứ quán Hàn Quốc xét duyệt.',
    keyFacts: [
      'Hồ sơ chứng minh tài chính và công việc được xem kỹ',
      'Danh mục giấy tờ thay đổi theo từng thời kỳ, nên xem thông báo mới nhất của Đại sứ quán trước khi nộp',
    ],
    documents: [
      'Hộ chiếu, ảnh, tờ khai theo mẫu của Đại sứ quán',
      'Giấy tờ chứng minh công việc và thu nhập',
      'Sổ tiết kiệm hoặc sao kê tài khoản',
      'Giấy tờ chứng minh nơi cư trú tại Việt Nam',
    ],
    sources: [{ label: 'Đại sứ quán Hàn Quốc tại Việt Nam', url: 'https://overseas.mofa.go.kr/vn-vi/index.do' }],
    confirm: true,
  },
  {
    id: 'nhat-ban',
    image: { src: '/tour-tokyo.webp', alt: 'Núi Phú Sĩ và Tokyo mùa hoa anh đào' },
    name: 'Nhật Bản',
    visaType: 'Visa ngắn hạn (du lịch, thăm thân, công tác)',
    region: 'asia',
    howToApply:
      'Minh Việt nhận hồ sơ, hướng dẫn hoàn thiện giấy tờ và chuyển nộp theo đúng kênh tiếp nhận mà Đại sứ quán Nhật Bản quy định.',
    keyFacts: [
      'Đại sứ quán có thủ tục giản lược cho một số đối tượng (cán bộ cơ quan nhà nước, nhân viên doanh nghiệp niêm yết, giảng viên đại học...) và người thân của họ, lưu trú tối đa 30 ngày',
      'Ghi rõ mục đích chuyến đi trong tờ khai',
    ],
    documents: [
      'Hộ chiếu, tờ khai có dán ảnh',
      'Xác nhận công việc',
      'Lịch trình, chứng minh tài chính',
      'Diện thủ tục giản lược: thêm thẻ bảo hiểm y tế (bản gốc để đối chiếu và một bản sao) và giấy tờ chứng minh thuộc diện',
    ],
    sources: [
      {
        label: 'Đại sứ quán Nhật Bản: Về việc đơn giản thủ tục xin visa',
        url: 'https://www.vn.emb-japan.go.jp/files/000557022.pdf',
        readOn: '2026-11-29',
      },
      { label: 'Đại sứ quán Nhật Bản tại Việt Nam', url: 'https://www.vn.emb-japan.go.jp/' },
    ],
    confirm: true,
  },
  {
    id: 'trung-quoc',
    tint: 'from-[#ff7a59] via-[#ff9f43] to-[#ffd166]',
    name: 'Trung Quốc',
    visaType: 'Visa du lịch (loại L)',
    region: 'asia',
    howToApply:
      'Nộp tại Trung tâm dịch vụ thị thực Trung Quốc ở Hà Nội, Đà Nẵng hoặc TP. Hồ Chí Minh. Chọn loại visa và chuẩn bị giấy tờ theo hướng dẫn trên website của Trung tâm.',
    keyFacts: ['Trung tâm Hà Nội: 024 3275 3888', 'Danh mục giấy tờ cụ thể đăng trên website Trung tâm theo từng loại visa'],
    documents: [
      'Hộ chiếu, ảnh, tờ khai trực tuyến',
      'Lịch trình, đặt phòng và vé máy bay',
      'Giấy tờ công việc, tài chính khi được yêu cầu',
    ],
    sources: [{ label: 'Trung tâm dịch vụ thị thực Trung Quốc tại Hà Nội', url: 'https://www.visaforchina.cn/HAN4_EN/', readOn: '2026-11-29' }],
    confirm: true,
  },
  {
    id: 'dai-loan',
    tint: 'from-[#17c3b2] via-[#4cc9f0] to-[#4361ee]',
    name: 'Đài Loan',
    visaType: 'Visa du lịch',
    region: 'asia',
    howToApply:
      'Khai tờ khai trực tuyến tại visawebapp.boca.gov.tw, in và ký, rồi nộp cùng giấy tờ tại Văn phòng Kinh tế và Văn hóa Đài Bắc. Người đang có visa còn hạn hoặc đã hết hạn của một số nước được chỉ định có thể đăng ký nhập cảnh có điều kiện qua hệ thống trực tuyến của Sở Di dân.',
    keyFacts: [
      'Lệ phí theo Văn phòng: 50 USD, xét 5 ngày làm việc; khẩn 75 USD, 2 ngày làm việc',
      'Visa có giá trị 3 tháng, lưu trú tối đa 14 ngày',
      'Văn phòng có thể yêu cầu phỏng vấn hoặc bổ sung giấy tờ',
    ],
    documents: [
      'Hộ chiếu bản gốc còn hạn trên 6 tháng và bản sao trang thông tin',
      'Tờ khai trực tuyến đã in, ký; 2 ảnh 3,5 x 4,5 cm nền trắng chụp trong 6 tháng',
      'Chứng minh công việc (hợp đồng lao động, bảo hiểm xã hội do công ty đóng, đơn nghỉ phép có ký đóng dấu) hoặc chứng minh tài chính (sao kê 6 tháng có xác nhận ngân hàng, sổ tiết kiệm, giấy tờ nhà đất)',
      'Chương trình tour, đặt phòng khách sạn',
      'Vé máy bay khứ hồi (nộp sau khi hồ sơ được duyệt)',
    ],
    sources: [
      {
        label: 'Văn phòng Kinh tế và Văn hóa Đài Bắc tại Hà Nội: Thủ tục xin visa du lịch Đài Loan',
        url: 'https://www.roc-taiwan.org/uploads/sites/233/2026/03/dulich.pdf',
        readOn: '2026-11-29',
      },
    ],
  },
  {
    id: 'schengen',
    image: { src: '/tour-europe.webp', alt: 'Làng ven hồ dưới chân núi tuyết ở châu Âu' },
    name: 'Châu Âu (Schengen)',
    visaType: 'Visa Schengen ngắn hạn (loại C)',
    region: 'europe',
    howToApply:
      'Nộp tại cơ quan lãnh sự (hoặc trung tâm tiếp nhận được ủy quyền) của nước bạn lưu trú lâu nhất. Nếu số ngày ở các nước bằng nhau, nộp tại nước nhập cảnh đầu tiên. Lấy dấu vân tay khi nộp.',
    keyFacts: [
      'Lệ phí theo Liên minh châu Âu: 90 EUR người lớn, 45 EUR trẻ em 6 đến 12 tuổi',
      'Nộp sớm nhất 6 tháng và muộn nhất 15 ngày trước chuyến đi',
      'Thời gian xét thông thường 15 ngày, có thể kéo dài đến 45 ngày nếu cần thẩm tra thêm',
      'Bảo hiểm y tế du lịch bắt buộc, mức tối thiểu 30.000 EUR, hiệu lực toàn khối Schengen',
    ],
    documents: [
      'Hộ chiếu còn hạn ít nhất 3 tháng sau ngày dự kiến rời khối Schengen',
      'Tờ khai xin visa, ảnh theo chuẩn ICAO',
      'Bảo hiểm y tế du lịch (cấp cứu, nằm viện, hồi hương)',
      'Giấy tờ chứng minh mục đích chuyến đi, nơi lưu trú, tài chính và ý định quay về',
    ],
    sources: [
      {
        label: 'Ủy ban châu Âu: Applying for a Schengen visa',
        url: 'https://home-affairs.ec.europa.eu/policies/schengen/schengen-visas/applying-schengen-visa_en',
        readOn: '2026-11-29',
      },
      {
        label: 'Bộ luật Thị thực EU (Quy định 810/2009), Điều 15 về bảo hiểm',
        url: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32009R0810',
      },
    ],
  },
  {
    id: 'anh',
    tint: 'from-[#3a86ff] via-[#5e60ce] to-[#ff6b9a]',
    name: 'Vương quốc Anh',
    visaType: 'Standard Visitor visa',
    region: 'europe',
    howToApply:
      'Công dân Việt Nam cần visa để du lịch Anh. Nộp đơn trực tuyến trên GOV.UK, sau đó đến trung tâm tiếp nhận thị thực để lấy sinh trắc học (vân tay, ảnh).',
    keyFacts: [
      'Có thể nộp sớm tới 3 tháng trước ngày đi',
      'Thời gian xét và lệ phí theo công bố hiện hành trên GOV.UK',
    ],
    documents: [
      'Hộ chiếu còn hạn',
      'Chứng minh tài chính đủ chi trả chuyến đi',
      'Lịch trình, nơi lưu trú',
      'Giấy tờ chứng minh công việc và ràng buộc tại Việt Nam',
    ],
    sources: [
      { label: 'GOV.UK: Check if you need a UK visa (Việt Nam, du lịch)', url: 'https://www.gov.uk/check-uk-visa/y/vietnam/no/tourism/no', readOn: '2026-11-29' },
      { label: 'GOV.UK: Standard Visitor visa', url: 'https://www.gov.uk/standard-visitor' },
    ],
    confirm: true,
  },
  {
    id: 'my',
    image: { src: '/dest-usa.webp', alt: 'Tượng Nữ thần Tự do và đường chân trời New York lúc hoàng hôn' },
    name: 'Hoa Kỳ',
    visaType: 'Visa du lịch, công tác (B1/B2)',
    region: 'americas-oceania',
    howToApply:
      'Khai đơn DS-160 trực tuyến, đóng lệ phí, đặt lịch và phỏng vấn trực tiếp tại Đại sứ quán Hoa Kỳ ở Hà Nội hoặc Tổng Lãnh sự quán ở TP. Hồ Chí Minh.',
    keyFacts: [
      'Kết quả quyết định chủ yếu qua buổi phỏng vấn',
      'Lệ phí và lịch hẹn theo hệ thống đặt hẹn chính thức, thay đổi theo từng thời kỳ',
    ],
    documents: [
      'Hộ chiếu còn hạn, trang xác nhận DS-160, biên nhận lệ phí, thư hẹn phỏng vấn',
      'Ảnh theo chuẩn của Bộ Ngoại giao Hoa Kỳ',
      'Giấy tờ chứng minh công việc, tài chính, ràng buộc gia đình (mang theo khi phỏng vấn)',
    ],
    sources: [
      { label: 'Bộ Ngoại giao Hoa Kỳ: Visitor Visa', url: 'https://travel.state.gov/content/travel/en/us-visas/tourism-visit/visitor.html' },
      { label: 'Khai đơn DS-160', url: 'https://ceac.state.gov/GENNIV/' },
    ],
    confirm: true,
  },
  {
    id: 'uc',
    image: { src: '/images/visa/sydney.webp', alt: 'Nhà hát Opera và cầu cảng Sydney lúc hoàng hôn' },
    name: 'Úc',
    visaType: 'Visitor visa (subclass 600)',
    region: 'americas-oceania',
    howToApply:
      'Nộp trực tuyến qua tài khoản ImmiAccount của Bộ Nội vụ Úc. Người nộp ngoài nước Úc bắt buộc nộp online, có thể được yêu cầu lấy sinh trắc học.',
    keyFacts: ['Lệ phí và thời gian xét theo công bố của Bộ Nội vụ Úc', 'Có thể được yêu cầu khám sức khỏe tùy hồ sơ'],
    documents: [
      'Hộ chiếu (bản scan)',
      'Chứng minh tài chính, công việc',
      'Lịch trình, thư mời nếu thăm thân',
      'Giấy tờ chứng minh ràng buộc tại Việt Nam',
    ],
    sources: [
      {
        label: 'Bộ Nội vụ Úc: Visitor visa (subclass 600)',
        url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600',
      },
    ],
    confirm: true,
  },
]

/** Visa-free short trips for Vietnamese ordinary passports (ASEAN). Photos from the site's library. */
export const aseanVisaFree = [
  { name: 'Singapore', image: { src: '/images/visa/singapore-marina-bay.webp', alt: 'Vịnh Marina Singapore về đêm' } },
  { name: 'Thái Lan', image: { src: '/dest-thailand.webp', alt: 'Chùa Wat Arun bên sông Chao Phraya, Bangkok' } },
  { name: 'Indonesia (Bali)', image: { src: '/tour-bali.webp', alt: 'Ruộng bậc thang và đền cổ ở Bali lúc bình minh' } },
]

export const visaRegions: { id: VisaCountry['region']; title: string }[] = [
  { id: 'asia', title: 'Châu Á' },
  { id: 'europe', title: 'Châu Âu' },
  { id: 'americas-oceania', title: 'Châu Mỹ & châu Úc' },
]

/** What Minh Việt does. Kept to work a travel agency actually does; confirm scope with the business. */
export const visaServiceScope = [
  { title: 'Tư vấn đúng loại visa', text: 'Xác định loại visa, nơi nộp và thời điểm nộp phù hợp với lịch trình của bạn.' },
  { title: 'Checklist theo hồ sơ của bạn', text: 'Danh mục giấy tờ riêng cho người đi làm, chủ doanh nghiệp, người nghỉ hưu, học sinh, trẻ em đi cùng.' },
  { title: 'Rà soát trước khi nộp', text: 'Kiểm tra tờ khai, giấy tờ, sự khớp thông tin giữa các tài liệu để hạn chế phải bổ sung.' },
  { title: 'Trọn gói chuyến đi', text: 'Chuẩn bị đặt chỗ vé máy bay, khách sạn, bảo hiểm du lịch đi kèm hồ sơ.' },
]

export const visaSteps = [
  { title: 'Gửi nhu cầu', text: 'Cho Minh Việt biết nước muốn đến, mục đích, ngày dự kiến đi và số người qua form, Zalo hoặc hotline.' },
  { title: 'Nhận tư vấn và checklist', text: 'Chuyên viên tư vấn loại visa, thời gian cần chuẩn bị và gửi danh mục giấy tờ theo hồ sơ của bạn.' },
  { title: 'Chuẩn bị và rà soát hồ sơ', text: 'Bạn chuẩn bị giấy tờ; Minh Việt hướng dẫn điền tờ khai và kiểm tra lại trước khi nộp.' },
  { title: 'Nộp hồ sơ', text: 'Nộp tại cơ quan lãnh sự hoặc trung tâm tiếp nhận. Lấy sinh trắc học hoặc phỏng vấn thì bạn đến trực tiếp theo lịch hẹn.' },
  { title: 'Nhận kết quả', text: 'Theo dõi tình trạng hồ sơ, hỗ trợ bổ sung khi được yêu cầu và nhận lại hộ chiếu.' },
]

export const visaFaqGroups: ServiceFaqGroup[] = [
  {
    id: 'chung',
    title: 'Hiểu đúng về visa',
    items: [
      {
        id: 'visa-la-gi',
        question: 'Visa (thị thực) là gì? Có visa là chắc chắn được nhập cảnh không?',
        answer:
          'Visa là giấy phép do nước đến cấp, cho phép bạn đề nghị nhập cảnh với một mục đích và thời hạn nhất định. Có visa chưa phải là chắc chắn được vào: nhân viên cửa khẩu vẫn có thể hỏi về mục đích chuyến đi, nơi ở, vé về. Hãy mang theo bản in đặt phòng, vé máy bay và bảo hiểm khi đi.',
      },
      {
        id: 'visa-nop-truoc-bao-lau',
        question: 'Nên chuẩn bị hồ sơ visa trước chuyến đi bao lâu?',
        answer:
          'Nên bắt đầu từ 1 đến 2 tháng trước ngày đi, sớm hơn vào mùa cao điểm. Mỗi nước có quy định riêng: ví dụ visa Schengen nộp sớm nhất 6 tháng và muộn nhất 15 ngày trước chuyến đi; visa Anh có thể nộp sớm tới 3 tháng. Cộng thêm thời gian xin giấy tờ (xác nhận công việc, sao kê ngân hàng) và thời gian xét của lãnh sự.',
      },
      {
        id: 'visa-nuoc-nao',
        question: 'Minh Việt làm visa cho những nước nào?',
        answer:
          'Hơn 30 quốc gia và vùng lãnh thổ: Hàn Quốc, Nhật Bản, Trung Quốc, Đài Loan, Hồng Kông, Ma Cao, khối Schengen, Anh, Nga, Thổ Nhĩ Kỳ, Mỹ, Canada, Úc, New Zealand, Dubai, Ả Rập Xê Út, Qatar, Oman, Ấn Độ, Ai Cập và nhiều nước khác, gồm cả e-visa và gia hạn visa. Minh Việt cũng hỗ trợ e-visa Việt Nam, miễn thị thực, thẻ tạm trú cho người nước ngoài. Xem danh sách đầy đủ ở mục "Tất cả visa Minh Việt nhận làm" trên trang này.',
      },
      {
        id: 'visa-dam-bao-dau',
        question: 'Minh Việt có cam kết đậu visa không?',
        answer:
          'Không. Quyết định cấp visa hoàn toàn thuộc về cơ quan lãnh sự của nước đến, không đơn vị nào có thể cam kết thay. Điều Minh Việt làm được là tư vấn đúng loại visa, giúp hồ sơ đầy đủ, nhất quán và trung thực, để bạn nộp với hồ sơ tốt nhất có thể. Hãy cẩn trọng với nơi quảng cáo "bao đậu" hoặc đề nghị làm giấy tờ không đúng sự thật: khai sai có thể khiến bạn bị từ chối và ảnh hưởng các lần xin sau.',
      },
      {
        id: 'visa-chi-phi',
        question: 'Chi phí làm visa gồm những khoản nào?',
        answer:
          'Thường gồm lệ phí lãnh sự (nộp cho đại sứ quán hoặc trung tâm tiếp nhận, mức do nước đó quy định) và phí dịch vụ nếu bạn dùng dịch vụ hỗ trợ. Có thể phát sinh thêm phí dịch thuật, chuyển phát, bảo hiểm du lịch. Minh Việt báo rõ từng khoản trước khi bạn quyết định. Lệ phí lãnh sự thường không được hoàn lại nếu hồ sơ bị từ chối.',
      },
      {
        id: 'visa-tu-di-nop',
        question: 'Tôi có phải tự đến nộp hồ sơ hay phỏng vấn không?',
        answer:
          'Tùy nước. Nhiều nước yêu cầu người xin visa đến trực tiếp để lấy vân tay, chụp ảnh (ví dụ khối Schengen, Anh) hoặc phỏng vấn (Hoa Kỳ). Phần chuẩn bị, rà soát giấy tờ và hướng dẫn điền tờ khai thì Minh Việt hỗ trợ trước để bạn chỉ cần đến đúng lịch hẹn.',
      },
      {
        id: 'visa-han-ho-chieu',
        question: 'Hộ chiếu cần còn hạn bao lâu?',
        answer:
          'Phần lớn các nước yêu cầu hộ chiếu còn hạn từ 6 tháng trở lên và còn trang trống. Riêng khối Schengen yêu cầu hộ chiếu còn hạn ít nhất 3 tháng sau ngày dự kiến rời khối. Nếu hộ chiếu sắp hết hạn, nên làm hộ chiếu mới trước rồi mới xin visa.',
      },
    ],
  },
  {
    id: 'ho-so',
    title: 'Chuẩn bị hồ sơ',
    items: [
      {
        id: 'visa-chung-minh-tai-chinh',
        question: 'Chứng minh tài chính thế nào là đủ?',
        answer:
          'Không có một con số chung cho mọi nước. Lãnh sự xem bạn có đủ khả năng chi trả chuyến đi và có nguồn thu nhập ổn định hay không, qua sao kê tài khoản, sổ tiết kiệm, giấy tờ tài sản, thu nhập. Sao kê nên thể hiện giao dịch đều đặn, tránh nạp một khoản lớn ngay trước khi nộp mà không giải thích được nguồn.',
      },
      {
        id: 'visa-tu-do-chu-dn',
        question: 'Tôi là chủ doanh nghiệp, kinh doanh tự do hoặc đã nghỉ hưu thì chứng minh công việc bằng gì?',
        answer:
          'Chủ doanh nghiệp thường dùng giấy chứng nhận đăng ký doanh nghiệp, giấy tờ thuế. Kinh doanh hộ gia đình dùng giấy phép hộ kinh doanh. Người nghỉ hưu dùng quyết định nghỉ hưu hoặc giấy tờ lương hưu. Người làm tự do cần giấy tờ thể hiện thu nhập. Minh Việt sẽ gợi ý giấy tờ phù hợp với từng trường hợp.',
      },
      {
        id: 'visa-tre-em',
        question: 'Trẻ em đi cùng bố mẹ cần thêm giấy tờ gì?',
        answer:
          'Thường cần giấy khai sinh, hộ chiếu riêng của trẻ, và giấy đồng ý của bố hoặc mẹ không đi cùng (nếu trẻ chỉ đi với một người). Một số nước có lệ phí riêng cho trẻ em, ví dụ Schengen là 45 EUR cho trẻ từ 6 đến 12 tuổi.',
      },
      {
        id: 'visa-bi-tu-choi',
        question: 'Bị từ chối visa có xin lại được không?',
        answer:
          'Thường vẫn nộp lại được, nhưng nên tìm hiểu lý do từ chối (nếu có trong thư trả lời) và khắc phục trước khi nộp lại. Khi khai tờ khai lần sau, cần trả lời trung thực câu hỏi về lần bị từ chối trước. Minh Việt có thể xem lại hồ sơ cũ để tư vấn.',
      },
      {
        id: 'visa-dich-thuat',
        question: 'Giấy tờ tiếng Việt có cần dịch không?',
        answer:
          'Nhiều nước yêu cầu bản dịch tiếng Anh hoặc tiếng của nước đến cho giấy tờ tiếng Việt, có nơi yêu cầu dịch công chứng. Yêu cầu cụ thể nằm trong danh mục của từng cơ quan lãnh sự; chuyên viên sẽ báo trong checklist của bạn.',
      },
    ],
  },
  {
    id: 'theo-nuoc',
    title: 'Theo từng nước',
    items: [
      {
        id: 'visa-schengen-nuoc-nao',
        question: 'Đi nhiều nước châu Âu thì nộp visa Schengen ở nước nào?',
        answer:
          'Nộp tại nước bạn lưu trú lâu nhất. Nếu số ngày ở các nước bằng nhau, nộp tại nước bạn nhập cảnh đầu tiên. Visa Schengen loại C cho phép đi lại trong khối, lưu trú ngắn hạn theo thời hạn ghi trên visa.',
      },
      {
        id: 'visa-schengen-bao-hiem',
        question: 'Bảo hiểm cho visa Schengen cần mức bao nhiêu?',
        answer:
          'Theo Bộ luật Thị thực EU, bảo hiểm y tế du lịch phải có mức trách nhiệm tối thiểu 30.000 EUR, chi trả cấp cứu, nằm viện và hồi hương, có hiệu lực trên toàn khối Schengen trong suốt thời gian lưu trú. Minh Việt có bảo hiểm du lịch quốc tế để bạn nộp kèm hồ sơ, xem tại trang Bảo hiểm du lịch.',
      },
      {
        id: 'visa-dai-loan-online',
        question: 'Đã có visa Mỹ, Nhật hay châu Âu thì đi Đài Loan có cần xin visa không?',
        answer:
          'Theo hướng dẫn của Văn phòng Kinh tế và Văn hóa Đài Bắc, công dân Việt Nam có visa của một số nước được chỉ định có thể đăng ký nhập cảnh có điều kiện qua hệ thống trực tuyến của Sở Di dân Đài Loan, không cần xin visa giấy. Danh sách nước và điều kiện cụ thể nằm trên hệ thống đó; nếu không đủ điều kiện, bạn xin visa du lịch theo thủ tục thông thường.',
      },
      {
        id: 'visa-asean',
        question: 'Đi các nước Đông Nam Á có cần visa không?',
        answer:
          'Công dân Việt Nam mang hộ chiếu phổ thông được miễn thị thực ngắn ngày khi đi du lịch các nước ASEAN, số ngày lưu trú tùy từng nước. Bạn vẫn cần hộ chiếu còn hạn từ 6 tháng và vé khứ hồi. Hãy kiểm tra lại quy định ngay trước chuyến đi vì chính sách có thể thay đổi.',
      },
      {
        id: 'visa-my-phong-van',
        question: 'Xin visa Mỹ có bắt buộc phỏng vấn không?',
        answer:
          'Phần lớn người xin visa du lịch, công tác Mỹ lần đầu phải phỏng vấn trực tiếp tại Đại sứ quán ở Hà Nội hoặc Tổng Lãnh sự quán ở TP. Hồ Chí Minh. Một số trường hợp gia hạn có thể được miễn phỏng vấn theo quy định từng thời kỳ. Hãy trả lời ngắn gọn, trung thực và đúng với thông tin đã khai trong DS-160.',
      },
    ],
  },
  {
    id: 'doanh-nghiep',
    title: 'Đoàn và doanh nghiệp',
    items: [
      {
        id: 'visa-doan',
        question: 'Doanh nghiệp đi đoàn công tác, hội chợ, du lịch khen thưởng thì làm visa thế nào?',
        answer:
          'Với đoàn, Minh Việt lập danh mục giấy tờ chung cho cả đoàn và danh mục riêng cho từng người, phối hợp với bộ phận nhân sự để chuẩn bị xác nhận công việc, quyết định cử đi công tác, và sắp xếp lịch nộp phù hợp. Visa có thể kết hợp cùng vé máy bay, khách sạn, chương trình MICE.',
      },
      {
        id: 'visa-thu-moi',
        question: 'Visa công tác có cần thư mời không?',
        answer:
          'Thường cần thư mời từ đối tác ở nước đến, nêu rõ mục đích, thời gian và bên chịu chi phí. Mẫu và yêu cầu cụ thể tùy từng nước. Chuyên viên sẽ hướng dẫn nội dung thư mời để đối tác của bạn chuẩn bị.',
      },
    ],
  },
]

export const allVisaFaqs = visaFaqGroups.flatMap((group) => group.items)
