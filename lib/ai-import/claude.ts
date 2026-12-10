import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { aiExtractionSchema, type AiExtraction } from '@/lib/ai-import/group-tours/ai-schema'
import { GROUP_TOUR_SYSTEM_PROMPT, groupTourUserMessage } from '@/lib/ai-import/group-tours/prompt'
import type { PreparedSource } from '@/lib/ai-import/extract'

/**
 * The one place that talks to the Claude API.
 *
 * Owner's choice (10/12/2026): Claude Sonnet 5.5, key only on the VPS
 * (ANTHROPIC_API_KEY in ~/shared/.env.production.local), 20 USD a month.
 * The monthly cap is set in the Claude Console; code also stops new jobs
 * once this month's recorded cost reaches AI_IMPORT_MONTHLY_BUDGET_USD.
 */

export const AI_IMPORT_DEFAULT_MODEL = 'claude-sonnet-5-5'

/** USD per million tokens (Claude Sonnet 5.5, list price 11/2026). */
const PRICES: Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
}

export function aiImportModel() {
  return process.env.AI_IMPORT_MODEL?.trim() || AI_IMPORT_DEFAULT_MODEL
}

export function aiImportBudgetUsd() {
  const value = Number(process.env.AI_IMPORT_MONTHLY_BUDGET_USD)
  return Number.isFinite(value) && value > 0 ? value : 20
}

export function aiImportConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim())
}

export type Usage = { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number }

export function costUsd(model: string, usage: Usage) {
  const price = PRICES[model] ?? PRICES[AI_IMPORT_DEFAULT_MODEL]
  return (
    (usage.inputTokens * price.input + usage.outputTokens * price.output + usage.cacheReadTokens * price.cacheRead + usage.cacheWriteTokens * price.cacheWrite) /
    1_000_000
  )
}

export type ExtractionResult = { extraction: AiExtraction; model: string; usage: Usage; costUsd: number; fallbackUsed: boolean }

export class AiImportError extends Error {
  constructor(
    message: string,
    readonly usage?: Usage,
  ) {
    super(message)
  }
}

/** Reads the files with Claude and returns the structured draft (not yet checked). */
export async function extractGroupTours(input: {
  sources: PreparedSource[]
  today: string
  marketHint?: string
  staffNote?: string
}): Promise<ExtractionResult> {
  if (!aiImportConfigured()) throw new AiImportError('Chưa có khóa Claude API trên máy chủ (ANTHROPIC_API_KEY). Xem hướng dẫn cài khóa.')
  const client = new Anthropic({ maxRetries: 2, timeout: 10 * 60 * 1000 })
  const model = aiImportModel()
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...input.sources.flatMap((s) => s.blocks),
    { type: 'text', text: groupTourUserMessage({ today: input.today, marketHint: input.marketHint, staffNote: input.staffNote, fileNames: input.sources.map((s) => s.name) }) },
  ]
  let message
  try {
    // Streaming: a long Word file can produce a large answer; streaming avoids HTTP timeouts.
    const stream = client.beta.messages.stream({
      model,
      max_tokens: 64000,
      betas: ['server-side-fallback-2026-07-01'],
      // If a safety classifier wrongly declines a travel brochure, the API retries on its recommended model.
      fallbacks: 'default',
      system: [{ type: 'text', text: GROUP_TOUR_SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      output_config: { effort: (process.env.AI_IMPORT_EFFORT as 'low' | 'medium' | 'high' | undefined) || 'high', format: betaZodOutputFormat(aiExtractionSchema) },
      messages: [{ role: 'user', content }],
    })
    message = await stream.finalMessage()
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) throw new AiImportError('Khóa Claude API không hợp lệ hoặc đã bị thu hồi. Hãy tạo khóa mới theo hướng dẫn.')
    if (error instanceof Anthropic.PermissionDeniedError) throw new AiImportError('Tài khoản Claude không có quyền dùng mô hình này.')
    if (error instanceof Anthropic.RateLimitError) throw new AiImportError('Claude đang bận hoặc đã chạm hạn mức chi tiêu tháng. Thử lại sau ít phút, hoặc kiểm tra hạn mức trong Claude Console.')
    if (error instanceof Anthropic.BadRequestError) throw new AiImportError(`Claude không nhận yêu cầu: ${error.message}`)
    if (error instanceof Anthropic.APIConnectionError) throw new AiImportError('Máy chủ không kết nối được tới Claude API. Thử lại sau.')
    if (error instanceof Anthropic.APIError) throw new AiImportError(`Lỗi Claude API (${error.status ?? '?'}): ${error.message}`)
    throw error
  }
  const usage: Usage = {
    inputTokens: message.usage.input_tokens ?? 0,
    outputTokens: message.usage.output_tokens ?? 0,
    cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
  }
  const fallbackUsed = (message.usage.iterations ?? []).some((entry) => entry.type === 'fallback_message')
  const servedBy = message.model || model
  if (message.stop_reason === 'refusal') throw new AiImportError('Claude từ chối đọc file này. Hãy kiểm tra file có đúng là chương trình tour không.', usage)
  if (message.stop_reason === 'max_tokens') throw new AiImportError('File quá dài, câu trả lời bị cắt. Hãy tách file thành từng chương trình rồi tải lại.', usage)
  const parsed = aiExtractionSchema.safeParse(message.parsed_output)
  if (!parsed.success) throw new AiImportError('Câu trả lời của Claude không đúng khuôn. Bấm "Chạy lại".', usage)
  return { extraction: parsed.data, model: servedBy, usage, costUsd: costUsd(servedBy, usage), fallbackUsed }
}
