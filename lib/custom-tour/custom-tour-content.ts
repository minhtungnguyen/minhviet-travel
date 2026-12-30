import { z } from 'zod'

/**
 * Everything on /tour-thiet-ke (Tour thiết kế trọn gói), edited in Admin →
 * Nội dung trang → Tour thiết kế trọn gói (cms_pages slug `tour-thiet-ke`).
 * Brief mục 16 đợt 2: the seed is the page's text as it was hardcoded in
 * components/custom-tour/*, word for word, so nothing changes on screen
 * until someone publishes an edit.
 *
 * Icons are not editable: each card takes the icon of its position.
 * FAQ answers may contain links written as [chữ](/duong-dan).
 * Stat tiles in "Năng lực tổ chức" come from Trang chủ → trustStrip/hero.
 */
const text = (max = 400) => z.string().trim().min(1).max(max)
const optionalText = (max = 400) => z.string().trim().max(max)
const image = z.object({ src: text(500), alt: text(200) })
const link = z.object({ label: text(60), href: text(300) })
const heading = { eyebrow: text(60), title: text(160), description: optionalText(500) }
const slug = z.string().regex(/^[a-z0-9-]+$/, 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang')

export const customTourContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300), ogImage: text(500) }),
  hero: z.object({
    eyebrow: text(60),
    title: text(160),
    lead: text(400),
    body: optionalText(500),
    image,
    primaryCta: link,
    secondaryCta: link,
  }),
  audiences: z.object({
    ...heading,
    items: z.array(z.object({ title: text(60), description: text(300) })).min(1).max(8),
  }),
  programTypes: z.object({
    ...heading,
    /** Chữ "Phù hợp với:" trước đối tượng. */
    fitLabel: text(40),
    items: z
      .array(z.object({ title: text(80), description: text(300), fit: text(120), image, cta: link }))
      .min(1)
      .max(15),
  }),
  process: z.object({
    ...heading,
    steps: z.array(z.object({ title: text(80), description: text(300) })).min(1).max(6),
  }),
  customization: z.object({
    ...heading,
    groups: z.array(z.object({ label: text(60), items: z.array(text(40)).min(1).max(10) })).min(1).max(4),
  }),
  inspiration: z.object({
    ...heading,
    fitLabel: text(40),
    items: z
      .array(z.object({ title: text(100), duration: text(30), fit: text(120), highlight: text(300), image, cta: link }))
      .min(1)
      .max(9),
    note: optionalText(200),
  }),
  capability: z.object({
    eyebrow: text(60),
    title: text(160),
    points: z.array(z.object({ title: text(80), description: text(300) })).min(1).max(8),
  }),
  gallery: z.object({
    ...heading,
    /** The first photo is shown large on desktop. */
    items: z.array(z.object({ image, caption: text(120) })).max(8),
    cta: link,
  }),
  faq: z.object({
    eyebrow: text(60),
    title: text(160),
    items: z.array(z.object({ question: text(200), answer: text(1000) })).max(15),
  }),
  finalCta: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(400),
    image,
    primaryCta: link,
    /** The second button always calls the hotline from Cài đặt; only its label is edited here. */
    hotlineLabel: text(40),
  }),
  form: z.object({
    eyebrow: text(60),
    title: text(160),
    /** Preselected "Nhu cầu quan tâm" option, shown first in the list. */
    defaultOption: z.object({ value: slug, label: text(80) }),
  }),
})

export type CustomTourContent = z.infer<typeof customTourContentSchema>

const HS = '/images/ho-so-nang-luc'
const toForm = (label: string) => ({ label, href: '#custom-tour-form' })

export const customTourContentSeed: CustomTourContent = {
  seo: {
    title: 'Tour thiết kế trọn gói theo yêu cầu | Minh Việt Travel',
    description:
      'Minh Việt Travel thiết kế và tổ chức tour doanh nghiệp, MICE, team building, gala dinner, tour gia đình và đoàn riêng theo mục tiêu, ngân sách và yêu cầu thực tế.',
    ogImage: '/images/thuc-te/du-xuan-ket-noi-doanh-nghiep.webp',
  },
  hero: {
    eyebrow: 'Thiết kế hành trình riêng',
    title: 'Không có hai hành trình giống nhau.',
    lead: 'Minh Việt thiết kế chương trình riêng theo mục tiêu, ngân sách, quy mô và trải nghiệm mà bạn mong muốn.',
    body: 'Từ tour doanh nghiệp, MICE, team building, gala dinner đến hành trình gia đình và đoàn khách riêng — mọi chi tiết đều được thiết kế để phù hợp với chính bạn.',
    image: {
      src: '/images/thuc-te/du-xuan-ket-noi-doanh-nghiep.webp',
      alt: 'Chương trình Du xuân kết nối doanh nghiệp cùng HPA, VCCI và Team KCN',
    },
    primaryCta: toForm('Bắt đầu thiết kế hành trình'),
    secondaryCta: { label: 'Xem quy trình', href: '#quy-trinh' },
  },
  audiences: {
    eyebrow: 'Thiết kế cho ai',
    title: 'Mỗi đoàn khách một câu chuyện riêng',
    description:
      'Đoàn 20 hay 300 khách, chương trình đều được dựng theo đúng đối tượng của bạn, không dùng một khuôn mẫu chung.',
    items: [
      { title: 'Doanh nghiệp', description: 'Company trip, hội nghị và sự kiện gắn kết đội ngũ — đúng ngân sách, đúng mục tiêu kinh doanh.' },
      { title: 'Cơ quan / Tổ chức', description: 'Đoàn công tác, hội thảo và chương trình đối ngoại đạt chuẩn quy trình, hợp đồng và báo cáo.' },
      { title: 'Gia đình', description: 'Kỳ nghỉ nhiều thế hệ, nhịp độ và điểm đến được chọn riêng cho từng thành viên.' },
      { title: 'Nhóm bạn', description: 'Hành trình trải nghiệm, lịch trình linh hoạt, phù hợp ngân sách chung của nhóm.' },
      { title: 'Trường học', description: 'Tour học tập, ngoại khóa — đảm bảo an toàn và đúng mục tiêu giáo dục.' },
      { title: 'Hiệp hội', description: 'Đại hội thành viên, hoạt động kết nối cộng đồng ngành nghề.' },
      { title: 'Đoàn khách VIP', description: 'Hành trình riêng tư, dịch vụ cao cấp, điều phối tận nơi xuyên suốt chuyến đi.' },
    ],
  },
  programTypes: {
    eyebrow: 'Loại chương trình',
    title: 'Thiết kế cho mọi mục đích chuyến đi',
    description:
      'Mỗi loại hình dưới đây là điểm khởi đầu, không phải khuôn cố định — chương trình cuối cùng luôn được dựng riêng theo yêu cầu của bạn.',
    fitLabel: 'Phù hợp với:',
    items: [
      { title: 'Tour doanh nghiệp', description: 'Hành trình gắn kết nội bộ, kết hợp nghỉ dưỡng và hoạt động xây dựng văn hoá công ty.', fit: 'Ban lãnh đạo, phòng nhân sự', image: { src: `${HS}/ly-do-chon.webp`, alt: 'Tour doanh nghiệp' }, cta: toForm('Yêu cầu thiết kế') },
      { title: 'Company Trip', description: 'Chuyến đi thường niên cho toàn thể nhân viên, cân bằng giữa nghỉ ngơi và trải nghiệm.', fit: 'Doanh nghiệp mọi quy mô', image: { src: '/images/su-kien/doan-doanh-nghiep-bai-bien-ha-long.webp', alt: 'Đoàn doanh nghiệp chụp ảnh chung trên bãi biển Hạ Long' }, cta: toForm('Yêu cầu thiết kế') },
      { title: 'MICE', description: 'Hội nghị, hội thảo, triển lãm kết hợp du lịch — vận hành theo tiêu chuẩn tổ chức quốc tế.', fit: 'Tập đoàn, tổ chức quốc tế', image: { src: '/images/su-kien/tiec-tat-nien-toan-canh-hoi-truong.webp', alt: 'Toàn cảnh hội trường tiệc tất niên doanh nghiệp' }, cta: toForm('Yêu cầu thiết kế') },
      { title: 'Hội nghị / Hội thảo', description: 'Không gian, hậu cần và điều phối cho sự kiện chuyên môn quy mô vừa và lớn.', fit: 'Cơ quan, hiệp hội ngành', image: { src: '/images/thuc-te/du-xuan-ket-noi-doanh-nghiep.webp', alt: 'Hội nghị / Hội thảo' }, cta: toForm('Yêu cầu thiết kế') },
      { title: 'Team Building', description: 'Hoạt động thử thách và kết nối đội nhóm, thiết kế theo mục tiêu văn hoá doanh nghiệp.', fit: 'Phòng ban, dự án', image: { src: '/images/team-building/flycam-cong-cau-vong.webp', alt: 'Ảnh flycam ba đội xếp vòng tròn trước cổng hơi cầu vồng trên bãi cát' }, cta: toForm('Yêu cầu thiết kế') },
      { title: 'Gala Dinner', description: 'Đêm tiệc trang trọng — sân khấu, ẩm thực và chương trình nghệ thuật theo chủ đề riêng.', fit: 'Sự kiện tri ân, tổng kết năm', image: { src: '/images/su-kien/san-khau-man-led-tiec-tat-nien.webp', alt: 'Sân khấu hoa và màn LED tiệc tất niên doanh nghiệp' }, cta: toForm('Yêu cầu thiết kế') },
      { title: 'Tour khách hàng / đối tác', description: 'Hành trình tri ân và chăm sóc khách hàng, đối tác chiến lược quan trọng.', fit: 'Bộ phận kinh doanh, đối ngoại', image: { src: `${HS}/khach-hang-3.webp`, alt: 'Tour khách hàng / đối tác' }, cta: toForm('Yêu cầu thiết kế') },
      { title: 'Tour gia đình', description: 'Hành trình nghỉ dưỡng nhiều thế hệ, nhịp độ nhẹ nhàng, phù hợp trẻ nhỏ và người lớn tuổi.', fit: 'Gia đình, dòng họ', image: { src: '/dest-vietnam.webp', alt: 'Tour gia đình' }, cta: toForm('Yêu cầu thiết kế') },
      { title: 'Tour học sinh', description: 'Chương trình ngoại khoá, trải nghiệm học tập gắn với chủ đề giáo dục cụ thể.', fit: 'Trường học, trung tâm giáo dục', image: { src: '/dest-thailand.webp', alt: 'Tour học sinh' }, cta: toForm('Yêu cầu thiết kế') },
      { title: 'Tour đoàn riêng', description: 'Hành trình dành riêng cho một đoàn khách, không ghép chung với đoàn khác.', fit: 'Nhóm khách yêu cầu riêng tư', image: { src: '/images/hero/ninh-binh.jpg', alt: 'Tour đoàn riêng' }, cta: toForm('Yêu cầu thiết kế') },
      { title: 'Tour nghỉ dưỡng', description: 'Trải nghiệm resort cao cấp, ưu tiên chất lượng lưu trú và thời gian thư giãn.', fit: 'Khách VIP, cấp quản lý', image: { src: '/tour-bali.webp', alt: 'Tour nghỉ dưỡng' }, cta: toForm('Yêu cầu thiết kế') },
      { title: 'Tour trải nghiệm', description: 'Hành trình khám phá văn hoá, ẩm thực và điểm đến mới theo sở thích riêng của đoàn.', fit: 'Nhóm bạn, người yêu du lịch', image: { src: '/dest-japan.webp', alt: 'Tour trải nghiệm' }, cta: toForm('Yêu cầu thiết kế') },
    ],
  },
  process: {
    eyebrow: 'Quy trình',
    title: 'Sáu bước, một đầu mối đồng hành',
    description:
      'Không bàn giao giữa chừng — cùng một đội ngũ theo sát chương trình từ ý tưởng đầu tiên đến ngày nghiệm thu.',
    steps: [
      { title: 'Tiếp nhận nhu cầu', description: 'Lắng nghe mục tiêu, đối tượng, số lượng khách, ngân sách và thời gian dự kiến của bạn.' },
      { title: 'Phân tích mục tiêu', description: 'Xác định trọng tâm chuyến đi: gắn kết đội ngũ, đối ngoại, tri ân khách hàng hay nghỉ dưỡng gia đình.' },
      { title: 'Xây dựng concept', description: 'Phác thảo ý tưởng chủ đề, điểm đến và nhịp độ hành trình phù hợp với mục tiêu đã xác định.' },
      { title: 'Thiết kế chương trình', description: 'Hoàn thiện lịch trình chi tiết: di chuyển, lưu trú, hoạt động, ẩm thực và các dịch vụ đi kèm.' },
      { title: 'Báo giá và điều chỉnh', description: 'Gửi báo giá minh bạch theo từng hạng mục, điều chỉnh theo phản hồi cho đến khi bạn hài lòng.' },
      { title: 'Tổ chức và nghiệm thu', description: 'Vận hành trọn gói, điều phối tại chỗ xuyên suốt hành trình và nghiệm thu sau khi kết thúc.' },
    ],
  },
  customization: {
    eyebrow: 'Tùy chỉnh hành trình',
    title: 'Mọi chi tiết đều có thể điều chỉnh',
    description: 'Bạn quyết định trọng tâm, Minh Việt lo phần còn lại — không hạng mục nào là mặc định cố định.',
    groups: [
      { label: 'Hành trình & lưu trú', items: ['Điểm đến', 'Thời gian', 'Lịch trình', 'Khách sạn', 'Phương tiện'] },
      { label: 'Trải nghiệm & sự kiện', items: ['Nhà hàng', 'Hoạt động', 'Team Building', 'Gala Dinner', 'Vé tham quan', 'MC / nghệ sĩ', 'Media'] },
      { label: 'Dịch vụ đi kèm', items: ['Bảo hiểm', 'Quà tặng', 'Yêu cầu VIP', 'Ngôn ngữ', 'Điều phối tại chỗ'] },
    ],
  },
  inspiration: {
    eyebrow: 'Chương trình mẫu',
    title: 'Những hành trình Minh Việt đã tổ chức',
    description: 'Lịch trình thật đã chạy cho các đoàn. Chọn một mẫu làm điểm bắt đầu, mọi chi tiết đều điều chỉnh theo đoàn.',
    fitLabel: 'Phù hợp với:',
    items: [
      { title: 'Company Trip Hạ Long', duration: '3N2Đ', fit: 'Doanh nghiệp 50–200 người', highlight: 'Du thuyền vịnh Hạ Long, teambuilding trên biển, gala dinner ngoài trời.', image: { src: '/images/su-kien/doan-tren-boong-du-thuyen-ha-long.webp', alt: 'Đoàn doanh nghiệp vẫy tay trên boong du thuyền Hạ Long' }, cta: toForm('Xem ý tưởng chương trình') },
      { title: 'MICE Đà Nẵng', duration: '4N3Đ', fit: 'Hội nghị 100–500 người', highlight: 'Hội trường khách sạn, hoạt động ngoại khóa và gala tổng kết.', image: { src: `${HS}/doi-tac-1.webp`, alt: 'MICE Đà Nẵng' }, cta: toForm('Xem ý tưởng chương trình') },
      { title: 'Team Building Cát Bà', duration: '2N1Đ', fit: 'Phòng ban 30–80 người', highlight: 'Thử thách đồng đội trên đảo, BBQ bãi biển, không gian gắn kết tự nhiên.', image: { src: `${HS}/doanh-nghiep-3.webp`, alt: 'Team Building Cát Bà' }, cta: toForm('Xem ý tưởng chương trình') },
      { title: 'Gala Dinner Nha Trang', duration: '3N2Đ', fit: 'Sự kiện tri ân, tổng kết năm', highlight: 'Đêm tiệc chủ đề riêng, sân khấu và chương trình nghệ thuật theo yêu cầu.', image: { src: '/images/su-kien/nang-ly-tiec-cuoi-nam.webp', alt: 'Đồng nghiệp nâng ly bên bàn tiệc' }, cta: toForm('Xem ý tưởng chương trình') },
      { title: 'Hành trình Nhật Bản cho doanh nghiệp', duration: '5N4Đ', fit: 'Ban lãnh đạo, đối tác chiến lược', highlight: 'Kết hợp công tác và trải nghiệm văn hóa, dịch vụ cao cấp xuyên suốt.', image: { src: '/dest-japan.webp', alt: 'Hành trình Nhật Bản cho doanh nghiệp' }, cta: toForm('Xem ý tưởng chương trình') },
      { title: 'Tour gia đình nghỉ dưỡng', duration: '4N3Đ', fit: 'Gia đình nhiều thế hệ', highlight: 'Resort ven biển, nhịp độ nhẹ nhàng, hoạt động phù hợp mọi lứa tuổi.', image: { src: '/dest-vietnam.webp', alt: 'Tour gia đình nghỉ dưỡng' }, cta: toForm('Xem ý tưởng chương trình') },
    ],
    note: 'Chương trình mẫu có thể điều chỉnh theo nhu cầu thực tế.',
  },
  capability: {
    eyebrow: 'Năng lực tổ chức',
    title: 'Đủ kinh nghiệm để tổ chức, đủ tận tâm để lắng nghe',
    points: [
      { title: 'Một đầu mối điều phối', description: 'Một chuyên viên đồng hành xuyên suốt, không bàn giao giữa chừng.' },
      { title: 'Hệ thống nhà cung cấp', description: 'Mạng lưới khách sạn, vận chuyển, MC và đối tác sự kiện đã được thẩm định.' },
      { title: 'Hỗ trợ trước / trong / sau', description: 'Đồng hành từ lúc lên ý tưởng đến khi hành trình kết thúc.' },
      { title: 'Kiểm soát ngân sách', description: 'Báo giá minh bạch theo hạng mục, không phát sinh ẩn.' },
      { title: 'Điều phối đoàn', description: 'Đội ngũ tại chỗ theo sát lịch trình và số lượng khách thực tế.' },
      { title: 'Xử lý tình huống', description: 'Phương án dự phòng cho thay đổi thời tiết, lịch trình hoặc yêu cầu phát sinh.' },
      { title: 'Nghiệm thu', description: 'Đánh giá kết quả sau chương trình cùng đơn vị tổ chức.' },
    ],
  },
  gallery: {
    eyebrow: 'Hình ảnh thực tế',
    title: 'Những gì Minh Việt từng dựng lên',
    description: 'Một phần hình ảnh từ các chương trình doanh nghiệp và MICE đã triển khai.',
    items: [
      { image: { src: '/images/su-kien/phao-hoa-dem-tren-du-thuyen.webp', alt: 'Đoàn doanh nghiệp xem pháo hoa trên boong du thuyền' }, caption: 'Đêm pháo hoa trên du thuyền' },
      { image: { src: `${HS}/doanh-nghiep-1.webp`, alt: 'Team building ngoài trời' }, caption: 'Team building ngoài trời' },
      { image: { src: `${HS}/ly-do-chon.webp`, alt: 'Đoàn doanh nghiệp tại cáp treo Cát Hải' }, caption: 'Đoàn doanh nghiệp tại cáp treo Cát Hải' },
      { image: { src: `${HS}/dv-du-thuyen.webp`, alt: 'Đoàn khách đi tàu trên vịnh' }, caption: 'Đoàn khách đi tàu trên vịnh' },
      { image: { src: `${HS}/tuyen-diem-3.webp`, alt: 'Đoàn khách tại Tràng An, Ninh Bình' }, caption: 'Đoàn khách tại Tràng An, Ninh Bình' },
    ],
    cta: { label: 'Xem năng lực tổ chức', href: '/mice' },
  },
  faq: {
    eyebrow: 'Câu hỏi thường gặp',
    title: 'Những điều khách hàng hay hỏi',
    items: [
      { question: 'Tour thiết kế riêng có giá như thế nào?', answer: 'Không có bảng giá cố định — chi phí phụ thuộc điểm đến, thời gian, số lượng khách và các dịch vụ đi kèm. Sau khi tiếp nhận nhu cầu, Minh Việt gửi báo giá minh bạch theo từng hạng mục để bạn chủ động cân đối ngân sách.' },
      { question: 'Cần cung cấp những thông tin gì?', answer: 'Mục tiêu chuyến đi, số lượng khách dự kiến, thời gian, ngân sách tham khảo và những yêu cầu đặc biệt (nếu có). Càng nhiều thông tin, chương trình đề xuất đầu tiên càng sát với nhu cầu thực tế.' },
      { question: 'Minh Việt có hỗ trợ xây dựng ngân sách không?', answer: 'Có. Đội ngũ tư vấn sẽ đề xuất các phương án ở nhiều mức ngân sách khác nhau, giải thích rõ từng hạng mục để bạn dễ dàng trình duyệt nội bộ.' },
      { question: 'Có thể thay đổi lịch trình không?', answer: 'Có. Lịch trình được điều chỉnh trong suốt bước "Báo giá và điều chỉnh" của quy trình, cho đến khi bạn hài lòng trước khi chốt chương trình.' },
      { question: 'Có tổ chức đoàn lớn không?', answer: 'Có. Minh Việt thường tổ chức đoàn từ 20 đến 300 khách, trong nước và quốc tế. Với đoàn đông hơn, chuyên viên sẽ trao đổi phương án cụ thể trước khi báo giá.' },
      { question: 'Có hỗ trợ MICE và Gala Dinner không?', answer: 'Có. Đây là một trong những thế mạnh chính của Minh Việt — từ hội nghị, hội thảo đến gala dinner theo chủ đề riêng, xem thêm tại [trang Giải pháp MICE](/mice).' },
      { question: 'Có hỗ trợ vé máy bay, khách sạn và bảo hiểm không?', answer: 'Có. Đây là các hạng mục tùy chỉnh có thể tích hợp trực tiếp vào chương trình thiết kế riêng, song song với [tour ghép quốc tế](/tour-ghep-quoc-te) và [tour ghép trong nước](/tour-ghep-trong-nuoc) có sẵn, không cần đặt tách lẻ ở nơi khác.' },
      { question: 'Thời gian lên chương trình mất bao lâu?', answer: 'Tùy độ phức tạp, chương trình sơ bộ thường có trong vài ngày làm việc sau khi tiếp nhận đầy đủ thông tin. Đoàn lớn hoặc yêu cầu đặc biệt có thể cần thêm thời gian.' },
      { question: 'Có hỗ trợ sau khi ký hợp đồng không?', answer: 'Có. Một đầu mối điều phối đồng hành xuyên suốt quá trình vận hành, xử lý phát sinh tại chỗ và nghiệm thu cùng bạn sau khi hành trình kết thúc.' },
    ],
  },
  finalCta: {
    eyebrow: 'Tour thiết kế riêng',
    image: { src: '/images/team-building/khoi-dong-bai-bien.webp', alt: 'Cả đoàn giơ tay khởi động trên bãi biển hàng dừa' },
    title: 'Hãy để Minh Việt bắt đầu từ ý tưởng của bạn.',
    description:
      'Chia sẻ nhu cầu, số lượng khách, thời gian và ngân sách dự kiến. Chuyên viên sẽ liên hệ để xây dựng chương trình phù hợp.',
    primaryCta: toForm('Gửi yêu cầu thiết kế chương trình'),
    hotlineLabel: 'Liên hệ chuyên gia',
  },
  form: {
    eyebrow: 'Gửi yêu cầu',
    title: 'Bắt đầu thiết kế chương trình của bạn',
    defaultOption: { value: 'custom-tour-design', label: 'Thiết kế chương trình riêng' },
  },
}

export const customTourSectionLabels: Record<keyof CustomTourContent, string> = {
  seo: 'SEO',
  hero: 'Ảnh bìa đầu trang',
  audiences: 'Thiết kế cho ai',
  programTypes: 'Loại chương trình',
  process: 'Quy trình',
  customization: 'Tùy chỉnh hành trình',
  inspiration: 'Mẫu hành trình (thẻ lấy từ trang Chương trình mẫu tour đoàn, mục đã ghim; danh sách thẻ dưới đây chỉ hiện khi chưa ghim chương trình nào)',
  capability: 'Năng lực tổ chức (số liệu lấy từ Trang chủ)',
  gallery: 'Hình ảnh thực tế',
  faq: 'Câu hỏi thường gặp (link viết dạng [chữ](/duong-dan))',
  finalCta: 'Lời kêu gọi cuối trang',
  form: 'Biểu mẫu tư vấn',
}

/** Splits "xem [trang MICE](/mice) nhé" into text and link parts. Only site paths, anchors, tel: and https: links. */
export function parseInlineLinks(input: string): ({ text: string } | { label: string; href: string })[] {
  const parts: ({ text: string } | { label: string; href: string })[] = []
  const re = /\[([^\]]+)\]\(((?:\/|#|tel:|https:\/\/)[^)\s]*)\)/g
  let last = 0
  for (const m of input.matchAll(re)) {
    if (m.index > last) parts.push({ text: input.slice(last, m.index) })
    parts.push({ label: m[1], href: m[2] })
    last = m.index + m[0].length
  }
  if (last < input.length) parts.push({ text: input.slice(last) })
  return parts
}

export const stripInlineLinks = (input: string) => input.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
