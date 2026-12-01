import { z } from 'zod'

/**
 * Footer "Hỗ trợ" documents (brief mục 12): Điều khoản & điều kiện, Chính
 * sách bảo mật, Hướng dẫn thanh toán. One shared shape, one CMS page each
 * (Admin → Nội dung trang).
 *
 * The brief forbids Claude writing legal terms or an unconfirmed payment
 * process, so every seed ships EMPTY and `published: false`: the URL
 * answers 404 and the footer hides the link. When Minh Việt pastes the
 * approved text and ticks "Hiện trên website", the page and its footer
 * link appear together. Like a shop window with the blind down: the
 * window exists, but nothing shows until the display is ready.
 */

const text = (max = 400) => z.string().trim().min(1).max(max)

export const policySectionSchema = z.object({
  heading: text(160),
  /** Blank line = new paragraph; a line starting with "- " = bullet. */
  body: text(8000),
})

export const policyPageSchema = z.object({
  seo: z.object({ title: text(120), description: text(300) }),
  page: z.object({
    /** Off = page answers 404 and the footer link is hidden. */
    published: z.boolean(),
    eyebrow: text(60),
    title: text(160),
    intro: z.string().trim().max(1200).optional(),
    /** e.g. "Có hiệu lực từ 01/01/2027". Empty = not shown. */
    effectiveNote: z.string().trim().max(120).optional(),
    sections: z.array(policySectionSchema).max(40),
    /** Line above the hotline button at the end. Empty = button only. */
    contactNote: z.string().trim().max(200).optional(),
  }),
})

export type PolicyPageContent = z.infer<typeof policyPageSchema>

const emptyPolicy = (title: string, description: string): PolicyPageContent => ({
  seo: { title: `${title} | Minh Việt Travel`, description },
  page: {
    published: false,
    eyebrow: 'Hỗ trợ khách hàng',
    title,
    sections: [],
    contactNote: 'Cần giải thích thêm? Gọi hotline hoặc nhắn cho Minh Việt Travel.',
  },
})

export const POLICY_PAGES = {
  'dieu-khoan': {
    label: 'Điều khoản & điều kiện',
    path: '/dieu-khoan',
    seed: emptyPolicy('Điều khoản & điều kiện', 'Điều khoản và điều kiện sử dụng dịch vụ của Minh Việt Travel.'),
  },
  'chinh-sach-bao-mat': {
    label: 'Chính sách bảo mật',
    path: '/chinh-sach-bao-mat',
    seed: emptyPolicy('Chính sách bảo mật', 'Cách Minh Việt Travel thu thập, sử dụng và bảo vệ thông tin cá nhân của khách hàng.'),
  },
  'huong-dan-thanh-toan': {
    label: 'Hướng dẫn thanh toán',
    path: '/huong-dan-thanh-toan',
    seed: emptyPolicy('Hướng dẫn thanh toán', 'Các hình thức và quy trình thanh toán dịch vụ tại Minh Việt Travel.'),
  },
} as const

export type PolicyPageKey = keyof typeof POLICY_PAGES

export const POLICY_SECTION_LABELS = {
  seo: 'SEO (tiêu đề, mô tả khi chia sẻ)',
  page: 'Nội dung (bật "Hiện trên website" khi đã có bản chính thức được duyệt)',
}

/** A policy page is shown only when switched on AND it has real content. */
export function isPolicyLive(content: PolicyPageContent): boolean {
  return content.page.published && content.page.sections.length > 0
}

export type PolicyBlock = { kind: 'p'; text: string } | { kind: 'ul'; items: string[] }

/** Plain text from the editor → paragraphs and bullet lists. */
export function parsePolicyBody(body: string): PolicyBlock[] {
  const blocks: PolicyBlock[] = []
  for (const chunk of body.replace(/\r\n/g, '\n').split(/\n\s*\n/)) {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean)
    if (lines.length === 0) continue
    let para: string[] = []
    let list: string[] = []
    const flushPara = () => {
      if (para.length) blocks.push({ kind: 'p', text: para.join(' ') })
      para = []
    }
    const flushList = () => {
      if (list.length) blocks.push({ kind: 'ul', items: list })
      list = []
    }
    for (const line of lines) {
      const bullet = line.match(/^[-•*]\s+(.*)$/)
      if (bullet) {
        flushPara()
        list.push(bullet[1])
      } else {
        flushList()
        para.push(line)
      }
    }
    flushPara()
    flushList()
  }
  return blocks
}
