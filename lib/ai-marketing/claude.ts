import 'server-only'
import { aiWorker, workerCapUsd } from '@/lib/ai-hub/registry'
import { assertAiOn } from '@/lib/ai-hub/switches'
import Anthropic from '@anthropic-ai/sdk'
import { AiImportError, aiImportConfigured, classifyClaudeError, costUsd, type Usage } from '@/lib/ai-import/claude'
import { extractJsonObject } from '@/lib/ai-import/json-reply'
import { freshnessChecks, readDraftAnswer, withSourceDates, type AiNewsDraft } from '@/lib/ai-marketing/draft'
import { NEWS_SYSTEM_PROMPT, newsUserMessage, type NewsPromptInput } from '@/lib/ai-marketing/prompt'

/**
 * Trợ lý truyền thông: one Claude call that searches the approved websites
 * and writes a news draft. Same key and error handling as Nhập bằng AI
 * (lib/ai-import/claude.ts); its own model / effort / budget settings.
 *
 * Search and fetch are server tools: Anthropic runs them, limited to the
 * active source domains (allowed_domains), so the AI cannot read anything
 * else. Web search is billed 10 USD per 1,000 searches on top of tokens.
 */

export const AI_MARKETING_DEFAULT_MODEL = 'claude-sonnet-5-5'
/** USD per web search (10 USD / 1,000, Claude API price checked 20/12/2026). */
export const WEB_SEARCH_USD = 0.01
const MAX_SEARCHES = 5
const MAX_FETCHES = 4
/** A server-tool turn may pause; we continue it at most this many times. */
const MAX_CONTINUATIONS = 3

export const aiMarketingModel = () => process.env.AI_MARKETING_MODEL?.trim() || AI_MARKETING_DEFAULT_MODEL

/** Owner 21/12/2026: 15 USD a month for the assistant, separate from Nhập bằng AI's 20. */
export function aiMarketingBudgetUsd() {
  return workerCapUsd(aiWorker('ai-marketing'))
}

export const aiMarketingConfigured = aiImportConfigured

export type NewsDraftResult = {
  draft: AiNewsDraft
  model: string
  usage: Usage
  searchCount: number
  fetchCount: number
  costUsd: number
  /** Every page URL the tools returned (for the "AI really read it" check). */
  seenUrls: string[]
  /** Titles / dates the search returned, by URL (fills gaps in the AI's list). */
  seenPages: Record<string, { title: string; pageAge: string | null }>
  fallbackUsed: boolean
}

type ContentBlock = Anthropic.Beta.Messages.BetaContentBlock

/** URLs and titles from web_search / web_fetch result blocks. */
export function collectSeenPages(blocks: ContentBlock[]): Record<string, { title: string; pageAge: string | null }> {
  const pages: Record<string, { title: string; pageAge: string | null }> = {}
  for (const block of blocks) {
    if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
      for (const r of block.content) if (r.type === 'web_search_result') pages[r.url] = { title: r.title, pageAge: r.page_age }
    }
    if (block.type === 'web_fetch_tool_result' && block.content.type === 'web_fetch_result') {
      const url = block.content.url
      pages[url] = pages[url] ?? { title: block.content.content.title ?? url, pageAge: null }
    }
  }
  return pages
}

/** What one run used, also when it failed. */
export type RunSpend = { model: string; usage: Usage; searchCount: number; costUsd: number }
const spendOfError = new WeakMap<object, RunSpend>()
export const runSpend = (error: unknown): RunSpend | null => (error && typeof error === 'object' ? (spendOfError.get(error) ?? null) : null)

export async function writeNewsDraft(input: NewsPromptInput & { domains: string[] }): Promise<NewsDraftResult> {
  if (!aiMarketingConfigured()) throw new AiImportError('config', 'key_missing', 'Chưa có khóa Claude API trên máy chủ (ANTHROPIC_API_KEY).')
  await assertAiOn('ai-marketing')
  if (input.domains.length === 0) throw new AiImportError('config', 'request_invalid', 'Chưa bật nguồn tin nào: vào "Nguồn tin được phép" bật ít nhất một nguồn.')
  const client = new Anthropic({ maxRetries: 2, timeout: 8 * 60 * 1000 })
  const model = aiMarketingModel()
  const effort = (process.env.AI_MARKETING_EFFORT as 'low' | 'medium' | 'high' | undefined) || 'medium'
  const tools: Anthropic.Beta.Messages.BetaToolUnion[] = [
    { type: 'web_search_20260318', name: 'web_search', allowed_domains: input.domains, max_uses: MAX_SEARCHES },
    { type: 'web_fetch_20260318', name: 'web_fetch', allowed_domains: input.domains, max_uses: MAX_FETCHES, max_content_tokens: 12000 },
  ]
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: 'user', content: newsUserMessage(input) }]
  const usage: Usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
  const allBlocks: ContentBlock[] = []
  let searchCount = 0
  let fetchCount = 0
  let fallbackUsed = false
  let usedModel = model
  const spend = (): RunSpend => ({ model: usedModel, usage, searchCount, costUsd: Number((costUsd(usedModel, usage) + searchCount * WEB_SEARCH_USD).toFixed(4)) })
  const failed = (error: AiImportError) => {
    if (usage.outputTokens > 0) spendOfError.set(error, spend())
    return error
  }
  let problems = ''
  let repaired = false
  let refreshed = false
  for (let turn = 0; turn <= MAX_CONTINUATIONS + 2; turn++) {
    let message: Anthropic.Beta.Messages.BetaMessage
    try {
      const stream = client.beta.messages.stream({
        model,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        // If a safety classifier wrongly declines a travel news request, the API retries on its recommended model.
        fallbacks: 'default',
        system: [{ type: 'text', text: NEWS_SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
        output_config: { effort },
        tools,
        messages,
      })
      message = await stream.finalMessage()
    } catch (error) {
      throw failed(classifyClaudeError(error))
    }
    usage.inputTokens += message.usage.input_tokens ?? 0
    usage.outputTokens += message.usage.output_tokens ?? 0
    usage.cacheReadTokens += message.usage.cache_read_input_tokens ?? 0
    usage.cacheWriteTokens += message.usage.cache_creation_input_tokens ?? 0
    searchCount += message.usage.server_tool_use?.web_search_requests ?? 0
    fetchCount += message.usage.server_tool_use?.web_fetch_requests ?? 0
    fallbackUsed ||= (message.usage.iterations ?? []).some((entry) => entry.type === 'fallback_message')
    usedModel = message.model || model
    allBlocks.push(...message.content)
    if (message.stop_reason === 'refusal') throw failed(new AiImportError('document', 'refused', 'Claude từ chối viết về chủ đề này. Thử chỉnh lại hướng dẫn của chủ đề.', usage))
    if (message.stop_reason === 'max_tokens') throw failed(new AiImportError('document', 'too_long', 'Câu trả lời của Claude bị cắt vì quá dài. Bấm "Soạn ngay" để thử lại.', usage))
    if (message.stop_reason === 'pause_turn') {
      // Server tools paused a long turn: send it back as is so Claude carries on.
      messages.push({ role: 'assistant', content: message.content as unknown as Anthropic.Beta.Messages.BetaContentBlockParam[] })
      continue
    }
    const text = message.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
    const answer = readDraftAnswer(extractJsonObject(text) ?? extractJsonObject(lastJsonText(text)))
    if ('draft' in answer) {
      const seenPages = collectSeenPages(allBlocks)
      let draft = withSourceDates(answer.draft, seenPages, input.today)
      const stale = freshnessChecks(draft, input).filter((c) => c.level === 'error')
      if (stale.length && !refreshed) {
        // One chance to drop the old pages or find a recent one before giving the topic up for today.
        refreshed = true
        messages.push({ role: 'assistant', content: message.content as unknown as Anthropic.Beta.Messages.BetaContentBlockParam[] })
        messages.push({ role: 'user', content: `Nguồn tin chưa đạt: ${stale.map((c) => c.message).join(' ')} Bỏ các nguồn quá cũ cùng mọi thông tin chỉ có ở đó; nguồn chưa rõ ngày thì mở trang để lấy ngày đăng. Nếu phần còn lại vẫn đủ một bài có ích với tin chính trong ${input.newsMaxAgeDays} ngày gần nhất (được tìm thêm tối đa 2 lần), trả lại đối tượng JSON đầy đủ; nếu không đủ, trả về status "no_news". Không sửa ngày đăng cho khớp.` })
        continue
      }
      if (stale.length) draft = { ...draft, status: 'no_news', reason: `Không soạn vì thiếu tin mới. ${stale.map((c) => c.message).join(' ')}`.slice(0, 500) }
      return { draft, ...spend(), fetchCount, seenUrls: Object.keys(seenPages), seenPages, fallbackUsed }
    }
    problems = answer.problems
    if (repaired || message.content.length === 0) break
    // One chance to correct the format: far cheaper than searching and writing again.
    repaired = true
    messages.push({ role: 'assistant', content: message.content as unknown as Anthropic.Beta.Messages.BetaContentBlockParam[] })
    messages.push({ role: 'user', content: `Câu trả lời chưa đúng khuôn (${problems}). Không tìm kiếm thêm. Trả lại đúng một đối tượng JSON đầy đủ theo khuôn, giữ nguyên nội dung, chỉ sửa các chỗ sai.` })
  }
  if (!problems) throw failed(new AiImportError('provider', 'bad_output', 'Claude chưa viết xong bài (tìm kiếm quá lâu). Bấm "Soạn ngay" để thử lại.', usage))
  throw failed(new AiImportError('provider', 'bad_output', `Câu trả lời của Claude không đúng khuôn (${problems}). Bấm "Soạn ngay" để thử lại.`, usage))
}

/** Claude may think aloud before the JSON: keep from the last line that opens an object. */
function lastJsonText(text: string): string {
  const start = text.lastIndexOf('\n{')
  return start >= 0 ? text.slice(start + 1) : text
}
