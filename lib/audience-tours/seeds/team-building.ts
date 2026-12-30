import type { AudiencePageContent } from '@/lib/audience-tours/audience-page-content'

const HS = '/images/ho-so-nang-luc'
const TB = '/images/team-building'

/** /team-building — written by Minh Việt's team (no outside source). Sample programs await confirmation. */
export const teamBuildingSeed: AudiencePageContent = {
  seo: {
    title: 'Team Building cho doanh nghiệp: bãi biển, resort, trong nhà | Minh Việt Travel',
    description:
      'Minh Việt Travel thiết kế và tổ chức team building theo mục tiêu doanh nghiệp: trò chơi theo đội trên bãi biển, sân cỏ, trong hội trường, kết hợp gala dinner. Báo giá theo từng đoàn.',
  },
  hero: {
    eyebrow: 'Team Building',
    title: 'Team building',
    accent: 'vui thật, gắn kết thật',
    description:
      'Một buổi trên bãi biển, một ngày ở resort hay xen vào chuyến du lịch công ty. Minh Việt Travel thiết kế trò chơi theo mục tiêu của doanh nghiệp và lo trọn dụng cụ, MC, quản trò, âm thanh và an toàn cho cả đoàn.',
    images: [
      { src: `${TB}/doan-cong-hoi-bai-bien.webp`, alt: 'Cả đoàn mặc áo đội đỏ, cam, vàng chụp ảnh trước cổng hơi team building trên bãi biển' },
      { src: `${TB}/flycam-vong-tron-hang-dua.webp`, alt: 'Ảnh flycam các đội xếp vòng tròn giữa cổng hơi cầu vồng trên bãi cát hàng dừa' },
      { src: `${TB}/cong-start-san-co.webp`, alt: 'Cổng hơi START và dụng cụ trò chơi dựng sẵn trên sân cỏ' },
    ],
    primaryCta: { label: 'Nhận kịch bản & báo giá', href: '#tu-van' },
    secondaryCta: { label: 'Xem hình thức tổ chức', href: '#chuong-trinh' },
    chips: ['Đoàn 20 – 300 khách', 'Bãi biển, resort, trong nhà', 'MC & quản trò', 'Kết hợp gala dinner'],
  },
  notice: {
    show: true,
    text: 'Các hình thức dưới đây là nội dung mẫu để tham khảo, đang chờ Minh Việt Travel xác nhận. Kịch bản và báo giá thực tế được lập riêng cho từng đoàn.',
  },
  needs: {
    eyebrow: 'Mục tiêu',
    title: 'Trò chơi được chọn theo điều doanh nghiệp muốn đạt',
    description: 'Cùng một bãi biển, nhưng kịch bản cho đội kinh doanh khác với kịch bản cho cả công ty nhiều độ tuổi.',
    items: [
      { icon: 'users', title: 'Gắn kết phòng ban', description: 'Trộn đội giữa các phòng ban để mọi người quen nhau hơn.' },
      { icon: 'target', title: 'Tinh thần đồng đội', description: 'Thử thách chỉ hoàn thành được khi cả đội phối hợp.' },
      { icon: 'trophy', title: 'Thi đua, khen thưởng', description: 'Bảng điểm, cúp và quà trao ngay tại chương trình hoặc gala tối.' },
      { icon: 'sparkles', title: 'Truyền tải thông điệp công ty', description: 'Lồng giá trị cốt lõi, khẩu hiệu năm vào tên đội và trò chơi.' },
      { icon: 'sun', title: 'Thư giãn sau thời gian bận rộn', description: 'Nhịp chơi nhẹ, nhiều tiếng cười, không nặng thành tích.' },
      { icon: 'shield', title: 'An toàn cho mọi lứa tuổi', description: 'Trò chơi chia mức vận động; người không chơi nhiều vẫn có vai trò.' },
    ],
  },
  programs: {
    eyebrow: 'Hình thức tổ chức',
    title: 'Chọn hình thức hợp với đoàn',
    description: 'Có thể tổ chức riêng nửa ngày gần công ty, hoặc lồng vào chuyến du lịch, hội nghị.',
    priceNote: 'Báo giá theo số khách, địa điểm và hạng mục (MC, âm thanh, dụng cụ, quay chụp).',
    items: [
      {
        id: 'bai-bien',
        tag: 'Hình thức mẫu',
        title: 'Team building bãi biển',
        duration: 'Nửa ngày',
        groupSize: 'Đoàn 30 – 300 khách',
        description:
          'Trò chơi vận động theo đội trên cát: kéo co, tiếp sức, xây biểu tượng đội. Hợp Cát Bà, Đồ Sơn, Hạ Long, Sầm Sơn, Nha Trang, Phú Quốc.',
        image: { src: `${TB}/cong-cau-vong-chan-nui.webp`, alt: 'Cổng hơi cầu vồng dựng trên bãi biển dưới chân núi đá' },
        highlights: ['MC, quản trò, âm thanh', 'Áo đội, cờ đội theo màu', 'Nước uống, y tế tại chỗ'],
        cta: { label: 'Nhận kịch bản mẫu', href: '#tu-van' },
      },
      {
        id: 'san-co-resort',
        tag: 'Hình thức mẫu',
        title: 'Team building sân cỏ – resort',
        duration: 'Nửa ngày',
        groupSize: 'Đoàn 30 – 300 khách',
        description:
          'Trò chơi theo trạm, mỗi trạm một thử thách: nhảy bao bố, vượt chướng ngại, giải mật thư. Hợp khuôn viên resort, sân vận động, công viên.',
        image: { src: `${HS}/doanh-nghiep-1.webp`, alt: 'Các đội thi nhảy bao bố trên sân cỏ' },
        highlights: ['Trò chơi theo trạm', 'Giải mật thư theo đội', 'Phương án dự phòng khi mưa'],
        cta: { label: 'Nhận kịch bản mẫu', href: '#tu-van' },
      },
      {
        id: 'trong-nha',
        tag: 'Hình thức mẫu',
        title: 'Team building trong nhà',
        duration: '2 – 3 giờ',
        groupSize: 'Đoàn 20 – 200 khách',
        description:
          'Khi trời mưa hoặc lồng vào hội nghị: trò chơi tư duy, thử thách sáng tạo, dựng mô hình theo đội ngay trong hội trường.',
        image: { src: `${HS}/doi-tac-1.webp`, alt: 'Hội trường có sân khấu và đông người tham dự' },
        highlights: ['Không phụ thuộc thời tiết', 'Ghép được vào hội nghị', 'Trò chơi tư duy, sáng tạo'],
        cta: { label: 'Nhận kịch bản mẫu', href: '#tu-van' },
      },
      {
        id: 'ket-hop-gala',
        tag: 'Hình thức mẫu',
        title: 'Team building + Gala dinner',
        duration: '1 ngày',
        groupSize: 'Đoàn 50 – 300 khách',
        description: 'Ban ngày chơi theo đội, tối trao giải tại gala dinner có MC, ca nhạc và chương trình theo chủ đề công ty.',
        image: { src: '/images/su-kien/phao-hoa-dem-tren-du-thuyen.webp', alt: 'Đoàn doanh nghiệp xem pháo hoa trên boong du thuyền trong đêm tiệc' },
        highlights: ['Trao giải tại gala', 'Sân khấu, âm thanh, ánh sáng', 'Chủ đề theo năm của công ty'],
        cta: { label: 'Nhận kịch bản mẫu', href: '#tu-van' },
      },
    ],
  },
  gallery: {
    eyebrow: 'Ảnh thực tế',
    title: 'Khoảnh khắc từ các buổi team building',
    description: 'Ảnh do Minh Việt Travel chụp trong các chương trình đã tổ chức: trò chơi theo đội, xếp hình flycam, cổng hơi và ảnh đoàn.',
    images: [
      // Ảnh gửi 06/12/2026 (chỉ ảnh, đã bỏ ảnh lộ rõ tên/logo khách hàng)
      { src: `${TB}/vuot-chuong-ngai-cong-hoi.webp`, alt: 'Vượt chướng ngại vật cổng hơi trên bãi cát' },
      { src: `${TB}/bong-khong-lo-bai-bien.webp`, alt: 'Các đội đỡ bóng khổng lồ trên bãi biển' },
      { src: `${TB}/flycam-leo-tuong-hoi.webp`, alt: 'Ảnh flycam người chơi leo tường hơi trên bãi cát' },
      { src: `${TB}/khoi-dong-bai-bien.webp`, alt: 'Cả đoàn giơ tay khởi động trên bãi biển hàng dừa' },
      { src: `${TB}/san-choi-cong-hoi.webp`, alt: 'Sân chơi cổng hơi cầu vồng và chướng ngại vật dựng sẵn trên bãi biển' },
      { src: `${TB}/flycam-cong-cau-vong.webp`, alt: 'Ảnh flycam ba đội xếp vòng tròn trước cổng hơi cầu vồng trên bãi cát' },
      { src: `${TB}/anh-doan-bai-bien-cat-ba.webp`, alt: 'Ảnh đoàn đông người trên bãi biển, phía sau là cổng hơi và núi đá' },
      { src: `${HS}/hero.webp`, alt: 'Các đội thi chạy tiếp sức trên bãi biển' },
      { src: `${HS}/doanh-nghiep-2.webp`, alt: 'Hai hàng cổ vũ đồng đội chạy về đích trên sân cỏ' },
      { src: `${TB}/flycam-xep-hinh-san-co.webp`, alt: 'Ảnh flycam các đội xếp hình trên sân cỏ rộng' },
      { src: `${TB}/flycam-vong-tron-bai-bien.webp`, alt: 'Ảnh flycam các đội ngồi thành vòng tròn trên bãi biển' },
      { src: `${TB}/cong-cau-vong-bai-bien.webp`, alt: 'Cổng hơi cầu vồng và sân chơi dựng sẵn trên bãi biển' },
      { src: `${HS}/cam-ket-2.webp`, alt: 'Cả đoàn tung khăn hò reo sau phần thi' },
      { src: `${TB}/flycam-xep-chu-bai-bien.webp`, alt: 'Ảnh flycam các đội xếp chữ trên bãi biển' },
      { src: `${TB}/flycam-xep-hinh-bai-cat.webp`, alt: 'Ảnh flycam các đội xếp hình trên bãi cát cạnh bờ biển' },
      { src: `${HS}/doanh-nghiep-3.webp`, alt: 'Các đội cổ vũ nhau trong phần thi' },
      { src: `${TB}/flycam-xep-chu-ven-bien.webp`, alt: 'Ảnh flycam đoàn xếp chữ dưới cổng hơi ven biển' },
      { src: `${TB}/flycam-xep-chu-bai-tam.webp`, alt: 'Ảnh flycam đoàn xếp chữ trên bãi tắm' },
      { src: `${TB}/flycam-xep-chu-quang-truong.webp`, alt: 'Ảnh flycam đoàn xếp chữ trên quảng trường cạnh sân khấu' },
    ],
  },
  videos: {
    enabled: true,
    eyebrow: 'Video thực tế',
    title: 'Xem không khí một buổi team building',
    description: 'Quay tại chương trình Minh Việt Travel đã tổ chức ở Cát Bà.',
    clips: [
      {
        youtubeUrl: 'https://youtu.be/moimih577_U',
        clipTitle: 'Tour du lịch kết hợp team building tại Cát Bà',
        description: 'Khởi động ngoài trời, chơi theo đội và khoảnh khắc cả đoàn bên nhau.',
        cover: { src: `${TB}/video-cat-ba-khoi-dong.webp`, alt: 'Các đội áo vàng và áo xanh khởi động trước trò chơi' },
      },
    ],
  },
  process: {
    eyebrow: 'Cách làm việc',
    title: 'Chuẩn bị kỹ để ngày chơi trọn vẹn',
    steps: [
      { title: 'Hiểu mục tiêu và thành phần đoàn', description: 'Số người, độ tuổi, tỷ lệ nam nữ, điều doanh nghiệp muốn đạt.' },
      { title: 'Đề xuất kịch bản và địa điểm', description: 'Kịch bản trò chơi, thời lượng, phương án dự phòng khi mưa.' },
      { title: 'Chuẩn bị dụng cụ và nhân sự', description: 'MC, quản trò, âm thanh, áo đội, cờ, cúp, quà và nước uống.' },
      { title: 'Tổ chức và ghi hình', description: 'Điều phối theo kịch bản, quay chụp lại các khoảnh khắc.' },
      { title: 'Tổng kết, gửi ảnh', description: 'Trao giải, gửi ảnh và ghi nhận góp ý sau chương trình.' },
    ],
  },
  related: {
    eyebrow: 'Dịch vụ liên quan',
    title: 'Thường đi cùng team building',
    items: [
      {
        title: 'MICE & Sự kiện',
        description: 'Hội nghị, hội thảo, gala, chương trình khen thưởng quy mô lớn.',
        image: { src: `${HS}/doi-tac-1.webp`, alt: 'Sân khấu sự kiện doanh nghiệp' },
        link: { label: 'Xem MICE & Sự kiện', href: '/mice' },
      },
      {
        title: 'Tour doanh nghiệp',
        description: 'Du lịch công ty, khen thưởng, hội nghị khách hàng.',
        image: { src: '/images/thuc-te/doan-nhat-ban-kyoto.webp', alt: 'Đoàn doanh nghiệp tại Kyoto, Nhật Bản' },
        link: { label: 'Xem tour doanh nghiệp', href: '/tour-doanh-nghiep' },
      },
      {
        title: 'Khám phá Hải Phòng',
        description: 'Cát Bà, Đồ Sơn, vịnh Lan Hạ: gần, đẹp, hợp đoàn đông.',
        image: { src: '/images/hai-phong/vinh-lan-ha.webp', alt: 'Vịnh Lan Hạ, Hải Phòng' },
        link: { label: 'Xem chuyên đề Hải Phòng', href: '/kham-pha-hai-phong' },
      },
    ],
  },
  faq: {
    eyebrow: 'Hỏi đáp',
    title: 'Câu hỏi thường gặp về team building',
    items: [
      {
        question: 'Có bắt buộc kết hợp với tour du lịch không?',
        answer: 'Không. Có thể tổ chức riêng nửa ngày gần công ty, hoặc lồng vào chuyến du lịch, hội nghị.',
      },
      {
        question: 'Đoàn có nhiều người lớn tuổi thì sao?',
        answer:
          'Kịch bản chia mức vận động. Người không muốn chơi nhiều có thể làm cổ động viên, trọng tài hoặc giải mật thư cho đội.',
      },
      {
        question: 'Trời mưa thì xử lý thế nào?',
        answer: 'Kịch bản luôn có phương án trong nhà hoặc đổi giờ, thống nhất trước với doanh nghiệp.',
      },
      {
        question: 'Có làm áo, băng rôn theo logo công ty không?',
        answer: 'Có thể chuẩn bị áo đội, băng rôn, cờ đội, cúp và quà theo nhận diện của doanh nghiệp.',
      },
    ],
  },
  consult: {
    eyebrow: 'Nhận tư vấn',
    title: 'Gửi yêu cầu team building',
    description: 'Cho Minh Việt biết số người, thời gian và nơi dự định tổ chức. Chuyên viên sẽ gọi lại và gửi kịch bản kèm báo giá.',
    defaultTab: 'organization',
    serviceOptions: [
      { value: 'team-building-bai-bien', label: 'Team building bãi biển' },
      { value: 'team-building-resort', label: 'Team building sân cỏ / resort' },
      { value: 'team-building-trong-nha', label: 'Team building trong nhà' },
      { value: 'team-building-gala', label: 'Team building + Gala dinner' },
      { value: 'khac', label: 'Nhu cầu khác' },
    ],
  },
}
