import type { AudiencePageContent } from '@/lib/audience-tours/audience-page-content'

const HS = '/images/ho-so-nang-luc'
const TT = '/images/thuc-te'

/** /tour-doanh-nghiep — written by Minh Việt's team (no outside source). Sample programs await confirmation. */
export const tourDoanhNghiepSeed: AudiencePageContent = {
  seo: {
    title: 'Tour doanh nghiệp: du lịch công ty, khen thưởng, hội nghị khách hàng | Minh Việt Travel',
    description:
      'Minh Việt Travel thiết kế và điều hành tour doanh nghiệp trong nước và quốc tế: du lịch công ty, chuyến khen thưởng, hội nghị khách hàng, đoàn khảo sát. Báo giá theo từng đoàn.',
  },
  hero: {
    eyebrow: 'Tour doanh nghiệp',
    title: 'Chuyến đi của công ty,',
    accent: 'lo trọn từ đầu đến cuối',
    description:
      'Du lịch hằng năm cho nhân viên, chuyến khen thưởng đại lý, hội nghị khách hàng hay đoàn khảo sát nước ngoài. Minh Việt Travel lên chương trình theo mục tiêu và ngân sách của doanh nghiệp, một đầu mối điều hành suốt hành trình.',
    images: [
      { src: `${TT}/doan-nhat-ban-kyoto.webp`, alt: 'Đoàn khách doanh nghiệp của Minh Việt Travel tại đền Fushimi Inari, Kyoto' },
      { src: `${TT}/du-xuan-ket-noi-doanh-nghiep.webp`, alt: 'Chương trình du xuân kết nối doanh nghiệp do Minh Việt Travel tổ chức' },
      { src: `${HS}/doi-tac-3.webp`, alt: 'Hội nghị FamTrip có đông đảo đại diện doanh nghiệp tham dự' },
    ],
    primaryCta: { label: 'Nhận tư vấn & báo giá', href: '#tu-van' },
    secondaryCta: { label: 'Xem chương trình mẫu', href: '#chuong-trinh' },
    chips: ['Đoàn 20 – 300 khách', 'Trong nước & quốc tế', 'Một đầu mối điều hành', 'Điều hành 24/7'],
  },
  notice: {
    show: true,
    text: 'Các chương trình dưới đây là nội dung mẫu để tham khảo, đang chờ Minh Việt Travel xác nhận. Lịch trình và báo giá thực tế được lập riêng cho từng đoàn.',
  },
  needs: {
    eyebrow: 'Doanh nghiệp cần gì',
    title: 'Mỗi chuyến đi của công ty có một mục tiêu riêng',
    description: 'Minh Việt hỏi kỹ mục tiêu trước khi chọn điểm đến, để chuyến đi đáng với thời gian và ngân sách của doanh nghiệp.',
    items: [
      { icon: 'users', title: 'Du lịch hằng năm cho nhân viên', description: 'Nghỉ ngơi, gắn kết, hợp nhiều độ tuổi, chi phí tính theo đầu người rõ ràng.' },
      { icon: 'award', title: 'Khen thưởng đại lý, nhân viên xuất sắc', description: 'Hành trình có điểm nhấn riêng để người được thưởng thấy xứng đáng.' },
      { icon: 'handshake', title: 'Hội nghị khách hàng kết hợp tham quan', description: 'Phòng họp, âm thanh ánh sáng, tiệc tri ân và chương trình tham quan trong cùng một chuyến.' },
      { icon: 'plane', title: 'Khảo sát, học tập ở nước ngoài', description: 'Hồ sơ visa, vé máy bay, lịch làm việc với đối tác và phiên dịch khi cần.' },
      { icon: 'flag', title: 'Hình ảnh thương hiệu trên hành trình', description: 'Băng rôn, áo đồng phục, quà tặng, backdrop theo nhận diện của doanh nghiệp.' },
      { icon: 'shield', title: 'Một đầu mối, chứng từ rõ ràng', description: 'Hợp đồng, hóa đơn, bảo hiểm du lịch và người điều hành đi theo đoàn.' },
    ],
  },
  programs: {
    eyebrow: 'Chương trình gợi ý',
    title: 'Một vài kiểu chương trình doanh nghiệp hay chọn',
    description: 'Đây là khung tham khảo. Điểm đến, số ngày và từng hạng mục đều thay đổi được theo đoàn.',
    priceNote: 'Báo giá theo số khách, ngày đi và hạng dịch vụ. Tour doanh nghiệp không có giá niêm yết.',
    items: [
      {
        id: 'du-lich-cong-ty-bien',
        tag: 'Chương trình mẫu',
        title: 'Du lịch công ty biển – nghỉ dưỡng',
        duration: '3 ngày 2 đêm',
        groupSize: 'Đoàn 30 – 300 khách',
        description:
          'Nghỉ dưỡng kết hợp team building trên bãi biển và gala dinner tối thứ hai. Điểm đến gợi ý: Phú Quốc, Nha Trang, Đà Nẵng – Hội An, Quy Nhơn.',
        image: { src: `${HS}/dv-combo.webp`, alt: 'Đoàn khách doanh nghiệp chụp ảnh trên cầu cảng ven biển' },
        highlights: ['Team building bãi biển', 'Gala dinner theo chủ đề công ty', 'Chọn hạng khách sạn theo ngân sách'],
        cta: { label: 'Nhận lịch trình chi tiết', href: '#tu-van' },
      },
      {
        id: 'hoi-nghi-khach-hang',
        tag: 'Chương trình mẫu',
        title: 'Hội nghị khách hàng kết hợp tham quan',
        duration: '2 ngày 1 đêm',
        groupSize: 'Đoàn 50 – 300 khách',
        description:
          'Sáng hội nghị tại khách sạn, chiều tham quan, tối tiệc tri ân. Hợp Hạ Long – Lan Hạ, Hải Phòng – Cát Bà, Ninh Bình.',
        image: { src: `${HS}/doi-tac-3.webp`, alt: 'Hội trường hội nghị đông khách mời doanh nghiệp' },
        highlights: ['Phòng hội nghị, âm thanh, ánh sáng', 'Tiệc tri ân khách hàng', 'Xe đưa đón trọn tuyến'],
        cta: { label: 'Nhận lịch trình chi tiết', href: '#tu-van' },
      },
      {
        id: 'khao-sat-nuoc-ngoai',
        tag: 'Chương trình mẫu',
        title: 'Khảo sát – khen thưởng nước ngoài',
        duration: '5 – 7 ngày',
        groupSize: 'Đoàn 20 – 60 khách',
        description:
          'Nhật Bản, Hàn Quốc, Trung Quốc, Singapore… Lịch tham quan xen kẽ buổi làm việc với đối tác, lo trọn visa, vé máy bay và phiên dịch.',
        image: { src: `${TT}/doan-nhat-ban-osaka.webp`, alt: 'Đoàn khách Minh Việt Travel trước lâu đài Osaka mùa thu' },
        highlights: ['Hỗ trợ hồ sơ visa cho cả đoàn', 'Lịch làm việc với đối tác', 'Hướng dẫn viên, phiên dịch'],
        cta: { label: 'Nhận lịch trình chi tiết', href: '#tu-van' },
      },
      {
        id: 'du-xuan-dau-nam',
        tag: 'Chương trình mẫu',
        title: 'Du xuân – lễ chùa đầu năm',
        duration: '1 ngày',
        groupSize: 'Đoàn 20 – 300 khách',
        description:
          'Chuyến đi đầu năm cho cán bộ nhân viên: Côn Sơn – Kiếp Bạc, Yên Tử, chùa Vĩnh Nghiêm, Tràng An – Bái Đính. Gọn trong một ngày, có lễ dâng hương và ăn trưa.',
        image: { src: `${HS}/khach-hang-3.webp`, alt: 'Đoàn doanh nghiệp du xuân trước cổng chùa Vĩnh Nghiêm' },
        highlights: ['Lễ dâng hương đầu năm', 'Xe và hướng dẫn viên theo đoàn', 'Ăn trưa đặc sản địa phương'],
        cta: { label: 'Nhận lịch trình chi tiết', href: '#tu-van' },
      },
    ],
  },
  gallery: {
    eyebrow: 'Ảnh thực tế',
    title: 'Một vài đoàn doanh nghiệp Minh Việt đã đồng hành',
    description: 'Ảnh do Minh Việt Travel chụp trong các chuyến đi đã tổ chức.',
    images: [
      { src: `${HS}/ly-do-chon.webp`, alt: 'Đoàn khách đông người trước nhà ga Cát Hải' },
      { src: `${HS}/tuyen-diem-2.webp`, alt: 'Đoàn khách áo đỏ tham quan khu di tích tại Hà Nội' },
      { src: `${TT}/doan-trung-quoc-1.webp`, alt: 'Đoàn khách Minh Việt Travel tham quan Trung Quốc' },
      { src: `${HS}/tuyen-diem-3.webp`, alt: 'Đoàn khách đông người chụp ảnh giữa núi đá vôi' },
      { src: '/images/su-kien/anh-tap-the-tiec-tat-nien.webp', alt: 'Cả công ty chụp ảnh trước sân khấu tiệc tất niên' },
      { src: `${HS}/khach-hang-4.webp`, alt: 'Đoàn khách chụp ảnh trước tháp Chăm' },
    ],
  },
  videos: { enabled: true, eyebrow: 'Video thực tế', title: 'Xem các chuyến đi doanh nghiệp', description: '', clips: [] },
  process: {
    eyebrow: 'Cách làm việc',
    title: 'Từ cuộc gọi đầu tiên đến khi đoàn về',
    steps: [
      { title: 'Trao đổi mục tiêu', description: 'Số khách, thời gian, ngân sách và điều doanh nghiệp muốn đạt được sau chuyến đi.' },
      { title: 'Đề xuất chương trình & báo giá', description: 'Lịch trình chi tiết kèm báo giá từng hạng mục, có phương án để so sánh.' },
      { title: 'Chốt và ký hợp đồng', description: 'Thống nhất dịch vụ, lịch thanh toán, điều khoản đổi hoặc hủy.' },
      { title: 'Chuẩn bị đoàn', description: 'Giữ chỗ vé, phòng, xe, nhà hàng; gửi danh sách và lịch trình cuối cùng cho đoàn.' },
      { title: 'Điều hành suốt hành trình', description: 'Hướng dẫn viên đi theo đoàn, bộ phận điều hành trực để xử lý phát sinh.' },
      { title: 'Tổng kết sau chuyến đi', description: 'Gửi ảnh, quyết toán và ghi nhận góp ý cho lần đi sau.' },
    ],
  },
  related: {
    eyebrow: 'Dịch vụ liên quan',
    title: 'Doanh nghiệp thường đi kèm',
    items: [
      {
        title: 'MICE & Sự kiện',
        description: 'Hội nghị, hội thảo, gala, chương trình khen thưởng quy mô lớn.',
        image: { src: `${HS}/doi-tac-1.webp`, alt: 'Sân khấu sự kiện doanh nghiệp' },
        link: { label: 'Xem MICE & Sự kiện', href: '/mice' },
      },
      {
        title: 'Team Building',
        description: 'Trò chơi theo đội trên bãi biển, sân cỏ hoặc trong hội trường.',
        image: { src: `${HS}/doanh-nghiep-1.webp`, alt: 'Đoàn doanh nghiệp chơi nhảy bao bố khi team building' },
        link: { label: 'Xem Team Building', href: '/team-building' },
      },
      {
        title: 'Tour ghép quốc tế',
        description: 'Đoàn ít người có thể ghép theo lịch khởi hành có sẵn.',
        image: { src: '/images/tour-ghep/nhat-ban-hoa-anh-dao/01.webp', alt: 'Hoa anh đào Nhật Bản' },
        link: { label: 'Xem tour ghép quốc tế', href: '/tour-ghep-quoc-te' },
      },
      {
        title: 'Tour thiết kế trọn gói',
        description: 'Mọi loại đoàn riêng: cơ quan, hiệp hội, trường học, khách VIP.',
        image: { src: `${TT}/hop-van-phong.webp`, alt: 'Chuyên viên Minh Việt Travel họp lên chương trình cho khách' },
        link: { label: 'Xem tour thiết kế', href: '/tour-thiet-ke' },
      },
    ],
  },
  faq: {
    eyebrow: 'Hỏi đáp',
    title: 'Câu hỏi doanh nghiệp hay hỏi',
    items: [
      {
        question: 'Đoàn bao nhiêu người thì nên tổ chức riêng?',
        answer:
          'Không có số lượng tối thiểu cố định. Với đoàn nhỏ, chuyên viên sẽ so sánh giúp giữa đi riêng và ghép đoàn theo lịch có sẵn để doanh nghiệp chọn phương án hợp lý.',
      },
      {
        question: 'Có ký hợp đồng và xuất hóa đơn không?',
        answer: 'Có. Mỗi đoàn có hợp đồng dịch vụ và hóa đơn theo quy định.',
      },
      {
        question: 'Cần liên hệ trước bao lâu?',
        answer:
          'Tour trong nước nên liên hệ trước khoảng 3 – 4 tuần; tour nước ngoài cần làm visa nên trước 6 – 8 tuần. Dịp Tết, hè và các kỳ nghỉ lễ nên liên hệ sớm hơn.',
      },
      {
        question: 'Có thể kết hợp hội nghị, gala và team building trong một chuyến không?',
        answer:
          'Được. Minh Việt lên một chương trình chung, một hợp đồng, một người điều hành. Xem thêm trang MICE & Sự kiện và Team Building.',
      },
      {
        question: 'Chi phí được tính thế nào?',
        answer:
          'Theo số khách, số ngày, hạng khách sạn, phương tiện và các hạng mục thêm. Báo giá gửi kèm lịch trình chi tiết để doanh nghiệp dễ so sánh.',
      },
    ],
  },
  consult: {
    eyebrow: 'Nhận tư vấn',
    title: 'Gửi yêu cầu cho chuyến đi của công ty',
    description:
      'Cho Minh Việt biết số khách, thời gian và mục tiêu chuyến đi. Chuyên viên sẽ gọi lại để trao đổi, sau đó gửi lịch trình kèm báo giá.',
    defaultTab: 'organization',
    serviceOptions: [
      { value: 'tour-doanh-nghiep', label: 'Du lịch công ty / khen thưởng' },
      { value: 'hoi-nghi-khach-hang', label: 'Hội nghị khách hàng kết hợp tham quan' },
      { value: 'khao-sat-nuoc-ngoai', label: 'Khảo sát, học tập nước ngoài' },
      { value: 'du-xuan', label: 'Du xuân đầu năm' },
      { value: 'team-building', label: 'Team building' },
      { value: 'khac', label: 'Nhu cầu khác' },
    ],
  },
}
