import { escapeTelegramHtml } from '@/lib/telegram'
import type { MyWorkItem } from '@/lib/my-work/my-work'

/**
 * Morning Telegram note (7:30) for bài viết and Nhập bằng AI, sent next to
 * the customer-care digest. Titles only: no customer data, no file
 * contents. Null when nothing is waiting.
 */
export type WorkflowDigestInput = {
  review: MyWorkItem[]
  publish: MyWorkItem[]
  returned: MyWorkItem[]
  aiImport: MyWorkItem[]
  /** Share Kit posts approved but not yet posted by hand (AI Truyền thông PR1). */
  socialReady?: MyWorkItem[]
  /** Articles whose future "Ngày đăng" falls today: they go live by themselves. */
  scheduledToday?: MyWorkItem[]
  /** Trợ lý truyền thông (PR3): AI drafts still in DRAFT, waiting for an editor. */
  aiDrafts?: MyWorkItem[]
}

const SECTIONS: [keyof WorkflowDigestInput, string, string][] = [
  ['review', '📝 Bài chờ duyệt', 'Biên tập viên / Quản trị viên'],
  ['publish', '✅ Bài đã duyệt, chờ đăng', 'người có quyền đăng'],
  ['returned', '↩️ Bài bị trả lại, chờ người viết sửa', 'người viết'],
  ['aiImport', '🤖 Nhập bằng AI chờ duyệt', 'người duyệt'],
  ['aiDrafts', '✍️ Bài nháp Trợ lý truyền thông AI soạn, chờ biên tập', 'Biên tập viên / Marketing'],
  ['socialReady', '📣 Bài MXH đã duyệt, chờ đăng tay', 'nhân viên truyền thông'],
  ['scheduledToday', '🕒 Bài web hẹn đăng hôm nay (tự lên web)', 'để biết'],
]

export function buildWorkflowDigestTelegram(input: WorkflowDigestInput, adminUrl: string, limit = 10): string | null {
  const total = SECTIONS.reduce((n, [k]) => n + (input[k]?.length ?? 0), 0)
  if (total === 0) return null
  const e = (v: string) => escapeTelegramHtml(v.replace(/\s+/g, ' ').trim())
  const parts = ['🗂 <b>VIỆC CHỜ XỬ LÝ: BÀI VIẾT, MẠNG XÃ HỘI &amp; NHẬP BẰNG AI</b>']
  for (const [key, title, who] of SECTIONS) {
    const list = input[key] ?? []
    if (list.length === 0) continue
    const overdue = list.filter((i) => i.overdue).length
    parts.push('', `<b>${title} (${list.length}${overdue ? `, ${overdue} quá hạn` : ''})</b> · ${e(who)}`)
    for (const item of list.slice(0, limit)) parts.push(`• ${item.overdue ? '⏰ ' : ''}${e(item.title)}`)
    if (list.length > limit) parts.push(`… và ${list.length - limit} việc khác`)
  }
  parts.push('', `Mở "Việc của tôi": ${escapeTelegramHtml(adminUrl)}`)
  return parts.join('\n')
}
