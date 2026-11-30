import type { HomepageContent } from '@/types/homepage'

/**
 * Local seed content conforming exactly to `HomepageContent`. This is the
 * thing a real CMS integration replaces — every section component reads
 * only from the typed contract in `types/homepage.ts`, never from this
 * file directly, so swapping the fetch implementation in
 * `lib/cms/client.ts` is the only change a future CMS migration needs.
 *
 * Every number shown as proof carries a `source`/`asOf` pair. Nothing
 * here uses fabricated ratings, invented seat counters, or countdown
 * urgency — see the approved Design Audit, section 8 (Trust Signals).
 */
export const homepageContentSeed: HomepageContent = {
  hero: {
    eyebrow: 'Du lịch doanh nghiệp & MICE',
    headline: 'Kiến tạo hành trình, nâng tầm trải nghiệm',
    headlineAccent: 'doanh nghiệp',
    subhead:
      'Du lịch, sự kiện và công tác trọn gói cho doanh nghiệp, tổ chức và khách hàng cao cấp. Mỗi chương trình do chuyên viên Minh Việt trực tiếp thiết kế và theo sát đến ngày đoàn về.',
    primaryCta: { label: 'Thiết kế chương trình riêng', href: '/tour-thiet-ke' },
    secondaryCta: { label: 'Khám phá tour có sẵn', href: '#tour-ghep-quoc-te' },
    backgroundImage: {
      src: '/images/ho-so-nang-luc/hero.webp',
      alt: 'Đoàn khách Minh Việt Travel chơi team building trên bãi biển',
      width: 1580,
      height: 1054,
    },
    // Brief item 02: a milestone, not a brand age ("5+ năm" was removed).
    proofStat: {
      id: 'founded-year',
      value: 2013,
      display: 'year',
      label: 'Năm thành lập Công ty Minh Việt',
      source: 'Giấy chứng nhận đăng ký doanh nghiệp, thành lập 18/11/2013',
      asOf: '18/11/2013',
    },
  },
  trustStrip: {
    eyebrow: 'Khách hàng đang đồng hành cùng Minh Việt',
    positioning: {
      headline: 'Chúng tôi thiết kế và tổ chức trọn hành trình, từ buổi gặp đầu tiên đến ngày đoàn về.',
      description:
        'Đội ngũ chuyên trách thiết kế chương trình riêng cho tour doanh nghiệp, MICE, hội nghị và tour gia đình. Nếu bạn chỉ cần dịch vụ có sẵn, Minh Việt cũng có tour ghép quốc tế, vé máy bay, du thuyền, khách sạn, vé vui chơi, visa và bảo hiểm.',
    },
    segments: [
      { id: 'fdi', label: 'Khu công nghiệp & FDI', icon: 'building' },
      { id: 'gov', label: 'Cơ quan nhà nước', icon: 'landmark' },
      { id: 'association', label: 'Hiệp hội & tổ chức', icon: 'users' },
      { id: 'corporate', label: 'Corporate travel', icon: 'briefcase' },
    ],
    // Brief item 03: only figures Minh Việt has confirmed. "10K+ lượt khách"
    // and "150+ đối tác" had no source and were removed.
    stats: [
      {
        id: 'clients-served',
        value: 50,
        suffix: '+',
        label: 'Khách hàng doanh nghiệp',
        source: 'Minh Việt xác nhận; hồ sơ năng lực',
        asOf: '2026-11',
      },
      {
        id: 'group-size',
        value: 0,
        valueText: '20 – 300',
        label: 'Khách mỗi đoàn chúng tôi tổ chức',
        source: 'Minh Việt xác nhận; hồ sơ năng lực',
        asOf: '2026-11',
      },
      {
        id: 'operations-24-7',
        value: 0,
        valueText: '24/7',
        label: 'Điều hành hỗ trợ trong chuyến đi',
        source: 'Minh Việt xác nhận; hồ sơ năng lực',
        asOf: '2026-11',
      },
    ],
    // Brief item 05. Logos come from Admin → Đối tác (tick "Trang chủ").
    partners: {
      eyebrow: 'Đối tác đồng hành',
      title: 'Thương hiệu Minh Việt Travel hợp tác khi tổ chức hành trình',
      phoneColumns: 3,
      phoneRows: 3,
      tabletColumns: 4,
      tabletRows: 3,
      desktopColumns: 6,
      desktopRows: 2,
      viewAll: { label: 'Xem tất cả đối tác', href: '/about#doi-tac' },
    },
  },
  coreServices: {
    eyebrow: 'Dịch vụ cốt lõi',
    title: 'Một đầu mối, trọn vẹn hành trình',
    groups: [
      {
        id: 'bespoke',
        label: 'Thiết kế theo yêu cầu',
        services: [
          { id: 'group-tours', title: 'Tour đoàn', icon: 'group', href: '/tours?type=group' },
          { id: 'mice', title: 'MICE & Sự kiện', icon: 'briefcase', href: '/mice' },
        ],
      },
      {
        id: 'ready-made',
        label: 'Dịch vụ có sẵn',
        services: [
          { id: 'flights', title: 'Vé máy bay', icon: 'plane', href: '/ve-may-bay' },
          { id: 'hotels', title: 'Khách sạn', icon: 'building', href: '/hotels' },
          { id: 'tour-ghep-quoc-te', title: 'Tour ghép Quốc tế', icon: 'globe', href: '#tour-ghep-quoc-te' },
          { id: 'cruises', title: 'Du thuyền', icon: 'ship', href: '/cruises' },
          { id: 'tickets', title: 'Vé vui chơi', icon: 'ticket', href: '/tickets' },
          { id: 'custom-service', title: 'Dịch vụ lẻ', icon: 'sparkles', href: '/services' },
        ],
      },
    ],
  },
  enterpriseMice: {
    badge: 'Giải pháp doanh nghiệp & MICE',
    title: 'Sự kiện doanh nghiệp, chỉn chu từ đầu đến cuối',
    description:
      'Hội nghị, team building, gala dinner và incentive. Minh Việt lo trọn gói từ ý tưởng đến ngày diễn ra, theo đúng yêu cầu của từng doanh nghiệp và tổ chức.',
    story:
      'Từ lúc nhận yêu cầu đến khi nghiệm thu, doanh nghiệp chỉ làm việc với một đội điều phối. Không đổi người giữa chừng, không thêm đầu mối thứ hai.',
    process: [
      'Tiếp nhận yêu cầu',
      'Lên Concept',
      'Thiết kế chương trình',
      'Điều phối',
      'Vận hành',
      'Nghiệm thu',
    ],
    // Brief item 03: "30+ chương trình MICE" had no source; replaced by a
    // confirmed figure.
    proofStat: {
      id: 'group-size-mice',
      value: 0,
      valueText: '20 – 300',
      label: 'Khách mỗi đoàn, trong nước và quốc tế',
      source: 'Minh Việt xác nhận; hồ sơ năng lực',
      asOf: '2026-11',
    },
    image: {
      src: '/images/thuc-te/du-xuan-ket-noi-doanh-nghiep.webp',
      alt: 'Chương trình Du xuân kết nối doanh nghiệp cùng HPA, VCCI và Team KCN',
      width: 1600,
      height: 1067,
    },
    cta: { label: 'Yêu cầu thiết kế chương trình', href: '/mice' },
  },
  aiAdvisor: {
    eyebrow: 'Gợi ý hành trình',
    title: 'Gợi ý nhanh,',
    titleAccent: 'chuyên viên kiểm tra lại',
    description:
      'Chọn ngân sách, quy mô đoàn và kiểu điểm đến bạn thích, hệ thống sẽ gợi ý vài hành trình phù hợp kèm lý do. Chuyên viên Minh Việt kiểm tra lại trước khi báo giá.',
    disclosureNote:
      'Đây là gợi ý tự động dựa trên thông tin bạn chọn, chưa phải báo giá. Chuyên viên Minh Việt sẽ liên hệ để xác nhận trước khi triển khai.',
    questions: [
      {
        id: 'budget',
        label: 'Ngân sách dự kiến',
        placeholder: 'Chọn mức ngân sách',
        options: [
          { value: 'under-15tr', label: 'Dưới 15 triệu / người' },
          { value: '15-30tr', label: '15 - 30 triệu / người' },
          { value: '30-70tr', label: '30 - 70 triệu / người' },
          { value: '70tr-plus', label: 'Trên 70 triệu / người' },
        ],
      },
      {
        id: 'groupSize',
        label: 'Quy mô đoàn',
        placeholder: 'Chọn quy mô',
        options: [
          { value: 'individual', label: 'Cá nhân / cặp đôi' },
          { value: 'small-group', label: 'Nhóm nhỏ (dưới 10 người)' },
          { value: 'large-group', label: 'Đoàn lớn (10 - 50 người)' },
          { value: 'corporate', label: 'Doanh nghiệp / tổ chức (50+ người)' },
        ],
      },
      {
        id: 'preference',
        label: 'Ưu tiên điểm đến',
        placeholder: 'Chọn ưu tiên',
        options: [
          { value: 'beach', label: 'Biển & nghỉ dưỡng' },
          { value: 'mountain', label: 'Núi & thiên nhiên' },
          { value: 'culture', label: 'Văn hoá & di sản' },
          { value: 'city', label: 'Đô thị & hiện đại' },
        ],
      },
    ],
    humanHandoffCta: { label: 'Nói chuyện với chuyên viên', href: '/contact?intent=ai-advisor' },
  },
  featuredJourneys: {
    eyebrow: 'Tour ghép quốc tế',
    title: 'Tour ghép đoàn,',
    titleAccent: 'hỏi lịch khởi hành gần nhất',
    filters: [
      { id: 'all', label: 'Tất cả' },
      { id: 'asia', label: 'Châu Á' },
      { id: 'europe', label: 'Châu Âu' },
      { id: 'domestic', label: 'Nội địa' },
    ],
    journeys: [
      {
        id: 'tokyo',
        title: 'Tokyo · Núi Phú Sĩ · Hakone',
        country: 'Nhật Bản',
        category: 'asia',
        duration: '5N4Đ',
        priceFrom: null,
        priceType: 'estimate',
        currency: 'VND',
        departures: [],
        image: { src: '/tour-tokyo.webp', alt: 'Tokyo và núi Phú Sĩ', width: 800, height: 600 },
        href: '/tour/tokyo',
        matchTags: ['budget:15-30tr', 'group:individual', 'group:small-group', 'preference:culture', 'preference:mountain'],
      },
      {
        id: 'korea',
        title: 'Seoul · Nami · Everland mùa thu',
        country: 'Hàn Quốc',
        category: 'asia',
        duration: '5N4Đ',
        priceFrom: null,
        priceType: 'estimate',
        currency: 'VND',
        departures: [],
        image: { src: '/tour-korea.webp', alt: 'Seoul và đảo Nami', width: 800, height: 600 },
        href: '/tour/korea',
        matchTags: ['budget:under-15tr', 'budget:15-30tr', 'group:individual', 'group:small-group', 'preference:city', 'preference:mountain'],
      },
      {
        id: 'europe',
        title: 'Thụy Sĩ · Pháp · Ý cao cấp',
        country: 'Châu Âu',
        category: 'europe',
        duration: '9N8Đ',
        priceFrom: null,
        priceType: 'estimate',
        currency: 'VND',
        departures: [],
        image: { src: '/tour-europe.webp', alt: 'Thụy Sĩ, Pháp, Ý', width: 800, height: 600 },
        href: '/tour/europe',
        matchTags: ['budget:30-70tr', 'budget:70tr-plus', 'group:small-group', 'group:corporate', 'preference:culture', 'preference:city'],
      },
      {
        id: 'bali',
        title: 'Bali, thiên đường nghỉ dưỡng',
        country: 'Indonesia',
        category: 'asia',
        duration: '4N3Đ',
        priceFrom: null,
        priceType: 'estimate',
        currency: 'VND',
        departures: [],
        image: { src: '/tour-bali.webp', alt: 'Bali nghỉ dưỡng', width: 800, height: 600 },
        href: '/tour/bali',
        matchTags: ['budget:under-15tr', 'group:individual', 'group:small-group', 'preference:beach'],
      },
      {
        id: 'phuquoc',
        title: 'Phú Quốc · Nam Đảo · Hòn Thơm',
        country: 'Việt Nam',
        category: 'domestic',
        duration: '3N2Đ',
        priceFrom: null,
        priceType: 'estimate',
        currency: 'VND',
        departures: [],
        image: { src: '/dest-vietnam.webp', alt: 'Phú Quốc, Việt Nam', width: 800, height: 600 },
        href: '/tour/phuquoc',
        matchTags: ['budget:under-15tr', 'group:individual', 'group:small-group', 'group:large-group', 'preference:beach'],
      },
      {
        id: 'singapore',
        title: 'Singapore · Sentosa · Gardens by the Bay',
        country: 'Singapore',
        category: 'asia',
        duration: '4N3Đ',
        priceFrom: null,
        priceType: 'estimate',
        currency: 'VND',
        departures: [],
        image: { src: '/dest-singapore.webp', alt: 'Singapore, Sentosa', width: 800, height: 600 },
        href: '/tour/singapore',
        matchTags: ['budget:under-15tr', 'budget:15-30tr', 'group:small-group', 'group:corporate', 'preference:city'],
      },
    ],
    viewAllCta: { label: 'Khám phá tour', href: '/tours' },
  },
  destinations: {
    eyebrow: 'Điểm đến',
    title: 'Thế giới trong',
    titleAccent: 'tầm với',
    destinations: [
      { id: 'japan', name: 'Nhật Bản', tagline: 'Tinh tế & bốn mùa', image: { src: '/dest-japan.webp', alt: 'Nhật Bản', width: 600, height: 800 }, href: '/destinations/japan' },
      { id: 'korea', name: 'Hàn Quốc', tagline: 'Năng động & hiện đại', image: { src: '/tour-korea.webp', alt: 'Hàn Quốc', width: 600, height: 800 }, href: '/destinations/korea' },
      { id: 'europe', name: 'Châu Âu', tagline: 'Cổ kính & tráng lệ', image: { src: '/tour-europe.webp', alt: 'Châu Âu', width: 600, height: 800 }, href: '/destinations/europe' },
      { id: 'usa', name: 'Mỹ', tagline: 'Rộng lớn & tự do', image: { src: '/dest-usa.webp', alt: 'Mỹ', width: 600, height: 800 }, href: '/destinations/usa' },
      { id: 'singapore', name: 'Singapore', tagline: 'Hiện đại & sôi động', image: { src: '/dest-singapore.webp', alt: 'Singapore', width: 600, height: 800 }, href: '/destinations/singapore' },
      { id: 'vietnam', name: 'Việt Nam', tagline: 'Di sản & thiên nhiên', image: { src: '/dest-vietnam.webp', alt: 'Việt Nam', width: 600, height: 800 }, href: '/destinations/vietnam' },
    ],
  },
  // Brief item 04 "Hành trình và năng lực Minh Việt Travel" (was "Những việc
  // Minh Việt đã làm"). Three parts: a leadership message (hidden until
  // leadership approves text + photo), the founding milestones (years read
  // from Admin → Cài đặt → Công ty) and group-handling capability (figures
  // read from the stats strip, photos from the printed company profile).
  brandCenter: {
    eyebrow: 'Về Minh Việt Travel',
    title: 'Hành trình và năng lực Minh Việt Travel',
    description:
      'Từ một công ty lữ hành ở Hải Phòng đến thương hiệu Minh Việt Travel: chặng đường hình thành và cách chúng tôi tổ chức từng đoàn khách.',
    // Text and portrait supplied by Minh Việt on 30/11/2026 (portrait cropped
    // from /images/thuc-te/giam-doc-thuy-anh-team-kcn.webp).
    leaderMessage: {
      approved: true,
      category: 'Thông điệp từ Giám đốc Điều hành',
      headline:
        'Mỗi hành trình cùng Minh Việt Travel không chỉ là một chuyến đi, mà là cầu nối gắn kết giá trị và mở ra những cơ hội hợp tác bền vững.',
      message: "Kính chào Quý Khách hàng và Quý Đối tác,\n\nTrong nhịp sống hiện đại và xu thế hội nhập không ngừng của cộng đồng doanh nghiệp, nhu cầu về những chuyến đi chất lượng, an toàn và mang đậm dấu ấn riêng ngày càng trở nên thiết yếu. Minh Việt Travel ra đời với sứ mệnh trở thành người bạn đồng hành tin cậy, kiến tạo nên những trải nghiệm lữ hành trọn vẹn và chuyên nghiệp nhất.\n\nVới vai trò là Giám đốc Điều hành, tôi cùng tập thể đội ngũ Minh Việt Travel luôn đặt chữ Tâm và chữ Tín làm kim chỉ nam trong mọi hoạt động. Từ những tour du lịch nghỉ dưỡng cao cấp, hành trình khám phá văn hóa đến các chương trình du lịch kết hợp hội nghị, sự kiện (MICE) và xúc tiến giao thương dành cho doanh nghiệp – mỗi sản phẩm của chúng tôi đều được chăm chút tỉ mỉ, tối ưu hóa chi phí và cá nhân hóa theo từng nhu cầu cụ thể.\n\nSự tin tưởng và đồng hành của Quý vị chính là động lực lớn nhất để Minh Việt Travel không ngừng đổi mới, nâng cao chất lượng dịch vụ và khẳng định vị thế trên thị trường lữ hành.\n\nRất hân hạnh được đồng hành cùng Quý Khách hàng và Quý Đối tác trên những chặng đường thành công sắp tới!",
      signOff: 'Trân trọng,',
      name: 'Nguyễn Thị Thùy Anh',
      jobTitle: 'Giám đốc Điều hành – Minh Việt Travel',
      image: { src: '/images/thuc-te/giam-doc-thuy-anh-chan-dung.webp', alt: 'Bà Nguyễn Thị Thùy Anh, Giám đốc Điều hành Minh Việt Travel', width: 1200, height: 1500 },
    },
    journey: {
      category: 'Hành trình hình thành và phát triển',
      title: 'Từ Công ty Minh Việt đến thương hiệu Minh Việt Travel',
      description:
        'Khởi đầu là Công ty Minh Việt tại Hải Phòng, sau đó thương hiệu Minh Việt Travel ra đời, tập trung vào tour doanh nghiệp, sự kiện và dịch vụ du lịch cho gia đình.',
      foundedLabel: 'Thành lập Công ty Minh Việt',
      brandLabel: 'Hình thành thương hiệu Minh Việt Travel',
      image: { src: '/images/ho-so-nang-luc/tam-nhin.webp', alt: 'Đội ngũ Minh Việt Travel tại văn phòng công ty', width: 591, height: 449 },
      link: { label: 'Câu chuyện Minh Việt', href: '/about' },
    },
    capability: {
      category: 'Năng lực tổ chức đoàn',
      title: 'Tổ chức đoàn trong nước và quốc tế',
      description:
        'Một đội điều phối theo sát đoàn từ khâu lên chương trình, đặt dịch vụ đến ngày về: tour doanh nghiệp, team building, hội nghị, gala và du lịch khen thưởng.',
      images: [
        { src: '/images/ho-so-nang-luc/ly-do-chon.webp', alt: 'Đoàn khách doanh nghiệp đông người tại ga cáp treo Cát Hải', width: 820, height: 547, label: 'Đoàn doanh nghiệp · Cát Hải' },
        { src: '/images/thuc-te/doan-nhat-ban-kyoto.webp', alt: 'Đoàn khách Minh Việt Travel tham quan mùa thu Nhật Bản, cổng torii đỏ', width: 1600, height: 1200, label: 'Đoàn Nhật Bản' },
        { src: '/images/thuc-te/doan-trung-quoc-3.webp', alt: 'Đoàn khách Minh Việt Travel tại một khu du lịch ở Trung Quốc', width: 1600, height: 900, label: 'Đoàn Trung Quốc' },
        { src: '/images/thuc-te/du-xuan-ket-noi-doanh-nghiep.webp', alt: 'Chương trình Du xuân kết nối doanh nghiệp cùng HPA, VCCI và Team KCN', width: 1600, height: 1067, label: 'Kết nối doanh nghiệp' },
      ],
      link: { label: 'Xem hồ sơ năng lực', href: '/ho-so-nang-luc' },
    },
    cta: { label: 'Giới thiệu Minh Việt', href: '/about' },
  },
  // Brief items 08 + 09: two tabs with their own "Nhu cầu quan tâm" lists
  // (nothing pre-selected), group size, and for organisations the guest
  // profile (incl. Japanese / Korean / Taiwanese / Chinese experts) and
  // extra interests, always framed as "tư vấn / thiết kế theo yêu cầu".
  // Option `value`s are what email/Telegram/CRM key on: rename labels
  // freely, keep values stable.
  finalCta: {
    title: 'Bạn muốn thiết kế chuyến đi như thế nào?',
    corporate: {
      eyebrow: 'DOANH NGHIỆP & ĐOÀN THỂ',
      label: 'Doanh nghiệp & đoàn thể',
      title: 'Đơn vị bạn đang chuẩn bị một chuyến đi?',
      description:
        'Tour đoàn, MICE, team building hay chương trình cho chuyên gia nước ngoài: để lại thông tin, chuyên viên Minh Việt sẽ hỏi kỹ quy mô, ngân sách và mục tiêu, rồi gửi phương án phù hợp.',
      cta: { label: 'Gửi yêu cầu tư vấn', href: '#lead-form' },
      serviceOptions: [
        { value: 'group-tours', label: 'Tour đoàn doanh nghiệp' },
        { value: 'mice', label: 'MICE & Sự kiện' },
        { value: 'team-building', label: 'Team building' },
        { value: 'foreign-experts', label: 'Chương trình cho chuyên gia nước ngoài' },
        { value: 'custom-tour-design', label: 'Thiết kế chương trình riêng' },
        { value: 'flights', label: 'Vé máy bay cho đoàn' },
        { value: 'hotels', label: 'Khách sạn & hội nghị' },
        { value: 'visa', label: 'Visa cho đoàn' },
        { value: 'insurance', label: 'Bảo hiểm du lịch' },
        { value: 'car-rental', label: 'Thuê xe' },
        { value: 'other', label: 'Nhu cầu khác' },
      ],
      groupSizeLabel: 'Số khách dự kiến',
      groupSizePlaceholder: 'Ví dụ: 80 khách',
      guestTypeLabel: 'Đối tượng khách',
      guestTypeOptions: [
        { value: 'vn-staff', label: 'Cán bộ, nhân viên Việt Nam' },
        { value: 'japan', label: 'Chuyên gia, khách Nhật Bản' },
        { value: 'korea', label: 'Chuyên gia, khách Hàn Quốc' },
        { value: 'taiwan', label: 'Chuyên gia, khách Đài Loan' },
        { value: 'china', label: 'Chuyên gia, khách Trung Quốc' },
        { value: 'mixed', label: 'Đoàn nhiều quốc tịch / khác' },
      ],
      extraInterestsLabel: 'Cần tư vấn thêm (thiết kế theo yêu cầu)',
      extraInterests: [
        { value: 'golf', label: 'Golf' },
        { value: 'stay', label: 'Lưu trú' },
        { value: 'food', label: 'Ẩm thực' },
        { value: 'resort', label: 'Nghỉ dưỡng' },
        { value: 'wellness', label: 'Chăm sóc sức khỏe' },
        { value: 'evening', label: 'Hoạt động buổi tối' },
      ],
      nextSteps:
        'Sau khi nhận yêu cầu, chuyên viên Minh Việt sẽ gọi lại để hỏi thêm về quy mô, thời gian và ngân sách, sau đó gửi phương án và báo giá qua email hoặc Zalo.',
    },
    individual: {
      eyebrow: 'KHÁCH LẺ & GIA ĐÌNH',
      label: 'Khách lẻ & gia đình',
      title: 'Sẵn sàng cho chuyến đi tiếp theo',
      description:
        'Chia sẻ nhu cầu của bạn, chuyên viên Minh Việt sẽ tư vấn hành trình phù hợp với thời gian, ngân sách và sở thích.',
      cta: { label: 'Gửi yêu cầu tư vấn', href: '#lead-form' },
      serviceOptions: [
        { value: 'tour-ghep-trong-nuoc', label: 'Tour ghép trong nước' },
        { value: 'tour-ghep-quoc-te', label: 'Tour ghép quốc tế' },
        { value: 'custom-tour-design', label: 'Tour gia đình thiết kế riêng' },
        { value: 'combo', label: 'Combo nghỉ dưỡng' },
        { value: 'flights', label: 'Vé máy bay' },
        { value: 'hotels', label: 'Khách sạn & resort' },
        { value: 'cruises', label: 'Du thuyền' },
        { value: 'attraction-ticket', label: 'Vé vui chơi' },
        { value: 'visa', label: 'Visa' },
        { value: 'insurance', label: 'Bảo hiểm du lịch' },
        { value: 'car-rental', label: 'Thuê xe' },
        { value: 'other', label: 'Nhu cầu khác' },
      ],
      groupSizeLabel: 'Số người đi',
      groupSizePlaceholder: 'Ví dụ: 2 người lớn, 1 trẻ em',
      nextSteps:
        'Chuyên viên Minh Việt sẽ gọi hoặc nhắn Zalo theo số bạn để lại, gợi ý lịch trình và báo giá phù hợp.',
    },
    phone: '0934 368 132',
    zaloHref: 'https://zalo.me/0934368132',
  },
  // Right column of the consultation section. Batch 2 of brief item 09 turns
  // this into the Hải Phòng chuyên đề entry; until then it keeps the former
  // inspiration cards, now editable in Admin. No play button while
  // `videoUrl` is empty.
  consultationAside: {
    eyebrow: 'Cảm hứng cho chuyến đi',
    featured: {
      category: 'CẢM XÚC HÀNH TRÌNH',
      title: 'Kiến tạo hành trình, nâng tầm trải nghiệm',
      description:
        'Từ ý tưởng ban đầu đến từng khoảnh khắc đáng nhớ, Minh Việt đồng hành thiết kế và vận hành trọn vẹn hành trình của bạn.',
      image: {
        src: '/images/hero/ha-long-bay.jpg',
        alt: 'Vịnh Hạ Long nhìn từ trên cao với các đảo đá vôi trên mặt biển xanh ngọc',
        width: 1600,
        height: 900,
      },
      videoUrl: '',
      link: { label: 'Đọc tin tức & câu chuyện hành trình', href: '/tin-tuc' },
    },
    cards: [
      {
        id: 'company-trip',
        category: 'Company Trip',
        title: 'Thiết kế Company Trip gắn kết đội ngũ',
        excerpt: 'Cách xây dựng hành trình vừa nghỉ dưỡng, vừa tăng kết nối nội bộ cho doanh nghiệp.',
        image: { src: '/images/thuc-te/doan-nhat-ban-osaka.webp', alt: 'Đoàn khách doanh nghiệp Minh Việt tại Nhật Bản', width: 800, height: 800 },
        link: { label: 'Xem câu chuyện', href: '/mice' },
      },
      {
        id: 'diem-den',
        category: 'Điểm đến',
        title: 'Những điểm đến truyền cảm hứng cho hành trình mới',
        excerpt: 'Gợi ý điểm đến phù hợp cho doanh nghiệp, gia đình và nhóm khách riêng.',
        image: { src: '/dest-thailand.webp', alt: 'Điểm đến Thái Lan', width: 800, height: 800 },
        link: { label: 'Khám phá điểm đến', href: '/tours' },
      },
      {
        id: 'mice',
        category: 'MICE',
        title: 'Từ concept đến vận hành một sự kiện trọn vẹn',
        excerpt: 'Minh Việt đồng hành từ ý tưởng, thiết kế chương trình đến tổ chức và nghiệm thu.',
        image: {
          src: '/images/thuc-te/du-xuan-ket-noi-doanh-nghiep.webp',
          alt: 'Chương trình Du xuân kết nối doanh nghiệp cùng HPA, VCCI và Team KCN',
          width: 1600,
          height: 1067,
        },
        link: { label: 'Khám phá giải pháp MICE', href: '/mice' },
      },
    ],
  },
  seo: {
    title: 'Minh Việt Travel | Kiến tạo hành trình, kết nối giá trị',
    description:
      'Đối tác du lịch của doanh nghiệp, tổ chức và khách hàng cao cấp: tour đoàn, MICE và sự kiện, khách sạn, du thuyền, vé máy bay, visa.',
    canonicalPath: '/',
    organizationName: 'Công ty Cổ phần Thương mại và Dịch vụ Du lịch Minh Việt (Minh Việt Travel)',
    organizationLogo: '/logo-minhviet.png',
    contactPhone: '+84934368132',
    contactEmail: 'info@minhviettravel.com',
    addressLocality: 'Hải Phòng',
    addressCountry: 'VN',
  },
}
