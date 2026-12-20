import type { AudiencePageContent } from '@/lib/audience-tours/audience-page-content'

const TT = '/images/thuc-te'
const TB = '/images/team-building'
const HP = '/images/hai-phong'
const HS = '/images/ho-so-nang-luc'

/**
 * /tour-hoc-sinh-sinh-vien — tour trải nghiệm, hướng nghiệp cho học sinh,
 * sinh viên (owner 20/12/2026: thuộc nhóm "Tour đoàn thiết kế riêng").
 * Chưa có file chương trình mẫu từ Minh Việt: các khung dưới đây là gợi ý,
 * thông báo "nội dung mẫu" bật sẵn. Không giá, không số liệu chưa xác nhận.
 */
export const tourHocSinhSinhVienSeed: AudiencePageContent = {
  seo: {
    title: 'Tour trải nghiệm, hướng nghiệp cho học sinh, sinh viên | Minh Việt Travel',
    description:
      'Tour đoàn trường thiết kế riêng: tham quan doanh nghiệp, trải nghiệm nghề, dã ngoại kỹ năng. Ngày đi theo kế hoạch của nhà trường, báo giá riêng cho từng đoàn.',
  },
  hero: {
    eyebrow: 'Tour học sinh, sinh viên',
    title: 'Mỗi chuyến đi,',
    accent: 'thêm một bài học ngoài lớp học',
    description:
      'Minh Việt Travel thiết kế chuyến đi riêng cho đoàn trường theo cấp học: khám phá, trải nghiệm, tìm hiểu nghề, kết hợp hoạt động tập thể. Ngày đi, số ngày và nội dung theo kế hoạch của nhà trường.',
    images: [
      { src: `${TT}/hop-van-phong.webp`, alt: 'Buổi giới thiệu tại văn phòng doanh nghiệp' },
      { src: `${TB}/khoi-dong-bai-bien.webp`, alt: 'Đoàn khởi động hoạt động tập thể trên bãi biển' },
      { src: `${HP}/ga-hai-phong.webp`, alt: 'Ga Hải Phòng' },
    ],
    primaryCta: { label: 'Gửi kế hoạch của trường', href: '#tu-van' },
    secondaryCta: { label: 'Xem khung chương trình', href: '#chuong-trinh' },
    chips: ['Ngày đi theo lịch của trường', 'Chương trình theo khối lớp', 'Điều hành 24/7'],
  },
  notice: {
    show: true,
    text: 'Các chương trình dưới đây là khung mẫu để nhà trường tham khảo, chương trình chi tiết đang được Minh Việt Travel cập nhật. Lịch trình và báo giá thực tế lập riêng cho từng đoàn.',
  },
  needs: {
    eyebrow: 'Nhà trường quan tâm',
    title: 'Điều thầy cô và phụ huynh cần yên tâm',
    description: 'Hãy cho Minh Việt biết khối lớp, số học sinh, mục tiêu của chuyến đi và khoảng thời gian dự kiến.',
    items: [
      { icon: 'shield', title: 'An toàn là trên hết', description: 'Phương án đưa đón, giám sát, điểm danh và đầu mối liên lạc được thống nhất với nhà trường trước chuyến đi.' },
      { icon: 'target', title: 'Đúng mục tiêu giáo dục', description: 'Nội dung theo chủ đề trường đặt ra: hướng nghiệp, kỹ năng sống, lịch sử, địa lý, khoa học.' },
      { icon: 'briefcase', title: 'Tìm hiểu nghề theo lứa tuổi', description: 'Tiểu học làm quen với thế giới xung quanh; THCS khám phá nghề; THPT, sinh viên tìm hiểu ngành và môi trường làm việc.' },
      { icon: 'users', title: 'Hoạt động tập thể', description: 'Trò chơi kỹ năng, làm việc nhóm, có thể kết hợp team building cho học sinh.' },
      { icon: 'utensils', title: 'Bữa ăn và nghỉ ngơi hợp lý', description: 'Thực đơn hợp lứa tuổi, giờ nghỉ đủ, lịch trình không quá dày.' },
      { icon: 'calendar', title: 'Theo lịch của nhà trường', description: 'Không có ngày khởi hành cố định: chọn ngày theo kế hoạch năm học, tránh lịch thi.' },
    ],
  },
  programs: {
    eyebrow: 'Khung chương trình',
    title: 'Gợi ý chuyến đi cho đoàn trường',
    description: 'Khung tham khảo, điều chỉnh theo khối lớp, số học sinh, thời lượng và địa điểm nhà trường mong muốn.',
    priceNote: 'Báo giá theo số học sinh, giáo viên đi kèm, ngày đi và nội dung chương trình.',
    items: [
      {
        id: 'huong-nghiep-doanh-nghiep',
        tag: 'Chương trình mẫu',
        title: 'Hướng nghiệp: một ngày tìm hiểu nghề',
        duration: '1 ngày',
        groupSize: 'Đoàn trường',
        description: 'Dành cho THPT, sinh viên: tìm hiểu một ngành nghề, môi trường làm việc và kỹ năng cần có. Điểm tham quan phụ thuộc sự đồng ý tiếp đón của đơn vị.',
        image: { src: `${TT}/giam-doc-thuy-anh-team-kcn.webp`, alt: 'Đoàn tham quan khu công nghiệp' },
        highlights: ['Theo ngành nhà trường quan tâm', 'Phần hỏi đáp, giao lưu', 'Thời lượng 1 ngày'],
        cta: { label: 'Nhận chương trình chi tiết', href: '#tu-van' },
      },
      {
        id: 'trai-nghiem-ky-nang',
        tag: 'Chương trình mẫu',
        title: 'Dã ngoại kỹ năng sống',
        duration: '1 – 2 ngày',
        groupSize: 'Đoàn trường',
        description: 'Hoạt động làm việc nhóm, trò chơi vận động ngoài trời và bài học kỹ năng, phù hợp khu sinh thái hoặc bãi biển gần.',
        image: { src: `${TB}/cong-start-san-co.webp`, alt: 'Đoàn học sinh tại sân chơi ngoài trời' },
        highlights: ['Trò chơi làm việc nhóm', 'Phù hợp nhiều cấp học', 'Thời lượng 1 – 2 ngày'],
        cta: { label: 'Nhận chương trình chi tiết', href: '#tu-van' },
      },
      {
        id: 'hanh-trinh-hai-phong',
        tag: 'Chương trình mẫu',
        title: 'Tìm hiểu thành phố Hải Phòng',
        duration: '1 ngày',
        groupSize: 'Đoàn trường',
        description: 'Những công trình gắn với lịch sử thành phố, bến cảng, di tích, kết hợp bài học địa phương cho học sinh.',
        image: { src: `${HP}/buu-dien-hai-phong.webp`, alt: 'Bưu điện Hải Phòng' },
        highlights: ['Gắn với bài học địa phương', 'Lộ trình ngắn, ít di chuyển', 'Hướng dẫn viên thuyết minh'],
        cta: { label: 'Nhận chương trình chi tiết', href: '#tu-van' },
      },
    ],
  },
  gallery: {
    eyebrow: 'Ảnh thực tế',
    title: 'Những đoàn Minh Việt Travel đã tổ chức',
    description: 'Ảnh hoạt động đoàn do Minh Việt Travel chụp. Ảnh đoàn học sinh, sinh viên sẽ được cập nhật.',
    images: [
      { src: `${TB}/flycam-xep-chu-bai-bien.webp`, alt: 'Đoàn xếp chữ trên bãi biển nhìn từ flycam' },
      { src: `${TB}/vuot-chuong-ngai-cong-hoi.webp`, alt: 'Trò chơi vượt chướng ngại vật' },
      { src: `${HS}/tuyen-diem-2.webp`, alt: 'Đoàn khách tại điểm tham quan' },
    ],
  },
  process: {
    eyebrow: 'Cách làm việc',
    title: 'Bốn bước cùng nhà trường',
    steps: [
      { title: 'Nhà trường gửi kế hoạch', description: 'Khối lớp, số học sinh, mục tiêu chuyến đi, thời gian dự kiến.' },
      { title: 'Nhận chương trình và báo giá', description: 'Một hoặc hai phương án, báo giá theo học sinh và giáo viên đi kèm.' },
      { title: 'Thống nhất và khảo sát', description: 'Chỉnh nội dung, chốt điểm đến, phương án an toàn và danh sách đoàn.' },
      { title: 'Lên đường', description: 'Người phụ trách theo đoàn và hotline hỗ trợ suốt chuyến.' },
    ],
  },
  related: {
    eyebrow: 'Có thể bạn quan tâm',
    title: 'Lựa chọn khác cho đoàn',
    items: [
      {
        title: 'Team Building',
        description: 'Trò chơi tập thể trên bãi biển, sân cỏ, trong nhà.',
        image: { src: `${TB}/cong-cau-vong-bai-bien.webp`, alt: 'Cổng cầu vồng team building trên bãi biển' },
        link: { label: 'Xem Team Building', href: '/team-building' },
      },
      {
        title: 'Tour thiết kế trọn gói',
        description: 'Lịch trình riêng cho mọi loại đoàn, ngày đi theo ý đoàn.',
        image: { src: `${TB}/flycam-vong-tron-bai-bien.webp`, alt: 'Đoàn khách trên bãi biển' },
        link: { label: 'Xem tour thiết kế', href: '/tour-thiet-ke' },
      },
      {
        title: 'Khám phá Hải Phòng',
        description: 'Gợi ý hành trình 1 ngày, 2N1Đ quanh thành phố Cảng.',
        image: { src: `${HP}/vinh-lan-ha.webp`, alt: 'Vịnh Lan Hạ, Cát Bà' },
        link: { label: 'Xem Hải Phòng', href: '/kham-pha-hai-phong' },
      },
    ],
  },
  faq: {
    eyebrow: 'Hỏi đáp',
    title: 'Nhà trường hay hỏi',
    items: [
      {
        question: 'Tour học sinh có lịch khởi hành cố định không?',
        answer: 'Không. Đây là tour đoàn thiết kế riêng: ngày đi, số ngày và nội dung theo kế hoạch của nhà trường.',
      },
      {
        question: 'Có bảo hiểm cho học sinh không?',
        answer: 'Minh Việt Travel là đại lý bảo hiểm du lịch. Phạm vi bảo hiểm cho đoàn được thống nhất trong báo giá và hợp đồng.',
      },
      {
        question: 'Có chọn được doanh nghiệp, ngành nghề để tham quan không?',
        answer: 'Nhà trường gửi ngành nghề mong muốn, Minh Việt Travel liên hệ và đề xuất điểm tham quan phù hợp, tùy sự đồng ý của doanh nghiệp.',
      },
    ],
  },
  consult: {
    eyebrow: 'Nhận tư vấn',
    title: 'Gửi kế hoạch chuyến đi của nhà trường',
    description: 'Để lại tên trường, khối lớp, số học sinh và thời gian dự kiến. Chuyên viên sẽ gọi lại và gửi chương trình gợi ý.',
    defaultTab: 'organization',
    serviceOptions: [
      { value: 'huong-nghiep', label: 'Tour trải nghiệm, hướng nghiệp' },
      { value: 'ky-nang-song', label: 'Dã ngoại kỹ năng sống' },
      { value: 'tham-quan-hoc-tap', label: 'Tham quan học tập' },
      { value: 'khac', label: 'Nhu cầu khác' },
    ],
  },
}
