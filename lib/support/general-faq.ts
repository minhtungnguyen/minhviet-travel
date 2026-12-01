import type { ServiceFaqGroup } from '@/lib/service-page/contact'

/**
 * Hỏi đáp chung on /hoi-dap: the copy shipped in code, shown until Admin →
 * Hỏi đáp → "Hỏi đáp chung" has published rows (and what its "Nạp nội
 * dung hiện có vào CMS" button imports).
 *
 * Brief mục 12: only processes and facts Minh Việt has already confirmed
 * (hotline, Zalo, office address, the consultation form's next steps,
 * "20 – 300 khách mỗi đoàn", "Điều hành 24/7", the two partner booking
 * sites). Nothing about prices, deposits, cancellation or refunds: those
 * belong to the official payment guide / terms once Minh Việt approves them.
 */
export const generalFaqGroups: ServiceFaqGroup[] = [
  {
    id: 'lien-he-tu-van',
    title: 'Liên hệ & tư vấn',
    items: [
      {
        id: 'lien-he-cach-nao',
        question: 'Tôi liên hệ Minh Việt Travel bằng cách nào?',
        answer:
          'Bạn gọi hotline 0934 368 132, nhắn Zalo tư vấn, hoặc gửi biểu mẫu tư vấn ở trang chủ và trang Liên hệ. Bạn cũng có thể đến văn phòng tại Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Gia Viên, Hải Phòng.',
      },
      {
        id: 'sau-khi-gui-form',
        question: 'Gửi biểu mẫu tư vấn xong thì điều gì diễn ra tiếp theo?',
        answer:
          'Chuyên viên Minh Việt sẽ gọi hoặc nhắn Zalo theo số bạn để lại để hỏi thêm về số khách, thời gian và ngân sách, sau đó gửi phương án và báo giá qua email hoặc Zalo.',
      },
      {
        id: 'ngoai-gio',
        question: 'Trong chuyến đi có việc gấp ngoài giờ hành chính thì liên hệ ai?',
        answer:
          'Đội điều hành của Minh Việt làm việc 24/7. Bạn gọi hotline 0934 368 132 hoặc liên hệ hướng dẫn viên đi cùng đoàn.',
      },
    ],
  },
  {
    id: 'dich-vu',
    title: 'Dịch vụ của Minh Việt',
    items: [
      {
        id: 'quy-mo-doan',
        question: 'Minh Việt tổ chức đoàn khoảng bao nhiêu khách?',
        answer:
          'Minh Việt thường tổ chức đoàn từ 20 đến 300 khách cho doanh nghiệp, tổ chức và hội nhóm. Đoàn ít hoặc đông hơn, bạn gửi yêu cầu để chuyên viên tư vấn phương án phù hợp.',
      },
      {
        id: 'tour-ghep-tour-thiet-ke',
        question: 'Tour ghép và tour thiết kế khác nhau thế nào?',
        answer:
          'Tour ghép có lịch trình và ngày khởi hành định sẵn, bạn đi cùng các khách khác. Tour thiết kế là chương trình riêng cho đoàn của bạn: điểm đến, thời gian, khách sạn và hoạt động được lên theo nhu cầu.',
      },
      {
        id: 've-may-bay',
        question: 'Tôi mua vé máy bay ở đâu?',
        answer:
          'Bạn tìm chuyến và đặt vé trên minhvietbooking.com, trang đặt vé của Phòng vé Minh Việt. Cần đặt hộ hoặc đặt vé đoàn, bạn gọi hotline 0934 368 132.',
      },
      {
        id: 've-vui-choi',
        question: 'Tôi mua vé khu vui chơi (Sun World, VinWonders...) ở đâu?',
        answer:
          'Vé các khu vui chơi được bán trên vevuichoi.vn. Trang Vé vui chơi trên website này giới thiệu các khu và dẫn bạn sang đúng trang đặt vé.',
      },
    ],
  },
]
