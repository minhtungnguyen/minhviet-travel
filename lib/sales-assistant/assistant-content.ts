import { z } from 'zod'

/**
 * How Trợ lý bán hàng talks: edited by staff in Admin → Nội dung trang, no
 * developer needed. Good real replies pasted into `examples` teach the tone.
 */
export const SALES_ASSISTANT_CMS_KEY = 'tro-ly-ban-hang'

const line = (max: number) => z.string().trim().min(1).max(max)

export const salesAssistantContentSchema = z.object({
  writing: z.object({
    styleNote: z.string().trim().max(2000),
    /** Real replies the owner likes, customer details removed. Their prices and dates are never reused. */
    examples: z.array(line(1500)).max(5),
    bannedPhrases: z.array(line(60)).max(60),
    /** Always the last lines of a message. */
    closingNote: line(400),
    signature: line(200),
  }),
})
export type SalesAssistantContent = z.infer<typeof salesAssistantContentSchema>

export const salesAssistantSectionLabels: Record<keyof SalesAssistantContent, string> = { writing: 'Cách viết tin trả lời khách' }

export const salesAssistantContentSeed: SalesAssistantContent = {
  writing: {
    styleNote: [
      'Xưng "em", gọi khách là "anh/chị". Lịch sự, gần gũi, câu ngắn.',
      'Nói đúng điều khách hỏi trước, giới thiệu sau. Không thúc ép, không phóng đại.',
      'Không dùng biểu tượng cảm xúc.',
    ].join('\n'),
    examples: [],
    bannedPhrases: ['cao cấp', 'hàng đầu', 'số 1', 'số một', 'tốt nhất', 'rẻ nhất', 'duy nhất', 'giá net', 'cam kết còn chỗ'],
    closingNote: 'Giá và chỗ có thể thay đổi theo ngày, em kiểm tra lại số chỗ rồi báo anh/chị ngay ạ.',
    signature: 'Minh Việt Travel · Hotline 0934 368 132',
  },
}
