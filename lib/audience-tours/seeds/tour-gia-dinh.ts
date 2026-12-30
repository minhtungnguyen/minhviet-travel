import type { AudiencePageContent } from '@/lib/audience-tours/audience-page-content'

const HS = '/images/ho-so-nang-luc'
const TG = '/images/tour-ghep'

/** /tour-gia-dinh — written by Minh Việt's team (no outside source). Sample programs await confirmation. */
export const tourGiaDinhSeed: AudiencePageContent = {
  seo: {
    title: 'Tour gia đình thiết kế riêng: nghỉ dưỡng biển, trong nước, nước ngoài | Minh Việt Travel',
    description:
      'Tour gia đình riêng theo độ tuổi và sở thích của cả nhà: lịch trình vừa sức ông bà và trẻ nhỏ, khách sạn hợp trẻ em, xe riêng. Trong nước và nước ngoài, báo giá theo từng gia đình.',
  },
  hero: {
    eyebrow: 'Tour gia đình',
    title: 'Chuyến đi cả nhà,',
    accent: 'vừa sức ông bà, vui cho trẻ nhỏ',
    description:
      'Ông bà cần đi chậm, trẻ nhỏ cần nghỉ trưa, bố mẹ muốn có chút thảnh thơi. Minh Việt Travel thiết kế hành trình riêng cho một gia đình, đại gia đình hay vài gia đình đi chung: lịch trình vừa sức, khách sạn hợp trẻ em, xe riêng và người hỗ trợ suốt chuyến.',
    images: [
      { src: `${HS}/gia-dinh-1.webp`, alt: 'Các gia đình chụp ảnh trước tháp Chăm Pô Nagar, Nha Trang' },
      { src: `${HS}/gia-dinh-3.webp`, alt: 'Bố mẹ và các bé trong chuyến du lịch gia đình' },
      { src: `${HS}/khach-hang-2.webp`, alt: 'Đoàn có trẻ em tại khu du lịch Mũi Né' },
    ],
    primaryCta: { label: 'Lên lịch trình cho gia đình', href: '#tu-van' },
    secondaryCta: { label: 'Xem gợi ý hành trình', href: '#chuong-trinh' },
    chips: ['Lịch trình vừa sức mọi lứa tuổi', 'Xe riêng theo gia đình', 'Trong nước & nước ngoài', 'Điều hành 24/7'],
  },
  notice: {
    show: true,
    text: 'Các hành trình dưới đây là nội dung mẫu để tham khảo, đang chờ Minh Việt Travel xác nhận. Lịch trình và báo giá thực tế được lập riêng cho từng gia đình.',
  },
  needs: {
    eyebrow: 'Đi cùng gia đình',
    title: 'Mỗi thành viên đều được tính đến',
    description: 'Hãy kể cho Minh Việt về gia đình bạn: có mấy bé, ông bà đi lại thế nào, cả nhà thích biển hay núi.',
    items: [
      { icon: 'baby', title: 'Trẻ nhỏ', description: 'Giờ nghỉ trưa, bữa ăn hợp khẩu vị, phòng gia đình hoặc phòng thông nhau, điểm vui chơi cho bé.' },
      { icon: 'heart', title: 'Ông bà, người lớn tuổi', description: 'Ít leo dốc, ít đổi khách sạn, xe đón tận nơi, nhịp đi chậm rãi.' },
      { icon: 'hotel', title: 'Khách sạn, resort hợp gia đình', description: 'Ưu tiên nơi có bể bơi, khu vui chơi trẻ em, gần biển hoặc gần trung tâm.' },
      { icon: 'calendar', title: 'Đi đúng dịp nghỉ', description: 'Hè, Tết, các kỳ nghỉ lễ: giữ chỗ vé máy bay và phòng sớm để có giá và giờ bay tốt.' },
      { icon: 'users', title: 'Đại gia đình, nhiều gia đình đi chung', description: 'Chia phòng, chia chi phí rõ ràng, một người đại diện liên lạc cho cả đoàn.' },
      { icon: 'camera', title: 'Kỷ niệm của cả nhà', description: 'Gợi ý điểm chụp ảnh đẹp, bữa tối riêng cho dịp sinh nhật hay kỷ niệm ngày cưới.' },
    ],
  },
  programs: {
    eyebrow: 'Gợi ý hành trình',
    title: 'Hành trình nhiều gia đình đã chọn',
    description: 'Khung tham khảo, có thể đổi điểm đến, số ngày và hạng khách sạn cho hợp với cả nhà.',
    priceNote: 'Báo giá theo số người lớn, trẻ em, ngày đi và hạng khách sạn.',
    items: [
      {
        id: 'nghi-duong-bien',
        tag: 'Hành trình mẫu',
        title: 'Nghỉ dưỡng biển cho cả nhà',
        duration: '4 ngày 3 đêm',
        groupSize: 'Gia đình từ 3 người',
        description:
          'Phú Quốc, Nha Trang hoặc Đà Nẵng: resort có bể bơi trẻ em, một ngày ở công viên giải trí, những buổi còn lại thong thả tắm biển.',
        image: { src: `${TG}/phu-quoc/02.webp`, alt: 'Bãi biển Phú Quốc nước trong xanh' },
        highlights: ['Resort có khu vui chơi trẻ em', 'Một ngày ở công viên giải trí', 'Xe riêng đưa đón sân bay'],
        cta: { label: 'Nhận lịch trình chi tiết', href: '#tu-van' },
      },
      {
        id: 'da-nang-hoi-an-ba-na',
        tag: 'Hành trình mẫu',
        title: 'Đà Nẵng – Hội An – Bà Nà',
        duration: '3 ngày 2 đêm',
        groupSize: 'Gia đình từ 3 người',
        description:
          'Bà Nà cho các bé, phố cổ Hội An buổi tối cho người lớn. Nhịp đi chậm, có giờ nghỉ trưa ở khách sạn.',
        image: { src: `${TG}/mien-trung/bana-castle.webp`, alt: 'Lâu đài ở Bà Nà Hills, Đà Nẵng' },
        highlights: ['Cáp treo và khu vui chơi Bà Nà', 'Phố cổ Hội An về đêm', 'Khách sạn gần biển Mỹ Khê'],
        cta: { label: 'Nhận lịch trình chi tiết', href: '#tu-van' },
      },
      {
        id: 'cat-ba-lan-ha',
        tag: 'Hành trình mẫu',
        title: 'Cát Bà – vịnh Lan Hạ cuối tuần',
        duration: '2 ngày 1 đêm',
        groupSize: 'Gia đình từ 3 người',
        description:
          'Gần Hà Nội và Hải Phòng: đi tàu thăm vịnh Lan Hạ, chèo kayak, tắm biển. Hợp gia đình muốn đi ngắn ngày.',
        image: { src: '/images/hai-phong/vinh-lan-ha.webp', alt: 'Vịnh Lan Hạ, Cát Bà, Hải Phòng' },
        highlights: ['Tàu thăm vịnh Lan Hạ', 'Chèo kayak cùng các bé', 'Hải sản Cát Bà'],
        cta: { label: 'Nhận lịch trình chi tiết', href: '#tu-van' },
      },
      {
        id: 'gia-dinh-di-nuoc-ngoai',
        tag: 'Hành trình mẫu',
        title: 'Cả nhà đi nước ngoài',
        duration: '5 – 6 ngày',
        groupSize: 'Gia đình từ 3 người',
        description:
          'Nhật Bản, Hàn Quốc, Singapore: Minh Việt hỗ trợ hồ sơ visa cho cả nhà, chọn chuyến bay giờ đẹp, lịch trình có công viên giải trí cho trẻ.',
        image: { src: `${TG}/nhat-ban-hoa-anh-dao/01.webp`, alt: 'Hoa anh đào nở ở Nhật Bản' },
        highlights: ['Hỗ trợ hồ sơ visa cả nhà', 'Chuyến bay giờ hợp trẻ nhỏ', 'Công viên giải trí cho bé'],
        cta: { label: 'Nhận lịch trình chi tiết', href: '#tu-van' },
      },
    ],
  },
  gallery: {
    eyebrow: 'Ảnh thực tế',
    title: 'Những chuyến đi có trẻ nhỏ và ông bà',
    description: 'Ảnh do Minh Việt Travel chụp trong các chuyến đi đã tổ chức.',
    images: [
      { src: `${HS}/gia-dinh-2.webp`, alt: 'Bé gái chơi cùng đàn cừu trong chuyến đi' },
      { src: `${HS}/cam-ket-1.webp`, alt: 'Đoàn khách chụp ảnh dưới mái trang trí nhiều màu sắc' },
      { src: `${HS}/dv-khach-san.webp`, alt: 'Đoàn khách gia đình tại Hòn Tằm Resort, Nha Trang' },
      { src: `${HS}/khach-hang-1.webp`, alt: 'Cả đoàn mặc áo phao trên cano đi đảo' },
      { src: `${HS}/tuyen-diem-1.webp`, alt: 'Đoàn khách trước cổng chùa trong chuyến đi' },
    ],
  },
  videos: { enabled: true, eyebrow: 'Video thực tế', title: 'Xem các chuyến đi gia đình', description: '', clips: [] },
  process: {
    eyebrow: 'Cách làm việc',
    title: 'Bốn bước để cả nhà lên đường',
    steps: [
      { title: 'Kể về gia đình bạn', description: 'Số người, độ tuổi, sức khỏe, sở thích và khoảng thời gian rảnh của cả nhà.' },
      { title: 'Nhận lịch trình gợi ý', description: 'Một hoặc hai phương án kèm báo giá tách riêng người lớn và trẻ em.' },
      { title: 'Điều chỉnh đến khi ưng', description: 'Đổi khách sạn, thêm bớt điểm tham quan, đổi giờ bay cho hợp.' },
      { title: 'Giữ chỗ và lên đường', description: 'Đặt cọc, nhận xác nhận dịch vụ; hotline và Zalo hỗ trợ suốt chuyến.' },
    ],
  },
  related: {
    eyebrow: 'Có thể bạn quan tâm',
    title: 'Lựa chọn khác cho gia đình',
    items: [
      {
        title: 'Tour ghép trong nước',
        description: 'Gia đình ít người có thể ghép đoàn theo lịch khởi hành có sẵn.',
        image: { src: `${TG}/mien-trung/hoian-night.webp`, alt: 'Phố cổ Hội An lên đèn' },
        link: { label: 'Xem tour ghép trong nước', href: '/tour-ghep-trong-nuoc' },
      },
      {
        title: 'Combo nghỉ dưỡng',
        description: 'Vé máy bay và phòng resort trong một gói, tự do khám phá.',
        image: { src: '/images/combo/nghi-duong.jpg', alt: 'Khu nghỉ dưỡng ven biển' },
        link: { label: 'Xem combo', href: '/combo' },
      },
      {
        title: 'Vé vui chơi',
        description: 'Vé công viên giải trí, thủy cung, khu vui chơi cho bé.',
        image: { src: `${HS}/dv-vui-choi.webp`, alt: 'Khu vui chơi giải trí đầy màu sắc' },
        link: { label: 'Xem vé vui chơi', href: '/ve-vui-choi' },
      },
      {
        title: 'Khách sạn & resort',
        description: 'Gợi ý khách sạn, resort hợp gia đình có trẻ nhỏ.',
        image: { src: '/images/showroom/vinpearl-ha-long/facade.webp', alt: 'Khách sạn Vinpearl Hạ Long' },
        link: { label: 'Xem khách sạn', href: '/hotels' },
      },
    ],
  },
  faq: {
    eyebrow: 'Hỏi đáp',
    title: 'Gia đình hay hỏi',
    items: [
      {
        question: 'Trẻ em được tính giá thế nào?',
        answer:
          'Tùy độ tuổi và từng dịch vụ (vé máy bay, phòng khách sạn, vé tham quan). Báo giá tách riêng người lớn và trẻ em để gia đình dễ theo dõi.',
      },
      {
        question: 'Gia đình chỉ 3 – 4 người có đi tour riêng được không?',
        answer:
          'Được. Với nhóm nhỏ, chuyên viên sẽ so sánh giúp giữa đi riêng, combo nghỉ dưỡng và tour ghép để gia đình chọn phương án hợp lý.',
      },
      {
        question: 'Có xe riêng và hướng dẫn viên riêng không?',
        answer: 'Có thể sắp xếp xe riêng theo số người. Hướng dẫn viên riêng tùy hành trình và nhu cầu của gia đình.',
      },
      {
        question: 'Ông bà lớn tuổi đi được không?',
        answer:
          'Được. Hãy ghi chú sức khỏe và khả năng đi bộ khi gửi yêu cầu để Minh Việt chọn điểm tham quan, khách sạn và nhịp đi phù hợp.',
      },
    ],
  },
  consult: {
    eyebrow: 'Nhận tư vấn',
    title: 'Kể cho Minh Việt về chuyến đi của gia đình bạn',
    description: 'Để lại số người lớn, số bé và thời gian dự định. Chuyên viên sẽ gọi lại và gửi lịch trình gợi ý.',
    defaultTab: 'individual',
    serviceOptions: [
      { value: 'nghi-duong-bien', label: 'Nghỉ dưỡng biển' },
      { value: 'gia-dinh-trong-nuoc', label: 'Tour gia đình trong nước' },
      { value: 'gia-dinh-nuoc-ngoai', label: 'Tour gia đình nước ngoài' },
      { value: 'dai-gia-dinh', label: 'Đại gia đình / nhiều gia đình đi chung' },
      { value: 'khac', label: 'Nhu cầu khác' },
    ],
  },
}
