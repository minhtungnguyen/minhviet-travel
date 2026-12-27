/**
 * AI capabilities still to be built (running ones live in registry.ts), in the build order the
 * owner approved on 13/12/2026 (data & workflow → Knowledge Hub → AI control
 * plane → AI Import → AI Sale/Care → Phượng & AI Marketing).
 *
 * Naming (owner decision 13/12/2026): the group heading already says "AI Hub",
 * so menu names do not repeat "AI" (except "Nhập bằng AI", kept because the
 * Tour ghép button uses it); assistants are "Trợ lý + job"; the website
 * assistant is called Phượng (the work order's "MiVi" is not used).
 * `key` is the stable code used in code and docs.
 * Design: /mnt/project-files/thiet-ke-tong-the-ai-hub/.
 * Signposts for the team: nothing here links anywhere.
 */
export type AiCapability = {
  key: string
  name: string
  purpose: string
  /** Build step in the design doc (S0…S9). */
  step: string
  /** What must exist first, in plain words. */
  dependsOn?: string
}

export const AI_CAPABILITIES: AiCapability[] = [
  {
    key: 'knowledge',
    name: 'Kho tri thức',
    purpose: 'Tài liệu đã xác minh có nguồn, phiên bản, người chịu trách nhiệm và hạn rà soát. Chỉ tài liệu đã xác minh mới cho AI đọc.',
    step: 'S6',
    dependsOn: 'Việc & quy trình (S2, S3) và danh mục dịch vụ chuẩn',
  },
  {
    key: 'ai-care',
    name: 'Trợ lý CSKH',
    purpose: 'Gợi ý nhắc trước chuyến, hỏi thăm sau chuyến, xử lý phản ánh theo quy trình; chuyển người thật khi thiếu căn cứ.',
    step: 'S8',
    dependsOn: 'Kho tri thức + đơn hàng/booking',
  },
  {
    key: 'mascot',
    name: 'Phượng (nói chuyện với khách trên web)',
    purpose: 'Khách hỏi thẳng trên web, chỉ dùng thông tin công khai. Hiện Phượng chỉ là nút liên hệ. Trả lời bằng AI chỉ mở sau khi trợ lý nội bộ chạy thử đạt chất lượng.',
    step: 'S9',
    dependsOn: 'Trợ lý nội bộ đạt chất lượng + quy trình chuyển người thật',
  },
]
