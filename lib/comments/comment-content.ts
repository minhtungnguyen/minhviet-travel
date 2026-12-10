import { z } from 'zod'

/**
 * Brief mục 19: chữ của khu Hỏi đáp / Bình luận và nút Chia sẻ trên trang
 * chi tiết tour và bài viết. Edited in Admin → Nội dung trang →
 * "Bình luận & Chia sẻ". Not a page of its own: the path is only used for
 * the "Xem trang" link.
 *
 * Copy rules: no sample comments or reviews, never promise a reply time
 * the team cannot keep, ask visitors not to post personal data in the
 * public text. Email + phone are required in their own private fields.
 */

const text = (max = 300) => z.string().trim().min(1).max(max)

export const commentContentSchema = z.object({
  settings: z.object({
    /** Khu Hỏi đáp & Trải nghiệm trên trang chi tiết tour (tour mẫu + tour ghép). */
    showOnTours: z.boolean(),
    /** Khu Bình luận cuối mỗi bài viết Tin tức. */
    showOnArticles: z.boolean(),
    /** Nút Chia sẻ trên trang tour và bài viết. */
    showShare: z.boolean(),
    /**
     * Từ/cụm từ hay gặp trong spam (mỗi dòng một mục, không phân biệt hoa
     * thường). Bài có chứa sẽ vào mục Spam để kiểm tra, không hiện lên web.
     */
    blockedWords: z.array(z.string().trim().min(2).max(60)).max(200),
  }),
  tour: z.object({
    title: text(120),
    intro: text(400),
    questionTab: text(40),
    experienceTab: text(40),
    questionEmpty: text(200),
    experienceEmpty: text(200),
    /** Giải thích nhãn "Đã tham gia tour". */
    experienceNote: text(300),
  }),
  article: z.object({
    title: text(120),
    intro: text(400),
    empty: text(200),
  }),
  form: z.object({
    nameLabel: text(40),
    /**
     * Email + SĐT bắt buộc (chủ web, 07/12/2026). Tên khóa mới (không dùng
     * lại emailLabel/emailHint/privacyNote cũ) để chữ cũ "Email (không bắt
     * buộc)" đã lưu trong CMS không thể đè lên form mới.
     */
    contactEmailLabel: text(60),
    contactEmailPlaceholder: text(80),
    contactPhoneLabel: text(60),
    contactPhonePlaceholder: text(80),
    /** Dòng chú thích dưới hai ô Email/SĐT: không hiện công khai, dùng để làm gì. */
    contactHint: text(300),
    bodyLabel: text(60),
    questionPlaceholder: text(200),
    experiencePlaceholder: text(200),
    commentPlaceholder: text(200),
    /** Nhắc không ghi SĐT, email, giấy tờ vào nội dung (nội dung sẽ hiện công khai). */
    bodyPrivacyNote: text(300),
    submitLabel: text(40),
    /** Hiện sau khi gửi: bài chờ duyệt. */
    pendingMessage: text(300),
  }),
  labels: z.object({
    staffReply: text(60),
    verifiedBooking: text(60),
    question: text(30),
    experience: text(30),
  }),
  share: z.object({
    buttonLabel: text(30),
    menuTitle: text(60),
    copyLabel: text(40),
    copiedMessage: text(80),
    /** Hiện sau khi bấm Facebook/Messenger: tiêu đề + tóm tắt + liên kết đã được sao chép sẵn. */
    postCopiedHint: text(200),
    /** Ô hướng dẫn sau khi bấm Zalo (Zalo không còn trang chia sẻ trên web). */
    zaloGuideTitle: text(80),
    /** Máy tính: cách dán liên kết vào Zalo PC / Zalo Web. */
    zaloGuideDesktop: text(300),
    /** Điện thoại không có bảng chia sẻ (vd. mở web trong Zalo/Facebook): cách dán vào Zalo. */
    zaloGuidePhone: text(300),
    zaloWebLabel: text(30),
    /** Điện thoại: hiện khi bảng chia sẻ của máy mở ra từ nút Zalo. */
    zaloSheetHint: text(220),
    /** Ô mở bảng chia sẻ của điện thoại (khi trình duyệt có). */
    moreAppsLabel: text(30),
    qrLabel: text(30),
    qrHint: text(160),
    closeLabel: text(20),
  }),
})

export type CommentContent = z.infer<typeof commentContentSchema>

export const COMMENT_CMS_KEY = 'binh-luan-chia-se'

export const commentSectionLabels: Record<keyof CommentContent, string> = {
  settings: 'Bật/tắt và từ khóa spam',
  tour: 'Khu Hỏi đáp & Trải nghiệm trên trang tour',
  article: 'Khu Bình luận cuối bài viết',
  form: 'Ô nhập và thông báo sau khi gửi',
  labels: 'Nhãn hiển thị',
  share: 'Nút Chia sẻ',
}

export const commentContentSeed: CommentContent = {
  settings: {
    showOnTours: true,
    showOnArticles: true,
    showShare: true,
    blockedWords: ['casino', 'cá cược', 'nhà cái', 'cho vay', 'vay tiền nhanh', 'bitcoin', 'forex', 'viagra', 'xxx'],
  },
  tour: {
    title: 'Hỏi đáp và trải nghiệm',
    intro: 'Bạn muốn hỏi thêm về lịch trình, giá hay giấy tờ? Đặt câu hỏi ở đây, chuyên viên Minh Việt Travel sẽ trả lời ngay bên dưới. Đã đi tour này, bạn có thể kể lại trải nghiệm cho người sau.',
    questionTab: 'Hỏi đáp',
    experienceTab: 'Trải nghiệm',
    questionEmpty: 'Chưa có câu hỏi nào. Bạn có thể là người hỏi đầu tiên.',
    experienceEmpty: 'Chưa có chia sẻ trải nghiệm nào cho tour này.',
    experienceNote: 'Nhãn "Đã tham gia tour" chỉ gắn khi Minh Việt Travel đối chiếu được booking của khách.',
  },
  article: {
    title: 'Bình luận',
    intro: 'Góp ý, bổ sung kinh nghiệm hoặc đặt câu hỏi về bài viết. Bình luận hiện sau khi được duyệt.',
    empty: 'Chưa có bình luận nào cho bài viết này.',
  },
  form: {
    nameLabel: 'Tên hiển thị',
    contactEmailLabel: 'Email',
    contactEmailPlaceholder: 'ten@gmail.com',
    contactPhoneLabel: 'Số điện thoại',
    contactPhonePlaceholder: '0912 345 678',
    contactHint: 'Email và số điện thoại không hiện công khai, chỉ để Minh Việt Travel xác minh người gửi và liên hệ riêng khi cần.',
    bodyLabel: 'Nội dung',
    questionPlaceholder: 'Ví dụ: Tour có phù hợp với người lớn tuổi không?',
    experiencePlaceholder: 'Chuyến đi của bạn thế nào: lịch trình, hướng dẫn viên, khách sạn, bữa ăn…',
    commentPlaceholder: 'Viết bình luận của bạn…',
    bodyPrivacyNote: 'Nội dung sẽ hiện công khai sau khi duyệt, nên bạn không cần ghi lại số điện thoại, email hay số CCCD/hộ chiếu vào đây (đã có ô riêng ở trên). Cần tư vấn ngay, bạn gọi hotline hoặc nhắn Zalo.',
    submitLabel: 'Gửi',
    pendingMessage: 'Cảm ơn bạn. Nội dung đã được gửi và sẽ hiện lên sau khi Minh Việt Travel duyệt.',
  },
  labels: {
    staffReply: 'Minh Việt Travel trả lời',
    verifiedBooking: 'Đã tham gia tour',
    question: 'Câu hỏi',
    experience: 'Trải nghiệm',
  },
  share: {
    buttonLabel: 'Chia sẻ',
    menuTitle: 'Chia sẻ trang này',
    copyLabel: 'Sao chép liên kết',
    copiedMessage: 'Đã sao chép liên kết',
    postCopiedHint: 'Đã sao chép tiêu đề, tóm tắt và liên kết. Nếu ô nội dung còn trống, bạn dán vào (Ctrl+V, hoặc giữ ngón tay > Dán) rồi đăng.',
    zaloGuideTitle: 'Đã sao chép nội dung để gửi qua Zalo',
    zaloGuideDesktop: 'Mở Zalo trên máy tính hoặc Zalo Web, chọn người hoặc nhóm muốn gửi, bấm vào ô nhập tin nhắn, nhấn Ctrl+V (trên Mac là Cmd+V) rồi Enter.',
    zaloGuidePhone: 'Mở ứng dụng Zalo, chọn người hoặc nhóm muốn gửi, giữ ngón tay vào ô nhập tin nhắn, chọn Dán rồi bấm Gửi.',
    zaloWebLabel: 'Mở Zalo Web',
    zaloSheetHint: 'Chọn Zalo trong bảng chia sẻ. Nếu ô nội dung trong Zalo còn trống, giữ ngón tay vào ô và chọn Dán: tiêu đề, tóm tắt và liên kết đã được sao chép sẵn.',
    moreAppsLabel: 'Ứng dụng khác',
    qrLabel: 'Mã QR',
    qrHint: 'Quét bằng camera điện thoại hoặc Zalo để mở trang này.',
    closeLabel: 'Đóng',
  },
}
