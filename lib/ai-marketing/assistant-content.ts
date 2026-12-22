import { z } from 'zod'

/**
 * Trợ lý truyền thông: the switches and writing rules staff change without
 * a developer (Admin → Nội dung trang → "Trợ lý truyền thông AI"). Read by
 * the daily run and by every "Soạn ngay"; nothing here is shown to
 * visitors except the closing note and the call-to-action of each draft.
 *
 * Like the house style sheet pinned above a newsroom desk: the reporters
 * read it before writing, and the editor can change it any morning.
 */

export const AI_ASSISTANT_CMS_KEY = 'tro-ly-truyen-thong'

const line = (max: number) => z.string().trim().min(1).max(max)

export const aiAssistantContentSchema = z.object({
  run: z.object({
    /** Off by default (owner 22/12/2026): turned on after the first manual drafts are checked. */
    autoRun: z.boolean(),
    /** Owner 21/12/2026: 3 bài nháp mỗi ngày. */
    draftsPerDay: z.number().int().min(1).max(5),
  }),
  writing: z.object({
    /** Extra house rules for the AI, one per line (added to the fixed rules in lib/ai-marketing/prompt.ts). */
    styleNote: z.string().trim().max(2000),
    /** Words a draft must never use (checked by code, case and accents ignored). */
    bannedPhrases: z.array(line(60)).max(60),
    /** Closing note under every AI draft (shown on the web once the article is published). */
    disclaimer: line(400),
    ctaTitle: line(200),
    ctaDescription: z.string().trim().max(500),
    ctaLabel: line(60),
  }),
})
export type AiAssistantContent = z.infer<typeof aiAssistantContentSchema>

export const aiAssistantSectionLabels: Record<keyof AiAssistantContent, string> = {
  run: 'Chạy tự động (06:00 sáng mỗi ngày)',
  writing: 'Quy tắc viết bài của AI',
}

export const aiAssistantContentSeed: AiAssistantContent = {
  run: { autoRun: false, draftsPerDay: 3 },
  writing: {
    styleNote: [
      'Viết như nhân viên tư vấn của Minh Việt Travel kể lại tin cho khách: rõ ràng, gần gũi, không phóng đại.',
      'Mỗi đoạn ngắn 2–4 câu. Ưu tiên thông tin khách cần để quyết định: thời gian, điều kiện, thủ tục, lưu ý.',
      'Không dùng biểu tượng cảm xúc trong bài web; bài mạng xã hội dùng tối đa 2 biểu tượng.',
    ].join('\n'),
    bannedPhrases: ['cao cấp', 'hàng đầu', 'số 1', 'số một', 'tốt nhất', 'rẻ nhất', 'duy nhất', 'giá net', 'năm kinh nghiệm', 'uy tín nhất', 'chất lượng nhất'],
    disclaimer: 'Bài viết tổng hợp từ các nguồn ghi bên trên. Thông tin có thể thay đổi; vui lòng liên hệ Minh Việt Travel để được tư vấn cập nhật.',
    ctaTitle: 'Cần Minh Việt Travel tư vấn?',
    ctaDescription: 'Gửi yêu cầu, chuyên viên sẽ gọi lại trong giờ làm việc.',
    ctaLabel: 'Xem dịch vụ',
  },
}
