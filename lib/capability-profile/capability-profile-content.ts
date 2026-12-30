import { z } from 'zod'

/**
 * Everything written on /ho-so-nang-luc (Hồ sơ năng lực), as one validated
 * document edited in Admin → Nội dung trang → Hồ sơ năng lực (cms_pages
 * slug `ho-so-nang-luc`). Each top-level key is one section; an invalid
 * published section falls back to this seed.
 *
 * Source: the printed company profile (HSNL_MINHVIETTRAVEL.pdf, 15 pages).
 * Left out on purpose and never to be added here: the business and
 * tour-operator licence scans (ID number, date of birth, home address,
 * seals, serials), personal mobile numbers, the QR code, bank details,
 * revenue, internal or contract prices. The downloadable PDF keeps every
 * page as printed (Minh Việt's decision); only the HTML page leaves them out.
 *
 * Kept out of here too: the company facts (legal name, founding date,
 * brand year, profile PDF link, hotline, address, email). They come from
 * Admin → Cài đặt → Công ty so every page says the same thing.
 *
 * Copy rules (brief item 02): no "N năm" count for the brand, no figure
 * that is not in the printed profile or confirmed by Minh Việt.
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const image = z.object({ src: text(500), alt: text(200) })
const link = z.object({ label: text(60), href: text(300) })
const heading = { eyebrow: text(60), title: text(160) }

export const capabilityProfileContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300) }),
  /** The "Xem Hồ Sơ Năng Lực" buttons on the homepage and /about. */
  entryButton: z.object({ label: text(60) }),
  hero: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(400),
    image,
    primaryCta: link,
    secondaryCta: link,
  }),
  /** Optional PDF download. The file link and button text live in Admin → Cài đặt → Công ty. */
  download: z.object({ show: z.boolean(), note: text(200) }),
  facts: z.object({
    foundedLabel: text(80),
    brandLabel: text(80),
    /** Extra figures shown next to the two dates. Only confirmed figures. */
    items: z.array(z.object({ value: text(20), label: text(80) })).max(4),
  }),
  letter: z.object({ ...heading, paragraphs: z.array(text(800)).min(1).max(6), signature: text(160), image }),
  vision: z.object({
    ...heading,
    visionTitle: text(60),
    visionText: text(600),
    missionTitle: text(60),
    missionItems: z.array(text(300)).min(1).max(5),
    valuesTitle: text(60),
    values: z.array(z.object({ title: text(60), desc: text(300) })).min(1).max(6),
    image,
  }),
  whyUs: z.object({ ...heading, description: text(800), points: z.array(text(200)).min(1).max(10), image, caption: text(200) }),
  services: z.object({
    ...heading,
    description: text(400),
    items: z
      .array(z.object({ title: text(80), desc: text(300), details: text(400), image, href: text(300) }))
      .min(1)
      .max(9),
  }),
  destinations: z.object({
    ...heading,
    groups: z.array(z.object({ title: text(80), regions: z.array(z.object({ name: text(40), places: text(300) })).min(1).max(6) })).min(1).max(3),
    specialTitle: text(80),
    specialText: text(400),
    images: z.array(image).max(4),
  }),
  enterprise: z.object({
    ...heading,
    description: text(400),
    items: z.array(z.object({ title: text(80), desc: text(300) })).min(1).max(8),
    images: z.array(image).max(4),
    quote: text(300),
  }),
  leisure: z.object({
    ...heading,
    groups: z.array(z.object({ title: text(80), lines: z.array(z.object({ label: text(60), text: text(300) })).min(1).max(5) })).min(1).max(4),
    images: z.array(image).max(3),
    quote: text(300),
  }),
  process: z.object({ ...heading, description: text(300), steps: z.array(z.object({ title: text(80), desc: text(300) })).min(1).max(8) }),
  strengths: z.object({
    ...heading,
    description: text(800),
    items: z.array(z.object({ title: text(80), desc: text(300) })).min(1).max(8),
    images: z.array(image).max(4),
  }),
  clients: z.object({
    ...heading,
    description: text(600),
    photos: z.array(image).max(8),
    /** Client logo board (Minh Việt OK'd showing it publicly on 30/11/2026). */
    showLogos: z.boolean(),
    logos: image,
  }),
  partners: z.object({ ...heading, description: text(600), photos: z.array(image).max(8) }),
  commitment: z.object({ ...heading, items: z.array(z.object({ title: text(80), desc: text(300) })).min(1).max(6), closing: text(400), images: z.array(image).max(2) }),
  closing: z.object({ ...heading, text: text(500), primaryCta: link, secondaryCta: link }),
})

export type CapabilityProfileContent = z.infer<typeof capabilityProfileContentSchema>

const IMG = '/images/ho-so-nang-luc'
const CONTACT_FORM = '/contact#form-tu-van'

export const capabilityProfileContentSeed: CapabilityProfileContent = {
  seo: {
    title: 'Hồ sơ năng lực | Minh Việt Travel',
    description:
      'Hồ sơ năng lực Minh Việt Travel: tour trong và ngoài nước, vé máy bay, khách sạn, du thuyền, combo, tour doanh nghiệp, MICE, team building. Tổ chức đoàn 20 – 300 khách.',
  },
  entryButton: { label: 'Xem Hồ Sơ Năng Lực' },
  hero: {
    eyebrow: 'Hồ sơ năng lực',
    title: 'Minh Việt Travel: dịch vụ đa dạng, trải nghiệm khác biệt',
    description:
      'Tổ chức tour, vé máy bay, khách sạn, du thuyền và combo nghỉ dưỡng cho cá nhân, gia đình và doanh nghiệp, từ văn phòng tại Hải Phòng.',
    image: { src: `${IMG}/hero.webp`, alt: 'Đoàn khách Minh Việt Travel chơi team building trên bãi biển' },
    primaryCta: { label: 'Liên hệ tư vấn', href: CONTACT_FORM },
    secondaryCta: { label: 'Xem dịch vụ', href: '#dich-vu' },
  },
  download: { show: true, note: 'Bản PDF để gửi kèm hồ sơ mời thầu, đề xuất hợp tác.' },
  facts: {
    foundedLabel: 'Năm thành lập công ty',
    brandLabel: 'Thương hiệu Minh Việt Travel',
    items: [
      { value: '50+', label: 'Khách hàng doanh nghiệp' },
      { value: '20 – 300', label: 'Khách mỗi đoàn chúng tôi tổ chức' },
      { value: '24/7', label: 'Điều hành hỗ trợ trong chuyến đi' },
    ],
  },
  letter: {
    eyebrow: 'Thư ngỏ',
    title: 'Kính gửi Quý khách hàng và Quý đối tác',
    paragraphs: [
      'Công ty Cổ phần Thương mại và Dịch vụ Du lịch Minh Việt thành lập năm 2013 với mong muốn làm người bạn đồng hành tin cậy trên mỗi chuyến đi. Chúng tôi không chỉ lo lịch trình, mà chăm chút để mỗi chuyến đi thành một kỷ niệm đáng nhớ.',
      'Minh Việt Travel thiết kế sản phẩm du lịch linh hoạt, theo đúng nhu cầu của từng đoàn: kết nối khách hàng với những điểm đến đẹp, và để khách yên tâm trong từng dịch vụ.',
      'Sự lựa chọn của Quý khách là động lực để Minh Việt Travel làm tốt hơn mỗi ngày.',
    ],
    signature: 'Trân trọng, Minh Việt Travel',
    image: { src: `${IMG}/thu-ngo.webp`, alt: 'Buổi làm việc tại văn phòng Minh Việt Travel' },
  },
  vision: {
    eyebrow: 'Định hướng',
    title: 'Tầm nhìn, sứ mệnh và giá trị cốt lõi',
    visionTitle: 'Tầm nhìn',
    visionText:
      'Trở thành thương hiệu du lịch uy tín, sáng tạo và khác biệt tại Hải Phòng, nơi mỗi hành trình là một trải nghiệm gắn kết con người và lan tỏa những giá trị tốt đẹp.',
    missionTitle: 'Sứ mệnh',
    missionItems: [
      'Mang đến sản phẩm và dịch vụ du lịch chất lượng, an toàn, tiện lợi và giàu cảm xúc.',
      'Đồng hành cùng khách hàng từ khâu tư vấn đến lúc kết thúc chuyến đi.',
      'Góp phần đưa du lịch Việt Nam phát triển bền vững, tạo giá trị cho cộng đồng.',
    ],
    valuesTitle: 'Giá trị cốt lõi',
    values: [
      { title: 'Uy tín', desc: 'Giữ chữ tín trong mọi giao dịch và cam kết.' },
      { title: 'Chất lượng', desc: 'Chọn lọc kỹ từng sản phẩm, dịch vụ trước khi đưa đến khách.' },
      { title: 'Sáng tạo', desc: 'Thiết kế hành trình mới, hợp xu hướng và hợp từng đoàn.' },
      { title: 'Đồng hành', desc: 'Coi khách hàng, đối tác là người cùng đi, cùng chia sẻ, cùng phát triển.' },
    ],
    image: { src: `${IMG}/tam-nhin.webp`, alt: 'Đội ngũ Minh Việt Travel tại văn phòng' },
  },
  whyUs: {
    eyebrow: 'Lý do chọn Minh Việt',
    title: 'Đối tác tin cậy cho các chuyến đi của doanh nghiệp',
    description:
      'Minh Việt Travel tổ chức du lịch và sự kiện cho khách doanh nghiệp trên cả nước. Với mỗi đoàn, chúng tôi lo trọn từ chương trình đến vận hành để doanh nghiệp đạt mục tiêu: kết nối đội ngũ, xây dựng văn hóa nội bộ, tri ân khách hàng.',
    points: [
      'Thiết kế chương trình riêng theo mục tiêu từng doanh nghiệp',
      'Chi phí tối ưu, báo giá minh bạch, không phát sinh',
      'Đội ngũ điều hành hỗ trợ 24/7',
      'Đối tác hàng không, khách sạn, resort trên toàn quốc',
      'Tổ chức đoàn từ 20 đến 300 khách',
      'Quy trình vận hành bài bản, kiểm soát rủi ro chặt chẽ',
    ],
    image: { src: `${IMG}/ly-do-chon.webp`, alt: 'Đoàn khách doanh nghiệp đông người tại ga cáp treo Cát Hải' },
    caption: 'Minh Việt Travel cam kết trải nghiệm khác biệt, an toàn và hiệu quả.',
  },
  services: {
    eyebrow: 'Dịch vụ cung cấp',
    title: 'Một đầu mối cho cả chuyến đi',
    description: 'Từ vé máy bay, phòng nghỉ đến tour trọn gói: khách chỉ cần làm việc với một người tư vấn.',
    items: [
      {
        title: 'Tour trong và ngoài nước',
        desc: 'Tour ghép khách quốc tế, tour đoàn riêng, tour thiết kế theo yêu cầu.',
        details: 'Hành trình mới lạ, trải nghiệm bản địa, dịch vụ chuẩn chỉ.',
        image: { src: `${IMG}/dv-tour.webp`, alt: 'Đoàn khách tham quan tháp Bà Ponagar, Nha Trang' },
        href: '/tours',
      },
      {
        title: 'Vé máy bay',
        desc: 'Nội địa và quốc tế, hỗ trợ giữ chỗ, săn giá tốt.',
        details: 'Tư vấn chặng bay hợp lý, xử lý đổi, hủy linh hoạt.',
        image: { src: `${IMG}/dv-ve-may-bay.webp`, alt: 'Sự kiện khai trương đường bay cùng hãng hàng không' },
        href: '/ve-may-bay',
      },
      {
        title: 'Khách sạn, resort, villa',
        desc: 'Tư vấn chọn nơi ở theo ngân sách và mục tiêu chuyến đi.',
        details: 'Cam kết quỹ phòng dài hạn với khách sạn tại Cát Bà, Hạ Long, Đà Nẵng, Phú Quốc, Nha Trang, Sa Pa.',
        image: { src: `${IMG}/dv-khach-san.webp`, alt: 'Đoàn khách tại Hòn Tằm Resort' },
        href: '/hotels',
      },
      {
        title: 'Du thuyền cao cấp',
        desc: 'Hạ Long, Lan Hạ, vịnh Nha Trang. Nghỉ đêm hoặc đi trong ngày.',
        details: 'Cho nhóm riêng, doanh nghiệp, cặp đôi kỷ niệm.',
        image: { src: `${IMG}/dv-du-thuyen.webp`, alt: 'Đoàn khách mặc áo phao đi tàu trên vịnh' },
        href: '/cruises',
      },
      {
        title: 'Vé vui chơi, cáp treo, tham quan',
        desc: 'Sun World, VinWonders (Bà Nà Hills, Safari, Fansipan...).',
        details: 'Vé điện tử, vào cổng nhanh, ưu đãi cho đoàn đông.',
        image: { src: `${IMG}/dv-vui-choi.webp`, alt: 'Đoàn học sinh tại khu vui chơi' },
        href: '/ve-vui-choi',
      },
      {
        title: 'Combo nghỉ dưỡng',
        desc: 'Bay, nghỉ, ăn, vui chơi trong một gói.',
        details: 'Combo gia đình, cặp đôi, khám phá. Khởi hành từ Hà Nội, Hải Phòng, TP.HCM.',
        image: { src: `${IMG}/dv-combo.webp`, alt: 'Đoàn khách chụp ảnh bên bờ biển Nha Trang' },
        href: '/combo',
      },
    ],
  },
  destinations: {
    eyebrow: 'Tuyến điểm nổi bật',
    title: 'Trong nước và quốc tế',
    groups: [
      {
        title: 'Tour nội địa tiêu biểu',
        regions: [
          { name: 'Miền Bắc', places: 'Hà Nội, Hạ Long, Sa Pa, Mộc Châu, Ninh Bình, Hà Giang' },
          { name: 'Miền Trung', places: 'Đà Nẵng, Hội An, Huế, Nha Trang, Phú Yên, Quy Nhơn' },
          { name: 'Miền Nam', places: 'TP.HCM, Cần Thơ, Côn Đảo, Phú Quốc, Vũng Tàu' },
          { name: 'Tây Nguyên', places: 'Buôn Ma Thuột, Pleiku, Đà Lạt' },
        ],
      },
      {
        title: 'Tour quốc tế nổi bật',
        regions: [
          { name: 'Châu Á', places: 'Thái Lan, Singapore, Malaysia, Hàn Quốc, Nhật Bản, Trung Quốc, Đài Loan' },
          { name: 'Châu Âu', places: 'Pháp, Ý, Đức, Thụy Sĩ, Anh, Áo, Séc' },
          { name: 'Châu Úc và châu Mỹ', places: 'Úc, New Zealand, Hoa Kỳ, Canada' },
        ],
      },
    ],
    specialTitle: 'Chương trình đặc biệt',
    specialText: 'Du lịch hành hương, du lịch khám phá, du lịch MICE (hội nghị, khen thưởng, tri ân).',
    images: [
      { src: `${IMG}/tuyen-diem-1.webp`, alt: 'Đoàn khách trước cổng chùa' },
      { src: `${IMG}/tuyen-diem-3.webp`, alt: 'Đoàn khách tại Tràng An, Ninh Bình' },
      { src: `${IMG}/tuyen-diem-4.webp`, alt: 'Show diễn văn hóa trong tour' },
      { src: `${IMG}/tuyen-diem-2.webp`, alt: 'Đoàn khách tại Lăng Chủ tịch Hồ Chí Minh' },
    ],
  },
  enterprise: {
    eyebrow: 'Dành cho doanh nghiệp',
    title: 'Giải pháp du lịch trọn gói cho doanh nghiệp',
    description: 'Mỗi chương trình gắn với một mục tiêu cụ thể của doanh nghiệp, không chỉ là một chuyến đi chơi.',
    items: [
      { title: 'Tour khen thưởng (Incentive)', desc: 'Tri ân, gắn kết đội ngũ, tiếp thêm động lực làm việc.' },
      { title: 'Tour hội nghị (MICE)', desc: 'Kết hợp du lịch và hội nghị, hỗ trợ tổ chức trọn gói.' },
      { title: 'Team building, Gala Dinner', desc: 'Xây dựng văn hóa doanh nghiệp, tăng kết nối nội bộ.' },
      { title: 'Learning Tour', desc: 'Kết hợp nghỉ dưỡng, huấn luyện kỹ năng và gắn kết nhóm.' },
      { title: 'Chương trình tri ân khách hàng', desc: 'Tour thiết kế riêng, nâng hình ảnh thương hiệu của doanh nghiệp.' },
    ],
    images: [
      { src: `${IMG}/doanh-nghiep-1.webp`, alt: 'Trò chơi team building trên bãi cỏ' },
      { src: `${IMG}/doanh-nghiep-2.webp`, alt: 'Hoạt động team building ngoài trời' },
      { src: `${IMG}/doanh-nghiep-3.webp`, alt: 'Đội chơi team building cổ vũ' },
      { src: '/images/su-kien/le-ky-niem-tren-du-thuyen-ha-long.webp', alt: 'Lễ kỷ niệm thành lập công ty trên du thuyền Hạ Long' },
    ],
    quote: 'Chúng tôi giúp doanh nghiệp không chỉ "đi chơi", mà "đi để cùng nhau phát triển".',
  },
  leisure: {
    eyebrow: 'Cá nhân, gia đình và nhóm nhỏ',
    title: 'Chuyến đi theo cách của từng gia đình',
    groups: [
      {
        title: 'Nghỉ dưỡng và khám phá',
        lines: [
          { label: 'Biển', text: 'Phú Quốc, Đà Nẵng, Nha Trang, Quy Nhơn' },
          { label: 'Miền núi', text: 'Hà Giang, Sa Pa, Đà Lạt' },
          { label: 'Di sản, văn hóa', text: 'Hội An, Huế, Ninh Bình' },
        ],
      },
      {
        title: 'Gia đình và nhóm bạn',
        lines: [
          { label: 'Lễ, Tết, hè', text: 'Tour 3N2Đ, 4N3Đ linh hoạt' },
          { label: 'Combo', text: 'Khách sạn và vé máy bay giá tốt' },
          { label: 'Tour riêng', text: 'Nhóm 4 – 15 người, thiết kế theo nhu cầu' },
        ],
      },
      {
        title: 'Cao cấp và trải nghiệm riêng',
        lines: [
          { label: 'Trải nghiệm', text: 'Ẩm thực, săn mây, chụp ảnh, wellness retreat' },
          { label: 'Private Luxury', text: 'Xe riêng, hướng dẫn viên riêng, dịch vụ cao cấp' },
        ],
      },
    ],
    images: [
      { src: `${IMG}/gia-dinh-1.webp`, alt: 'Gia đình tham quan tháp Chăm' },
      { src: `${IMG}/gia-dinh-2.webp`, alt: 'Du khách cho cừu ăn tại trang trại' },
      { src: `${IMG}/gia-dinh-3.webp`, alt: 'Gia đình có trẻ nhỏ trong chuyến đi' },
    ],
    quote: 'Minh Việt Travel mang đến những hành trình đáng nhớ cho từng gia đình Việt.',
  },
  process: {
    eyebrow: 'Quy trình',
    title: 'Quy trình tổ chức 6 bước',
    description: 'Cùng một cách làm cho mọi đoàn, để khách biết rõ việc gì diễn ra ở bước nào.',
    steps: [
      { title: 'Tiếp nhận nhu cầu', desc: 'Nghe mục tiêu chương trình, ngân sách, số khách, thời gian tổ chức.' },
      { title: 'Tư vấn, thiết kế chương trình', desc: 'Đề xuất concept phù hợp: nghỉ dưỡng, team building, hội nghị, tri ân khách hàng.' },
      { title: 'Báo giá, tối ưu chi phí', desc: 'Lập phương án ngân sách, minh bạch từng hạng mục.' },
      { title: 'Ký hợp đồng, chuẩn bị', desc: 'Đặt dịch vụ, viết kịch bản chi tiết, phân công nhân sự.' },
      { title: 'Vận hành thực tế', desc: 'Điều hành tại chỗ, kiểm soát chất lượng từng khâu.' },
      { title: 'Chăm sóc sau chương trình', desc: 'Khảo sát mức hài lòng, báo cáo tổng kết, giữ liên lạc lâu dài.' },
    ],
  },
  strengths: {
    eyebrow: 'Năng lực',
    title: 'Năng lực và lợi thế cạnh tranh',
    description:
      'Đội ngũ nhiều kinh nghiệm trong ngành giúp Minh Việt Travel vận hành linh hoạt và phản hồi nhanh khi khách cần. Khác biệt của chúng tôi nằm ở những điểm sau.',
    items: [
      { title: 'Đội ngũ tận tâm', desc: 'Hiểu thị trường, tư vấn giải pháp hợp với từng nhóm khách.' },
      { title: 'Sản phẩm đa dạng', desc: 'Vé máy bay, khách sạn, resort, du thuyền, vé vui chơi, tour trọn gói, combo nghỉ dưỡng.' },
      { title: 'Liên kết đối tác lớn', desc: 'Vietnam Airlines, Bamboo Airways, Vietjet, Sun Group, Vinpearl: dịch vụ chính hãng, giá cạnh tranh.' },
      { title: 'Vận hành linh hoạt', desc: 'Hỗ trợ nhanh, chính sách đổi, hoàn, hủy thuận tiện.' },
    ],
    images: [
      { src: `${IMG}/nang-luc-1.webp`, alt: 'Thành viên Minh Việt Travel trong một chuyến đi' },
      { src: `${IMG}/nang-luc-2.webp`, alt: 'Lễ khai trương đường bay cùng hãng hàng không' },
      { src: `${IMG}/nang-luc-3.webp`, alt: 'Nhân viên điều hành Minh Việt Travel' },
    ],
  },
  clients: {
    eyebrow: 'Khách hàng',
    title: 'Những đoàn khách đã đi cùng Minh Việt',
    description:
      'Minh Việt Travel phục vụ cá nhân, gia đình, doanh nghiệp, trường học và các tổ chức, với hơn 50 khách hàng doanh nghiệp đã tin tưởng đồng hành.',
    photos: [
      { src: `${IMG}/khach-hang-1.webp`, alt: 'Đoàn khách mặc áo phao trên tàu' },
      { src: `${IMG}/khach-hang-2.webp`, alt: 'Đoàn khách tại Mũi Né Xưa' },
      { src: `${IMG}/khach-hang-3.webp`, alt: 'Đoàn khách trước đền cổ' },
      { src: `${IMG}/khach-hang-4.webp`, alt: 'Đoàn khách tham quan tháp Chăm' },
    ],
    showLogos: true,
    logos: { src: `${IMG}/logo-khach-hang.webp`, alt: 'Logo một số khách hàng doanh nghiệp của Minh Việt Travel' },
  },
  partners: {
    eyebrow: 'Đối tác',
    title: 'Đối tác phân phối dịch vụ',
    description:
      'Minh Việt Travel là đối tác phân phối dịch vụ của Vietnam Airlines, Vietjet Air, Bamboo Airways, Vinpearl, Sun Group, Flamingo và nhiều thương hiệu khác, để khách nhận sản phẩm chính hãng.',
    photos: [
      { src: `${IMG}/doi-tac-1.webp`, alt: 'Hội nghị cùng đối tác' },
      { src: `${IMG}/doi-tac-2.webp`, alt: 'Ký kết hợp tác tại văn phòng Minh Việt Travel' },
      { src: `${IMG}/doi-tac-3.webp`, alt: 'Chương trình Famtrip cùng đối tác' },
      { src: `${IMG}/doi-tac-4.webp`, alt: 'Buổi làm việc với đối tác tại văn phòng' },
    ],
  },
  commitment: {
    eyebrow: 'Cam kết',
    title: 'Minh Việt Travel cam kết',
    items: [
      { title: 'Dịch vụ chuyên nghiệp', desc: 'Mỗi sản phẩm được xây dựng kỹ để khách hài lòng.' },
      { title: 'Giá trị tối ưu, chính sách linh hoạt', desc: 'Chi phí hợp lý, chính sách đổi, hoàn, hủy minh bạch.' },
      { title: 'Uy tín, đồng hành lâu dài', desc: 'Đặt lợi ích khách hàng lên trước, đi cùng khách từ tư vấn đến trải nghiệm thực tế.' },
      { title: 'Liên tục làm mới', desc: 'Cập nhật xu hướng, tạo sản phẩm hợp với nhu cầu đa dạng.' },
    ],
    closing: 'Tận tâm và chuyên nghiệp, Minh Việt Travel luôn đồng hành cùng khách hàng trên mọi hành trình.',
    images: [
      { src: `${IMG}/cam-ket-1.webp`, alt: 'Du khách vui vẻ trong không gian trang trí đèn lồng' },
      { src: `${IMG}/cam-ket-2.webp`, alt: 'Đoàn khách tung mũ ăn mừng trên bãi cỏ' },
    ],
  },
  closing: {
    eyebrow: 'Lời cảm ơn',
    title: 'Cảm ơn Quý công ty đã quan tâm đến Minh Việt Travel',
    text: 'Chúng tôi mong được hợp tác và đồng hành cùng Quý công ty trong những hành trình sắp tới. Để lại thông tin, chuyên viên Minh Việt sẽ liên hệ tư vấn.',
    primaryCta: { label: 'Liên hệ tư vấn', href: CONTACT_FORM },
    secondaryCta: { label: 'Giới thiệu Minh Việt', href: '/about' },
  },
}
