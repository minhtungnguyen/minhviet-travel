import type { PipelineDefinition } from '@/lib/pipelines/types'

/**
 * The four business pipelines of Minh Việt Travel (design: BAO-CAO-PIPELINE-HOC-TU-MIVIGO.md §5.2).
 * Status keys are the real values stored in each table, so nothing here
 * needs a migration. "next" and "guide" texts are the defaults; Admin →
 * Nội dung trang → "Hướng dẫn quy trình (Admin)" overrides them.
 *
 * Review rules agreed with the owner 14/12/2026 (company still small):
 *  - a submitted item waits at most 1 working day for review;
 *  - Biên tập viên and Quản trị viên review articles;
 *  - nobody approves an article they created, except Quản trị viên
 *    (SUPER_ADMIN / ADMIN, who are also the company's top leaders).
 */

export const CONTENT_PIPELINE: PipelineDefinition = {
  key: 'noi-dung',
  label: 'Quy trình bài viết',
  mainPath: ['DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED'],
  steps: [
    {
      key: 'DRAFT',
      label: 'Nháp',
      tone: 'slate',
      holder: 'Người viết',
      holderIsCreator: true,
      next: 'Viết xong, kiểm tra theo hướng dẫn rồi bấm “Lưu và gửi duyệt”.',
      guide: [
        'Tiêu đề rõ ràng, dưới 70 ký tự, có tên điểm đến hoặc dịch vụ.',
        'Có ảnh bìa ngang và ít nhất một chuyên mục.',
        'Có giá, lịch khởi hành hoặc cách đặt nếu bài nói về sản phẩm.',
        'Có link đặt tour hoặc nút tư vấn ở cuối bài.',
        'Không ghi tên hay giá của nhà cung cấp.',
      ],
    },
    {
      key: 'IN_REVIEW',
      label: 'Chờ duyệt',
      tone: 'amber',
      holder: 'Biên tập viên hoặc Quản trị viên',
      next: 'Người duyệt đọc lại: đạt thì “Duyệt và đăng”, chưa đạt thì “Trả lại người viết” kèm lý do.',
      guide: [
        'Đối chiếu giá, ngày, tên điểm đến với nguồn.',
        'Kiểm tra chính tả, ảnh có đúng nội dung và không bị mờ.',
        'Trả lại thì ghi lý do cụ thể để người viết sửa được ngay.',
        'Không tự duyệt bài của chính mình (trừ Quản trị viên).',
      ],
      dueWorkingDays: 1,
    },
    {
      key: 'APPROVED',
      label: 'Đã duyệt',
      tone: 'sky',
      holder: 'Người có quyền đăng bài',
      next: 'Chọn ngày đăng (hoặc để trống) rồi bấm đăng.',
      guide: ['Chọn ngày trong tương lai nếu muốn hẹn giờ đăng.'],
      dueWorkingDays: 1,
    },
    {
      key: 'SCHEDULED',
      label: 'Hẹn giờ đăng',
      tone: 'violet',
      holder: 'Hệ thống',
      next: 'Bài tự hiện trên website vào giờ đã hẹn.',
      guide: ['Muốn đổi giờ thì gỡ về nháp rồi đăng lại.'],
    },
    {
      key: 'PUBLISHED',
      label: 'Đã đăng',
      tone: 'emerald',
      holder: 'Người có quyền đăng bài',
      next: 'Bài đang trên website. Sửa xong bấm “Lưu và cập nhật website”.',
      guide: ['Chia sẻ bài qua Share Kit lên Fanpage, Zalo.', 'Giá hoặc lịch thay đổi thì cập nhật bài ngay.'],
      final: true,
    },
    {
      key: 'ARCHIVED',
      label: 'Lưu trữ',
      tone: 'slate',
      holder: '—',
      next: 'Bài không còn dùng. Muốn dùng lại thì đưa về nháp.',
      guide: [],
      final: true,
    },
  ],
  actions: [
    { key: 'submit', label: 'Gửi duyệt', from: ['DRAFT'], to: 'IN_REVIEW', permissions: ['content.article.update'] },
    { key: 'approve', label: 'Duyệt', from: ['IN_REVIEW'], to: 'APPROVED', permissions: ['content.article.review'], noSelfApproval: true },
    { key: 'return', label: 'Trả lại người viết', from: ['IN_REVIEW'], to: 'DRAFT', permissions: ['content.article.review'], reasonRequired: true },
    { key: 'publish', label: 'Đăng lên website', from: ['APPROVED', 'SCHEDULED'], to: 'PUBLISHED', permissions: ['content.article.publish'] },
    { key: 'unpublish', label: 'Gỡ khỏi website', from: ['PUBLISHED', 'SCHEDULED'], to: 'DRAFT', permissions: ['content.article.publish'] },
  ],
}

export const AI_IMPORT_PIPELINE: PipelineDefinition = {
  key: 'nhap-ai',
  label: 'Quy trình Nhập bằng AI',
  mainPath: ['queued', 'processing', 'ready', 'imported'],
  steps: [
    {
      key: 'queued',
      label: 'Đang chờ đọc',
      tone: 'slate',
      holder: 'Hệ thống',
      next: 'AI sẽ đọc file trong ít phút. Trang tự cập nhật.',
      guide: [],
    },
    {
      key: 'processing',
      label: 'AI đang đọc',
      tone: 'violet',
      holder: 'AI',
      next: 'Chờ AI đọc xong. Quá 10 phút thì việc tự chuyển sang Lỗi để chạy lại.',
      guide: [],
    },
    {
      key: 'ready',
      label: 'Chờ duyệt',
      tone: 'amber',
      holder: 'Người duyệt Nhập bằng AI',
      next: 'So bản AI đọc với file gốc, sửa chỗ máy báo đỏ, đánh dấu “đã đối chiếu” các cảnh báo còn lại rồi bấm nút nhập thành bản nháp, hoặc “Từ chối” kèm lý do.',
      guide: [
        'Cảnh báo đỏ và vàng do code kiểm tra (giá, ngày), không phải AI tự đoán.',
        'Mở file gốc để so số ngày đêm, lịch trình; với tour ghép so thêm giá và ngày khởi hành.',
        'Kết quả là bản NHÁP, chưa hiện trên website.',
        'Từ chối thì ghi lý do để người tải lên biết cần gửi lại gì.',
      ],
      dueWorkingDays: 1,
    },
    {
      key: 'imported',
      label: 'Đã nhập (nháp)',
      tone: 'emerald',
      holder: 'Nhân viên Sản phẩm',
      next: 'Mở bản nháp vừa nhập, thêm ảnh, kiểm tra giá, lịch rồi đăng (tour ghép đã đăng ngay thì kiểm lại trên web).',
      guide: [],
      final: true,
    },
    { key: 'rejected', label: 'Đã từ chối', tone: 'red', holder: '—', next: 'Không có bản nháp nào được tạo. Có thể tải file mới hoặc chạy lại.', guide: [], final: true },
    { key: 'failed', label: 'Lỗi', tone: 'red', holder: 'Người tải lên', holderIsCreator: true, next: 'Bấm “Chạy lại”, hoặc tải file rõ hơn.', guide: [] },
  ],
  actions: [
    { key: 'import', label: 'Nhập thành bản nháp (tour ghép: đăng ngay được nếu có quyền)', from: ['ready'], to: 'imported', permissions: ['ai_import.approve'] },
    { key: 'reject', label: 'Từ chối', from: ['ready'], to: 'rejected', permissions: ['ai_import.approve'], reasonRequired: true },
    { key: 'rerun', label: 'Chạy lại', from: ['failed', 'ready', 'rejected'], to: 'queued', permissions: ['ai_import.run', 'ai_import.approve'] },
  ],
}

/** Tour ghép / du thuyền / khách sạn. Declared now, shown on product pages in P4; "Chờ duyệt" comes with migration 0060 (P3). */
export const PRODUCT_PIPELINE: PipelineDefinition = {
  key: 'san-pham',
  label: 'Quy trình sản phẩm',
  mainPath: ['DRAFT', 'PUBLISHED'],
  steps: [
    {
      key: 'DRAFT',
      label: 'Nháp',
      tone: 'slate',
      holder: 'Nhân viên Sản phẩm',
      next: 'Kiểm tra ảnh, giá, lịch khởi hành rồi đăng.',
      guide: ['Giá đã cộng phần lợi nhuận của Minh Việt.', 'Không ghi tên nhà cung cấp.', 'Có ít nhất một ngày khởi hành còn hạn.'],
    },
    { key: 'PUBLISHED', label: 'Đã đăng', tone: 'emerald', holder: 'Nhân viên Sản phẩm', next: 'Cập nhật ngay khi giá hoặc lịch đổi.', guide: [], final: true },
    { key: 'ARCHIVED', label: 'Lưu trữ', tone: 'slate', holder: '—', next: 'Tour không còn bán.', guide: [], final: true },
  ],
  actions: [
    { key: 'publish', label: 'Đăng', from: ['DRAFT'], to: 'PUBLISHED', permissions: ['group_tour.publish', 'showroom.publish'] },
    { key: 'unpublish', label: 'Gỡ về nháp', from: ['PUBLISHED'], to: 'DRAFT', permissions: ['group_tour.publish', 'showroom.publish'] },
  ],
}

/** Lead / bán hàng. Rules already live in Admin → Khách hàng; declared here so P4 can show the same card. */
export const LEAD_PIPELINE: PipelineDefinition = {
  key: 'khach-hang',
  label: 'Quy trình bán hàng',
  mainPath: ['new', 'contacted', 'quoted', 'negotiating', 'won'],
  steps: [
    { key: 'new', label: 'Mới', tone: 'sky', holder: 'Nhân viên kinh doanh được giao', next: 'Gọi hoặc nhắn khách trong ngày.', guide: [], dueWorkingDays: 1 },
    { key: 'contacted', label: 'Đã liên hệ', tone: 'violet', holder: 'Nhân viên kinh doanh được giao', next: 'Gửi báo giá và hẹn ngày gọi lại.', guide: [] },
    { key: 'quoted', label: 'Đã gửi báo giá', tone: 'amber', holder: 'Nhân viên kinh doanh được giao', next: 'Gọi lại theo lịch hẹn.', guide: [] },
    { key: 'negotiating', label: 'Đang thương lượng', tone: 'amber', holder: 'Nhân viên kinh doanh được giao', next: 'Chốt giá và lịch với khách.', guide: [] },
    { key: 'won', label: 'Đã chốt', tone: 'emerald', holder: 'Điều hành', next: 'Chuyển điều hành.', guide: [], final: true },
    { key: 'lost', label: 'Khách không mua', tone: 'red', holder: '—', next: 'Đã ghi lý do.', guide: [], final: true },
  ],
  actions: [
    { key: 'advance', label: 'Chuyển bước', from: ['new', 'contacted', 'quoted', 'negotiating'], to: 'won', permissions: ['forms.submission.read'] },
    { key: 'lose', label: 'Khách không mua', from: ['new', 'contacted', 'quoted', 'negotiating'], to: 'lost', permissions: ['forms.submission.read'], reasonRequired: true },
  ],
}

export const PIPELINES = {
  'noi-dung': CONTENT_PIPELINE,
  'nhap-ai': AI_IMPORT_PIPELINE,
  'san-pham': PRODUCT_PIPELINE,
  'khach-hang': LEAD_PIPELINE,
} as const

export type PipelineKey = keyof typeof PIPELINES
