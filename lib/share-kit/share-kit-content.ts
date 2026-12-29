import { z } from 'zod'

/**
 * Mẫu caption và hashtag của Bộ chia sẻ (Admin → Nội dung trang →
 * "Chia sẻ mạng xã hội"). Biến trong mẫu: {tieu_de} {mo_ta} {thong_tin}
 * {diem_noi_bat} {link} {hotline} {hashtag} (lib/share-kit/share-kit.ts).
 *
 * Copy rules (owner): no inflated claims, no "hàng đầu", no invented
 * numbers; the caption only repeats what the page itself says. Few or no
 * emoji so posts do not read as machine-written.
 */

const template = z.string().trim().min(1).max(3000)
/** "Nhắn mã {ma} để…"; để trống là không thêm câu này. */
const codeLine = z
  .string()
  .trim()
  .max(200)
  .refine((v) => !v || v.includes('{ma}'), 'Câu này cần có {ma} để hiện mã bài.')
const tagList = z.array(z.string().trim().min(2).max(40)).max(10)

export const shareKitContentSchema = z.object({
  templates: z.object({
    facebook: template,
    zalo: template,
    tiktok: template,
    /** Added with the AI assistant (PR3); pages saved before have no value: the seed is used. */
    google_business: template.optional(),
  }),
  hashtags: z.object({
    /** Luôn có ở mọi bài, ví dụ MinhVietTravel. */
    brand: tagList,
    article: tagList,
    group_tour: tagList,
    deal: tagList,
  }),
  /** Added to the post when it is copied, never saved in the caption (lib/share-kit/post-code.ts). */
  codeLines: z.object({ article: codeLine, group_tour: codeLine, deal: codeLine, hotel: codeLine, cruise: codeLine }),
  /** Tin nhắc đăng bài 08:00 trong Telegram (lib/share-kit/daily-telegram.ts). */
  daily: z.object({
    enabled: z.boolean(),
    /** Stories sent but not handled before new ones stop. */
    maxOpen: z.number().int().min(1).max(10),
  }),
  /** Nút "Đăng lên Fanpage" (lib/share-kit/facebook-page.ts); also needs the Page's key on the server. */
  fanpage: z.object({ enabled: z.boolean() }),
})
export type ShareKitContent = z.infer<typeof shareKitContentSchema>

export const SHARE_KIT_CMS_KEY = 'chia-se-mxh'

export const shareKitSectionLabels: Record<keyof ShareKitContent, string> = {
  templates: 'Mẫu caption theo kênh (biến: {tieu_de} {mo_ta} {thong_tin} {diem_noi_bat} {link} {hotline} {hashtag})',
  hashtags: 'Hashtag mặc định',
  codeLines: 'Câu mời khách nhắn mã bài (biến: {ma}); tự thêm khi sao chép bài, để trống là không thêm',
  daily: 'Tin nhắc đăng bài 08:00 trong Telegram (bật/tắt; số chủ đề chưa xử lý tối đa trước khi tạm dừng gửi bài mới)',
  fanpage: 'Nút "Đăng lên Fanpage" trong Telegram (chỉ hiện khi máy chủ đã nối Fanpage; tắt là quay về đăng tay)',
}

export const shareKitContentSeed: ShareKitContent = {
  templates: {
    facebook: '{tieu_de}\n\n{mo_ta}\n\n{thong_tin}\n\n{diem_noi_bat}\n\nXem chi tiết: {link}\nHotline/Zalo: {hotline}\n\n{hashtag}',
    zalo: '{tieu_de}\n{thong_tin}\n\nChi tiết: {link}\nGọi hoặc nhắn Zalo: {hotline}\n\n{hashtag}',
    tiktok: '{tieu_de}\n{mo_ta}\n{thong_tin}\n\nXem lịch trình: {link}. Nhắn Zalo {hotline}\n\n{hashtag}',
    google_business: '{tieu_de}\n\n{mo_ta}\n\n{thong_tin}\n\nChi tiết: {link}. Gọi {hotline}',
  },
  hashtags: {
    brand: ['MinhVietTravel'],
    article: ['DuLich'],
    group_tour: ['TourGhep'],
    deal: ['UuDaiDuLich'],
  },
  codeLines: {
    article: 'Cần tư vấn, anh chị nhắn mã {ma} cho Minh Việt Travel.',
    group_tour: 'Nhắn mã {ma} để nhận lịch trình và ngày khởi hành.',
    deal: 'Nhắn mã {ma} để được tư vấn ưu đãi này.',
    hotel: 'Nhắn mã {ma} để nhận báo giá.',
    cruise: 'Nhắn mã {ma} để nhận báo giá.',
  },
  daily: { enabled: true, maxOpen: 3 },
  fanpage: { enabled: true },
}

/** Template of one channel: CMS value, else the seed (google_business was added later). */
export function shareTemplate(content: ShareKitContent, channel: keyof ShareKitContent['templates']): string {
  return content.templates[channel] || shareKitContentSeed.templates[channel] || shareKitContentSeed.templates.facebook
}
