/**
 * The AI capabilities the backend is planned to hold, in the build order the
 * owner approved on 13/12/2026 (data & workflow → Knowledge Hub → AI control
 * plane → AI Import → AI Sale/Care → Phượng & AI Marketing).
 *
 * Naming (owner decision 13/12/2026): the group heading already says "AI Hub",
 * so menu names do not repeat "AI" (except "Nhập bằng AI", kept because the
 * Tour ghép button uses it); assistants are "Trợ lý + job"; the website
 * assistant is called Phượng (the work order's "MiVi" is not used).
 * `key` is the stable code used in code and docs.
 * Design: /mnt/project-files/thiet-ke-tong-the-ai-hub/.
 * Only `live` entries link anywhere; the rest are signposts for the team.
 */
export type AiCapability = {
  key: string
  name: string
  purpose: string
  status: 'live' | 'planned'
  /** Build step in the design doc (S0…S9). */
  step: string
  href?: string
  /** What must exist first, in plain words. */
  dependsOn?: string
}

export const AI_CAPABILITIES: AiCapability[] = [
  {
    key: 'ai-import',
    name: 'Nhập bằng AI',
    purpose: 'Đọc file của nhà cung cấp (Word, PDF, poster, ảnh bảng giá) thành bản nháp sản phẩm. Người duyệt đối chiếu rồi mới nhập; luôn vào dạng nháp.',
    status: 'live',
    step: 'Đang chạy (tour ghép)',
    href: '/admin/nhap-ai',
  },
  {
    key: 'ai-policy',
    name: 'Chi phí & giới hạn',
    purpose: 'Sổ đăng ký từng tác vụ AI: dùng mô hình nào, gửi dữ liệu gì, trần chi phí, nút tắt khẩn cấp, nhật ký dùng chung.',
    status: 'planned',
    step: 'S4',
    dependsOn: 'Có thêm tác vụ AI thứ hai ngoài Nhập bằng AI',
  },
  {
    key: 'knowledge',
    name: 'Kho tri thức',
    purpose: 'Tài liệu đã xác minh có nguồn, phiên bản, người chịu trách nhiệm và hạn rà soát. Chỉ tài liệu đã xác minh mới cho AI đọc.',
    status: 'planned',
    step: 'S6',
    dependsOn: 'Việc & quy trình (S2, S3) và danh mục dịch vụ chuẩn',
  },
  {
    key: 'ai-sale',
    name: 'Trợ lý bán hàng',
    purpose: 'Gợi ý trả lời khách cho nhân viên kinh doanh, có trích nguồn; không tự quyết giá hay booking.',
    status: 'planned',
    step: 'S8',
    dependsOn: 'Kho tri thức + hồ sơ khách và báo giá đủ tin cậy',
  },
  {
    key: 'ai-care',
    name: 'Trợ lý CSKH',
    purpose: 'Gợi ý nhắc trước chuyến, hỏi thăm sau chuyến, xử lý phản ánh theo quy trình; chuyển người thật khi thiếu căn cứ.',
    status: 'planned',
    step: 'S8',
    dependsOn: 'Kho tri thức + đơn hàng/booking',
  },
  {
    key: 'ai-marketing',
    name: 'Trợ lý truyền thông',
    purpose: 'Tìm tin theo chủ đề, viết bài nháp, chờ duyệt, rồi lên lịch đăng (Share Kit, Fanpage, Zalo OA khi có quyền API).',
    status: 'planned',
    step: 'S9',
    dependsOn: 'Nội dung đã duyệt + quyền kênh + đồng ý nhận tin',
  },
  {
    key: 'mascot',
    name: 'Phượng (trợ lý trên web)',
    purpose: 'Hiện Phượng chỉ là nút liên hệ. Trả lời bằng AI chỉ mở sau khi trợ lý nội bộ chạy thử đạt chất lượng.',
    status: 'planned',
    step: 'S9',
    dependsOn: 'Trợ lý nội bộ đạt chất lượng + quy trình chuyển người thật',
  },
]
