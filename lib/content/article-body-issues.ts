import type { ZodError } from 'zod'
import { ARTICLE_TEXT_LIMITS, type ArticleBlock } from '@/modules/content/schemas/content.schema'

/**
 * Vietnamese, block-precise messages for an article body that is too long
 * somewhere. Used by the editor (live warning + check before saving) and by
 * the server action, so staff never see a raw Zod message such as
 * "Too big: expected string to have <=200 characters" under the label
 * "Nội dung" without knowing which line is at fault.
 */

export const ARTICLE_MAX_BLOCKS = 300

const fmt = (n: number) => n.toLocaleString('vi-VN')

function snippet(text: string, max = 60): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max).trimEnd()}…` : flat
}

function tooLong(what: string, text: string, max: number, advice: string): string {
  return `${what} “${snippet(text)}” dài ${fmt(text.trim().length)} ký tự, tối đa ${fmt(max)} ký tự. ${advice}`
}

/** Problems of one block, in Vietnamese. Empty when the block is fine. */
export function articleBlockIssues(block: ArticleBlock): string[] {
  const issues: string[] = []
  switch (block.type) {
    case 'heading':
      if (block.text.trim().length > ARTICLE_TEXT_LIMITS.heading) {
        issues.push(
          tooLong(
            block.level === 3 ? 'Mục nhỏ' : 'Tiêu đề mục',
            block.text,
            ARTICLE_TEXT_LIMITS.heading,
            `Tiêu đề mục chỉ nên là một câu ngắn. Nếu đây là một đoạn văn, hãy bỏ dấu “${block.level === 3 ? '###' : '##'}” ở đầu dòng (đặt con trỏ vào dòng đó và bấm lại nút “${block.level === 3 ? 'Mục nhỏ' : 'Tiêu đề mục'}”), hoặc rút gọn tiêu đề.`,
          ),
        )
      }
      break
    case 'paragraph':
      if (block.text.trim().length > ARTICLE_TEXT_LIMITS.paragraph) {
        issues.push(tooLong('Đoạn văn', block.text, ARTICLE_TEXT_LIMITS.paragraph, 'Hãy tách thành nhiều đoạn bằng một dòng trống.'))
      }
      break
    case 'list':
      for (const item of block.items) {
        if (item.trim().length > ARTICLE_TEXT_LIMITS.listItem) {
          issues.push(tooLong('Dòng gạch đầu dòng', item, ARTICLE_TEXT_LIMITS.listItem, 'Hãy rút gọn, hoặc bỏ dấu đầu dòng để thành một đoạn văn.'))
        }
      }
      if (block.items.length > ARTICLE_TEXT_LIMITS.listItems) {
        issues.push(`Một danh sách có ${fmt(block.items.length)} dòng, tối đa ${ARTICLE_TEXT_LIMITS.listItems} dòng. Hãy chèn một dòng trống để tách thành hai danh sách.`)
      }
      break
    case 'quote':
      if (block.text.trim().length > ARTICLE_TEXT_LIMITS.quote) {
        issues.push(tooLong('Trích dẫn', block.text, ARTICLE_TEXT_LIMITS.quote, 'Hãy tách thành nhiều trích dẫn bằng một dòng trống.'))
      }
      break
    case 'callout':
      if (block.text.trim().length > ARTICLE_TEXT_LIMITS.callout) {
        issues.push(tooLong('Ô lưu ý', block.text, ARTICLE_TEXT_LIMITS.callout, 'Hãy rút gọn, hoặc bỏ dấu “!” ở đầu dòng để thành một đoạn văn.'))
      }
      break
    default:
      break
  }
  return issues
}

/** Every length problem of a body, in reading order. */
export function articleBodyIssues(blocks: ArticleBlock[]): string[] {
  const issues = blocks.flatMap(articleBlockIssues)
  if (blocks.length > ARTICLE_MAX_BLOCKS) {
    issues.push(`Bài có ${fmt(blocks.length)} khối nội dung (đoạn, tiêu đề, ảnh…), tối đa ${ARTICLE_MAX_BLOCKS}. Hãy gộp bớt đoạn ngắn hoặc chia thành hai bài.`)
  }
  return issues
}

type Issue = ZodError['issues'][number]

function valueAt(input: unknown, path: PropertyKey[]): unknown {
  let current = input
  for (const key of path) {
    if (current == null || typeof current !== 'object') return undefined
    current = (current as Record<PropertyKey, unknown>)[key]
  }
  return current
}

/** A Zod issue in plain Vietnamese, without the field name. */
export function zodIssueToVietnamese(issue: Issue, input?: unknown): string {
  const value = input === undefined ? undefined : valueAt(input, issue.path)
  const raw = issue as Issue & { maximum?: number | bigint; minimum?: number | bigint; origin?: string }
  if (issue.code === 'too_big') {
    const max = Number(raw.maximum)
    if (raw.origin === 'string') {
      const now = typeof value === 'string' ? ` (hiện có ${fmt(value.trim().length)} ký tự)` : ''
      return `quá dài, tối đa ${fmt(max)} ký tự${now}.`
    }
    if (raw.origin === 'array') return `quá nhiều mục, tối đa ${fmt(max)}.`
    return `giá trị quá lớn, tối đa ${fmt(max)}.`
  }
  if (issue.code === 'too_small') {
    const min = Number(raw.minimum)
    if (raw.origin === 'string') return min <= 1 ? 'không được để trống.' : `quá ngắn, cần ít nhất ${fmt(min)} ký tự.`
    if (raw.origin === 'array') return `cần ít nhất ${fmt(min)} mục.`
    return `giá trị quá nhỏ, tối thiểu ${fmt(min)}.`
  }
  if (issue.code === 'invalid_format') return 'chưa đúng định dạng.'
  if (issue.code === 'invalid_type') return value === undefined || value === null ? 'không được để trống.' : 'giá trị chưa đúng kiểu.'
  // Custom messages written in the schemas themselves are kept as they are.
  return issue.message
}

/**
 * The message for the first problem of a ZodError thrown while saving an
 * article. Body problems name the block (heading, paragraph…) and its first
 * words; other fields use their Vietnamese label.
 */
export function articleZodErrorMessage(error: ZodError, input: unknown, labels: Record<string, string>): string {
  const body = valueAt(input, ['body'])
  if (Array.isArray(body)) {
    const bodyIssues = articleBodyIssues(body as ArticleBlock[])
    if (bodyIssues.length && error.issues.some((issue) => issue.path[0] === 'body')) {
      return `Nội dung bài chưa lưu được: ${bodyIssues[0]}`
    }
  }
  const first = error.issues[0]
  if (!first) return 'Dữ liệu chưa hợp lệ.'
  const key = String(first.path[0] ?? '')
  const label = labels[key] ?? (first.path.join('.') || 'Dữ liệu')
  return `Dữ liệu chưa hợp lệ ở “${label}”: ${zodIssueToVietnamese(first, input)}`
}
