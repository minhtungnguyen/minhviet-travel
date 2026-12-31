import { z } from 'zod'
import { CONTACT_TEXT, PICKUP_KIND_LABELS } from '@/lib/group-tour-pickups/schema'

/**
 * Text and images around the tour ghép data, edited in Admin → Nội dung
 * trang (pages `tour-ghep-quoc-te` and `tour-ghep-trong-nuoc`). The tours
 * and their dates live in /admin/tour-ghep; this is only the page around
 * them: SEO, hero photos, homepage section headings, benefits, Q&A and the
 * quote box copy.
 */

const image = z.object({ src: z.string().min(1), alt: z.string().min(1) })
const pickupKinds = z.object({
  AIRPORT: z.string().min(1),
  HOTEL: z.string().min(1),
  STATION: z.string().min(1),
  BORDER: z.string().min(1),
  FIXED: z.string().min(1),
  ROUTE: z.string().min(1),
  CUSTOM: z.string().min(1),
})
const textItem = z.object({ title: z.string().min(1), text: z.string().min(1) })

export const groupTourPageSchema = z.object({
  seo: z.object({ title: z.string().min(1), description: z.string().min(1), ogImage: z.string().min(1) }),
  hero: z.object({
    eyebrow: z.string().min(1),
    title: z.string().min(1),
    accent: z.string().min(1),
    description: z.string().min(1),
    images: z.array(image).min(1).max(4),
    searchPlaceholder: z.string().min(1),
  }),
  homeSection: z.object({
    eyebrow: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    ctaLabel: z.string().min(1),
    emptyTitle: z.string().min(1),
    emptyText: z.string().min(1),
    image: image,
  }),
  listing: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    emptyTitle: z.string().min(1),
    emptyText: z.string().min(1),
  }),
  /** Ô "So sánh" trên thẻ tour và thanh so sánh cuối màn hình (owner 22/12/2026). Tối đa 4 tour: COMPARE_MAX. */
  compare: z.object({
    label: z.string().min(1),
    checkedLabel: z.string().min(1),
    fullLabel: z.string().min(1),
    tooltip: z.string().min(1),
    listHint: z.string().min(1),
    pickMore: z.string().min(1),
    canAddMore: z.string().min(1),
  }),
  benefits: z.array(textItem).max(6),
  quote: z.object({
    title: z.string().min(1),
    dateButton: z.string().min(1),
    dateHint: z.string().min(1),
    text: z.string().min(1),
    note: z.string().min(1),
    /**
     * Tour (hoặc ngày) đã có giá: khách gửi yêu cầu giữ chỗ, Minh Việt kiểm tra
     * chỗ rồi mới xác nhận (owner 22/12/2026). Chữ phải nói rõ là chưa giữ chỗ ngay.
     */
    booking: z.object({
      title: z.string().min(1),
      dateButton: z.string().min(1),
      dateHint: z.string().min(1),
      buttonNote: z.string().min(1),
      eyebrow: z.string().min(1),
      formNote: z.string().min(1),
      submitLabel: z.string().min(1),
      successMessage: z.string().min(1),
    }),
    /** Nhà cung cấp không cho xem số chỗ: mời khách hỏi, Minh Việt hỏi lại họ (owner 31/12/2026). */
    ask: z.object({
      label: z.string().min(1),
      dateButton: z.string().min(1),
      zaloButton: z.string().min(1),
      dateHint: z.string().min(1),
      buttonNote: z.string().min(1),
      title: z.string().min(1),
      eyebrow: z.string().min(1),
      formNote: z.string().min(1),
      submitLabel: z.string().min(1),
      successMessage: z.string().min(1),
    }),
  }),
  faq: z.array(z.object({ question: z.string().min(1), answer: z.string().min(1) })).max(12),
  /** Chữ quanh "Quà tặng đặc biệt" và "bữa chính" (owner 14/12/2026). Quà của từng tour sửa trong Admin → Tour ghép. */
  gifts: z.object({
    title: z.string().min(1),
    note: z.string().min(1),
    badge: z.string().min(1),
    dayBadge: z.string().min(1),
    mealsLabel: z.string().min(1),
    kinds: z.object({ MEAL: z.string().min(1), SHOW: z.string().min(1), EXPERIENCE: z.string().min(1), OTHER: z.string().min(1) }),
  }),
  /**
   * Điểm đón: khối trên trang tour, dòng "Đón tại" trên thẻ, bộ lọc, form giữ
   * chỗ và file PDF (owner 27/12/2026). Chỗ, giờ và giá của từng tour nhập ở
   * Admin → Tour ghép; đây chỉ là chữ. {area}, {date}, {count} tự thay.
   */
  pickup: z.object({
    title: z.string().min(1),
    hint: z.string().min(1),
    hintSingle: z.string().min(1),
    hintArrive: z.string().min(1),
    contact: z.string().min(1),
    contactNote: z.string().min(1),
    callLabel: z.string().min(1),
    zaloLabel: z.string().min(1),
    mapLabel: z.string().min(1),
    ticketNote: z.string().min(1),
    placeLabel: z.string().min(1),
    placeRoute: z.string().min(1),
    placeHotel: z.string().min(1),
    placeCustom: z.string().min(1),
    dropoffLabel: z.string().min(1),
    timeLabel: z.string().min(1),
    timeApprox: z.string().min(1),
    nightBefore: z.string().min(1),
    timeFlight: z.string().min(1),
    timeStation: z.string().min(1),
    timeTicket: z.string().min(1),
    priceLabel: z.string().min(1),
    standardPrice: z.string().min(1),
    includedPrice: z.string().min(1),
    surcharge: z.string().min(1),
    discount: z.string().min(1),
    perGuest: z.string().min(1),
    perGroup: z.string().min(1),
    summary: z.string().min(1),
    summaryNext: z.string().min(1),
    summaryNoDate: z.string().min(1),
    adultLabel: z.string().min(1),
    childLabel: z.string().min(1),
    infantLabel: z.string().min(1),
    unchanged: z.string().min(1),
    priceUnclear: z.string().min(1),
    priceByOption: z.string().min(1),
    priceNoDate: z.string().min(1),
    button: z.string().min(1),
    formLabel: z.string().min(1),
    formEmpty: z.string().min(1),
    formOther: z.string().min(1),
    cardLabel: z.string().min(1),
    cardUnclear: z.string().min(1),
    cardFilterNote: z.string().min(1),
    stripTitle: z.string().min(1),
    stripChip: z.string().min(1),
    kindTitle: z.string().min(1),
    moreTours: z.string().min(1),
    kinds: pickupKinds,
    kindFilters: pickupKinds,
  }),
  /** File "Chương trình tour chi tiết" (PDF theo mẫu Minh Việt) và mục tải về trên trang chi tiết. */
  program: z.object({
    sectionTitle: z.string().min(1),
    sectionText: z.string().min(1),
    downloadLabel: z.string().min(1),
    coverEyebrow: z.string().min(1),
    marketLabel: z.string().min(1),
    docsTitle: z.string().min(1),
    docsNote: z.string().min(1),
    closingEyebrow: z.string().min(1),
    closingTitle: z.string().min(1),
    zaloCaption: z.string().min(1),
    tourQrCaption: z.string().min(1),
    servicesTitle: z.string().min(1),
    services: z.array(z.string().min(1)).length(7),
    disclaimer: z.string().min(1),
  }),
})

export type GroupTourPageContent = z.infer<typeof groupTourPageSchema>

const sharedBenefits = [
  { title: 'Lịch khởi hành rõ ràng', text: 'Mỗi tour ghi từng ngày đi, ngày về và giá theo ngày. Ngày đã qua tự ẩn.' },
  { title: 'Giá đã gồm những gì', text: 'Bảng bao gồm và không bao gồm đặt ngay dưới lịch trình để so sánh nhanh.' },
  { title: 'Giữ chỗ qua tư vấn viên', text: 'Chọn ngày, để lại số điện thoại, tư vấn viên gọi lại xác nhận chỗ trống.' },
  { title: 'Hỗ trợ suốt chuyến đi', text: 'Có hướng dẫn viên theo đoàn và đường dây Điều hành 24/7 khi cần.' },
]

/** Seed for the `gifts` section; also the fallback when a card is built without CMS content. */
export const GROUP_TOUR_GIFT_LABELS: GroupTourPageContent['gifts'] = {
  title: 'Quà tặng đặc biệt',
  note: 'Đã gồm trong giá tour, dành riêng cho đoàn',
  badge: 'Quà tặng',
  dayBadge: 'Có quà tặng',
  mealsLabel: 'bữa chính',
  kinds: { MEAL: 'Bữa ăn', SHOW: 'Tiết mục nghệ thuật', EXPERIENCE: 'Trải nghiệm', OTHER: 'Quà tặng' },
}

/** Seed for the `pickup` section; also the fallback when a card is built without CMS content. */
export const GROUP_TOUR_PICKUP_LABELS: GroupTourPageContent['pickup'] = {
  title: 'Điểm đón và giờ đón',
  hint: 'Chọn nơi thuận tiện nhất. Giá bên dưới tự đổi theo điểm đón.',
  hintSingle: 'Nơi và giờ xe đón quý khách.',
  hintArrive: 'Quý khách tự đến {area}, xe của chương trình đón tại nơi quý khách chọn.',
  contact: CONTACT_TEXT,
  contactNote: 'Chỗ ghi "Liên hệ Minh Việt Travel": tư vấn viên báo chỗ đón, giờ đón và giá tại điểm đó trước khi giữ chỗ.',
  callLabel: 'Gọi',
  zaloLabel: 'Nhắn Zalo',
  mapLabel: 'Xem bản đồ',
  ticketNote:
    'Quý khách gửi số hiệu chuyến bay, chuyến tàu khi giữ chỗ để xe đón đúng giờ. Cần đón ở nơi khác, vui lòng ghi trong yêu cầu, tư vấn viên xác nhận trước khi giữ chỗ.',
  placeLabel: 'Chỗ đón',
  placeRoute: 'Xe đi qua, tư vấn viên báo chỗ đón',
  placeHotel: 'Tại khách sạn của quý khách',
  placeCustom: 'Tại địa chỉ quý khách yêu cầu',
  dropoffLabel: 'Trả khách',
  timeLabel: 'Giờ đón',
  timeApprox: 'Dự kiến',
  nightBefore: 'đêm trước',
  timeFlight: 'Theo giờ bay',
  timeStation: 'Theo giờ tàu, xe',
  timeTicket: 'Theo giờ bay, giờ tàu',
  priceLabel: 'Giá tại điểm đón',
  standardPrice: 'Giá chuẩn',
  includedPrice: 'Đã gồm trong giá',
  surcharge: 'Phụ thu',
  discount: 'Giảm',
  perGuest: 'khách',
  perGroup: 'nhóm',
  summary: 'Khởi hành {date}, đón tại {area}',
  summaryNext: 'Ngày gần nhất {date}, đón tại {area}',
  summaryNoDate: 'Đón tại {area}',
  adultLabel: 'Người lớn',
  childLabel: 'Trẻ em',
  infantLabel: 'Em bé',
  unchanged: 'Không đổi theo điểm đón',
  priceUnclear: 'Giá trên là giá chuẩn. Chênh lệch tại {area}: Liên hệ Minh Việt Travel.',
  priceByOption: 'Giá tính theo lựa chọn ở bảng giá phía trên.',
  priceNoDate: 'Giá ngày này: Liên hệ Minh Việt Travel.',
  button: 'Gửi yêu cầu, đón tại {area}',
  formLabel: 'Điểm đón',
  formEmpty: 'Chọn sau, tư vấn viên sẽ hỏi lại',
  formOther: 'Nơi khác (ghi trong nội dung yêu cầu)',
  cardLabel: 'Đón tại',
  cardUnclear: 'liên hệ giờ đón',
  cardFilterNote: 'Đón {area}: Liên hệ Minh Việt Travel để hẹn giờ và chỗ đón',
  stripTitle: 'Đón khách tại',
  stripChip: 'Đón {area}',
  kindTitle: 'Hình thức đón',
  moreTours: 'Xem thêm {count} tour',
  kinds: PICKUP_KIND_LABELS,
  kindFilters: {
    AIRPORT: 'Sân bay',
    HOTEL: 'Khách sạn',
    STATION: 'Bến xe, nhà ga, bến tàu',
    BORDER: 'Cửa khẩu',
    FIXED: 'Điểm đón cố định',
    ROUTE: 'Dọc tuyến',
    CUSTOM: 'Theo địa chỉ khách yêu cầu',
  },
}

const COMPARE_LABELS: GroupTourPageContent['compare'] = {
  label: 'So sánh với tour khác',
  checkedLabel: 'Đã chọn để so sánh',
  fullLabel: 'Đã đủ 4 tour. Bỏ bớt 1 tour để chọn tour này',
  tooltip: 'Tick 2 đến 4 tour để xem giá, khách sạn, bữa ăn cạnh nhau.',
  listHint: 'Phân vân giữa vài tour? Tick ô "So sánh với tour khác" ở 2 đến 4 tour để xem giá, khách sạn, bữa ăn cạnh nhau.',
  pickMore: 'Đã chọn 1 tour. Chọn thêm ít nhất 1 tour rồi bấm So sánh.',
  canAddMore: 'Bấm So sánh để xem, hoặc chọn thêm (tối đa 4 tour).',
}

/** Chữ dùng chung cho hai trang; `{date}` được thay bằng ngày khách chọn. */
export const GROUP_TOUR_ASK_LABELS: GroupTourPageContent['quote']['ask'] = {
  label: 'Liên hệ để biết chỗ',
  dateButton: 'Hỏi chỗ ngày {date}',
  zaloButton: 'Nhắn Zalo hỏi chỗ',
  dateHint: 'Chọn ngày để hỏi chỗ.',
  buttonNote: 'Tư vấn viên kiểm tra chỗ rồi báo lại anh/chị. Chưa cần đặt cọc ở bước này.',
  title: 'Hỏi chỗ tour này',
  eyebrow: 'Hỏi chỗ',
  formNote: 'Chỗ của tour thay đổi mỗi ngày. Tư vấn viên kiểm tra rồi báo lại anh/chị.',
  submitLabel: 'Gửi câu hỏi về chỗ',
  successMessage: 'Đã nhận câu hỏi. Tư vấn viên kiểm tra chỗ rồi liên hệ báo lại anh/chị.',
}

const QUOTE_LABELS = {
  dateButton: 'Nhận báo giá ngày {date}',
  dateHint: 'Chọn ngày để nhận báo giá.',
  booking: {
    title: 'Gửi yêu cầu giữ chỗ',
    dateButton: 'Gửi yêu cầu giữ chỗ ngày {date}',
    dateHint: 'Chọn ngày để gửi yêu cầu giữ chỗ.',
    buttonNote: 'Chưa cần thanh toán. Minh Việt kiểm tra chỗ rồi gọi lại xác nhận.',
    eyebrow: 'Yêu cầu giữ chỗ',
    formNote: 'Chỗ chỉ được giữ sau khi Minh Việt xác nhận với bạn.',
    submitLabel: 'Gửi yêu cầu giữ chỗ',
    successMessage: 'Đã nhận yêu cầu. Đây chưa phải là xác nhận giữ chỗ, tư vấn viên sẽ liên hệ báo còn chỗ hay không.',
  },
  ask: GROUP_TOUR_ASK_LABELS,
} satisfies Partial<GroupTourPageContent['quote']>

const programText = (marketLabel: string): GroupTourPageContent['program'] => ({
  sectionTitle: 'Chương trình tour chi tiết và giấy tờ cần chuẩn bị',
  sectionText: 'Tải bản chương trình đầy đủ theo mẫu Minh Việt Travel: lịch trình từng ngày, bữa ăn, quà tặng, giá bao gồm và danh sách giấy tờ cần chuẩn bị. File luôn cập nhật theo lịch và giá mới nhất.',
  downloadLabel: 'Tải chương trình tour (PDF)',
  coverEyebrow: 'CHƯƠNG TRÌNH TOUR CHI TIẾT',
  marketLabel,
  docsTitle: 'Giấy tờ cần chuẩn bị',
  docsNote: 'Đánh dấu từng mục khi đã chuẩn bị xong. Tờ khai (nếu có) tải tại trang tour trên website.',
  closingEyebrow: 'ĐẶT CHỖ VÀ TƯ VẤN',
  closingTitle: 'Giữ chỗ sớm để có giá tốt',
  zaloCaption: 'Quét mã để chat Zalo với tư vấn viên',
  tourQrCaption: 'Xem tour online',
  servicesTitle: 'Minh Việt Travel còn phục vụ bạn',
  services: ['Tour ghép trong nước & quốc tế', 'Vé máy bay nội địa & quốc tế', 'Khách sạn · Resort', 'Tour đoàn · MICE', 'Vé khu vui chơi', 'Visa · Giấy tờ', 'Thuê xe du lịch'],
  disclaimer: 'Thứ tự tham quan có thể thay đổi theo thực tế nhưng vẫn đủ các điểm trong chương trình. Giá và chỗ trống cập nhật tại website.',
})

const sharedFaq = [
  {
    question: 'Tour ghép là gì?',
    answer:
      'Là tour đi theo đoàn chung đã có ngày khởi hành cố định. Khách lẻ, cặp đôi hay gia đình đăng ký theo ngày rồi ghép cùng đoàn, nên giá mềm hơn tour riêng.',
  },
  {
    question: 'Giá hiển thị đã là giá cuối chưa?',
    answer:
      'Đó là giá từ cho người lớn theo ngày khởi hành. Phụ thu phòng đơn, giá trẻ em và các khoản không bao gồm ghi rõ trong từng tour. Tư vấn viên báo lại tổng tiền trước khi giữ chỗ.',
  },
  {
    question: 'Ngày tôi muốn không có trong lịch thì sao?',
    answer: 'Bấm "Nhận báo giá" và ghi ngày mong muốn. Nếu có đoàn mới hoặc đi theo đoàn riêng được, tư vấn viên sẽ báo lại.',
  },
]

export const groupTourPageSeeds: Record<'tour-ghep-quoc-te' | 'tour-ghep-trong-nuoc', GroupTourPageContent> = {
  'tour-ghep-quoc-te': {
    seo: {
      title: 'Tour ghép quốc tế khởi hành từ Hà Nội | Minh Việt Travel',
      description:
        'Tour ghép Nhật Bản, Hàn Quốc, Đài Loan, Trung Quốc, Sri Lanka, Mỹ: lịch khởi hành theo ngày, giá từng ngày, lịch trình chi tiết và nhận báo giá nhanh.',
      ogImage: '/images/tour-ghep/nhat-ban-hoa-anh-dao/01.webp',
    },
    hero: {
      eyebrow: 'Tour ghép quốc tế',
      title: 'Chọn ngày, xách vali,',
      accent: 'đi cùng đoàn',
      description:
        'Lịch khởi hành cập nhật theo từng ngày, giá rõ theo ngày đi. Lọc theo điểm đến, mùa, ngân sách, hãng bay và hạng khách sạn.',
      images: [
        { src: '/images/tour-ghep/nhat-ban-hoa-anh-dao/01.webp', alt: 'Hoa anh đào bên lâu đài Nhật Bản' },
        { src: '/images/tour-ghep/han-quoc-truot-tuyet/01.webp', alt: 'Khu trượt tuyết Hàn Quốc' },
        { src: '/images/tour-ghep/dai-loan/05.webp', alt: 'Cổng Đài tưởng niệm Trung Chính, Đài Bắc' },
        { src: '/images/tour-ghep/sri-lanka/01.webp', alt: 'Sri Lanka' },
      ],
      searchPlaceholder: 'Tìm điểm đến, tên tour: Nhật Bản, Seoul, Hồng Kông...',
    },
    homeSection: {
      eyebrow: 'Tour ghép quốc tế',
      title: 'Tour ghép quốc tế: lịch khởi hành sắp tới',
      description: 'Đoàn ghép đi Nhật Bản, Hàn Quốc, Đài Loan, Trung Quốc và xa hơn. Giá theo từng ngày khởi hành.',
      ctaLabel: 'Xem tất cả tour quốc tế',
      emptyTitle: 'Lịch mới đang được cập nhật',
      emptyText: 'Để lại số điện thoại, tư vấn viên gửi lịch khởi hành gần nhất cho bạn.',
      image: { src: '/images/tour-ghep/nhat-ban-hoa-anh-dao/02.webp', alt: 'Nhật Bản mùa hoa anh đào' },
    },
    listing: {
      title: 'Tất cả tour ghép quốc tế',
      description: 'Ngày khởi hành đã qua tự ẩn. Giá là giá từ cho người lớn.',
      emptyTitle: 'Chưa có tour khớp bộ lọc',
      emptyText: 'Thử bỏ bớt bộ lọc, hoặc gửi yêu cầu để tư vấn viên tìm đoàn phù hợp.',
    },
    compare: COMPARE_LABELS,
    benefits: sharedBenefits,
    quote: {
      ...QUOTE_LABELS,
      title: 'Nhận báo giá tour này',
      text: 'Chọn ngày khởi hành, để lại số điện thoại. Tư vấn viên gọi lại báo chỗ trống và tổng chi phí.',
      note: 'Giá có thể thay đổi theo tỷ giá, giá vé máy bay và phụ thu lễ Tết tại thời điểm giữ chỗ.',
    },
    gifts: GROUP_TOUR_GIFT_LABELS,
    pickup: GROUP_TOUR_PICKUP_LABELS,
    program: programText('TOUR GHÉP QUỐC TẾ'),
    faq: [
      ...sharedFaq,
      {
        question: 'Visa có được hỗ trợ không?',
        answer: 'Có. Tour có visa sẽ ghi trong mục bao gồm. Nếu tour chưa gồm visa, tư vấn viên hướng dẫn hồ sơ và làm visa cùng lúc.',
      },
    ],
  },
  'tour-ghep-trong-nuoc': {
    seo: {
      title: 'Tour ghép trong nước theo lịch khởi hành | Minh Việt Travel',
      description:
        'Tour ghép trong nước: Hạ Long, Sa Pa, Ninh Bình, Đà Nẵng, Phú Quốc và nhiều điểm đến khác, lịch khởi hành theo ngày và nhận báo giá nhanh.',
      ogImage: '/images/hero/ha-long-bay.jpg',
    },
    hero: {
      eyebrow: 'Tour ghép trong nước',
      title: 'Đi chơi cuối tuần,',
      accent: 'không cần lo tổ chức',
      description: 'Đoàn ghép đi các điểm đến trong nước, lịch theo ngày và giá rõ ràng. Lọc theo vùng, mùa, ngân sách và phương tiện.',
      images: [
        { src: '/images/hero/ha-long-bay.jpg', alt: 'Vịnh Hạ Long' },
        { src: '/images/hero/sapa-terraces.jpg', alt: 'Ruộng bậc thang Sa Pa' },
        { src: '/images/hero/ninh-binh.jpg', alt: 'Ninh Bình' },
        { src: '/images/combo/phu-quoc-sunset.jpg', alt: 'Hoàng hôn Phú Quốc' },
      ],
      searchPlaceholder: 'Tìm điểm đến, tên tour: Hạ Long, Sa Pa, Phú Quốc...',
    },
    homeSection: {
      eyebrow: 'Tour ghép trong nước',
      title: 'Tour ghép trong nước khởi hành hằng tuần',
      description: 'Lịch khởi hành theo ngày tới các điểm đến trong nước, giá rõ ràng cho từng đợt.',
      ctaLabel: 'Xem tour trong nước',
      emptyTitle: 'Lịch tour trong nước sắp lên',
      emptyText: 'Minh Việt đang cập nhật lịch khởi hành. Để lại số điện thoại để nhận lịch sớm nhất.',
      image: { src: '/images/hero/ha-long-bay.jpg', alt: 'Vịnh Hạ Long' },
    },
    listing: {
      title: 'Tất cả tour ghép trong nước',
      description: 'Ngày khởi hành đã qua tự ẩn. Giá là giá từ cho người lớn.',
      emptyTitle: 'Lịch tour trong nước đang được cập nhật',
      emptyText: 'Gửi yêu cầu điểm đến và ngày mong muốn, tư vấn viên sẽ báo đoàn phù hợp.',
    },
    compare: COMPARE_LABELS,
    benefits: sharedBenefits,
    quote: {
      ...QUOTE_LABELS,
      title: 'Nhận báo giá tour này',
      text: 'Chọn ngày khởi hành, để lại số điện thoại. Tư vấn viên gọi lại báo chỗ trống và tổng chi phí.',
      note: 'Giá có thể thay đổi vào dịp lễ Tết và cuối tuần cao điểm.',
    },
    gifts: GROUP_TOUR_GIFT_LABELS,
    pickup: GROUP_TOUR_PICKUP_LABELS,
    program: programText('TOUR GHÉP TRONG NƯỚC'),
    faq: sharedFaq,
  },
}

const sectionLabels = {
  seo: 'SEO (tiêu đề, mô tả khi chia sẻ)',
  hero: 'Ảnh bìa và tiêu đề đầu trang',
  homeSection: 'Khối Tour ghép trên trang chủ (dòng nhỏ phía trên = tên nút chọn, tiêu đề, nút, khi chưa có tour)',
  listing: 'Tiêu đề danh sách tour',
  benefits: 'Vì sao đặt qua Minh Việt',
  compare: 'So sánh tour (ô trên thẻ tour, câu hướng dẫn, thanh cuối màn hình)',
  quote: 'Nút và form trang chi tiết (các ô đầu: tour chưa có giá; khung dưới: tour đã có giá; khung "ask": nhà cung cấp phải hỏi mới biết còn chỗ)',
  faq: 'Hỏi đáp',
  gifts: 'Quà tặng đặc biệt và số bữa chính (chữ trên thẻ tour, trang chi tiết)',
  pickup: 'Điểm đón (trang tour, thẻ tour, bộ lọc, form giữ chỗ, PDF). Giữ nguyên {area}, {date}, {count}: web tự thay',
  program: 'File chương trình tour (PDF) và mục tải về',
}

/** Spread into `CMS_PAGES` in lib/cms/page-registry.ts. */
export const GROUP_TOUR_CMS_PAGES = {
  'tour-ghep-quoc-te': {
    key: 'tour-ghep-quoc-te',
    label: 'Tour ghép quốc tế',
    path: '/tour-ghep-quoc-te',
    pageType: 'SERVICE_HUB' as const,
    schema: groupTourPageSchema,
    seed: groupTourPageSeeds['tour-ghep-quoc-te'],
    sectionLabels,
  },
  'tour-ghep-trong-nuoc': {
    key: 'tour-ghep-trong-nuoc',
    label: 'Tour ghép trong nước',
    path: '/tour-ghep-trong-nuoc',
    pageType: 'SERVICE_HUB' as const,
    schema: groupTourPageSchema,
    seed: groupTourPageSeeds['tour-ghep-trong-nuoc'],
    sectionLabels,
  },
}
