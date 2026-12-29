import 'server-only'
import { aiWorker, workerCapUsd } from '@/lib/ai-hub/registry'
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { aiExtractionPromptSchema, aiExtractionSchema, type AiExtraction } from '@/lib/ai-import/group-tours/ai-schema'
import { GROUP_TOUR_SYSTEM_PROMPT, groupTourUserMessage } from '@/lib/ai-import/group-tours/prompt'
import { HOTEL_IMPORT_FORMAT, aiHotelExtractionSchema, type AiHotelExtraction } from '@/lib/ai-import/hotels/ai-schema'
import { HOTEL_SYSTEM_PROMPT, hotelUserMessage } from '@/lib/ai-import/hotels/prompt'
import { PROGRAM_IMPORT_FORMAT, aiProgramExtractionSchema, type AiProgramExtraction } from '@/lib/ai-import/custom-tours/ai-schema'
import { PROGRAM_SYSTEM_PROMPT, programUserMessage } from '@/lib/ai-import/custom-tours/prompt'
import { STUDENT_IMPORT_FORMAT, aiStudentExtractionSchema, type AiStudentExtraction } from '@/lib/ai-import/student-tours/ai-schema'
import { STUDENT_SYSTEM_PROMPT } from '@/lib/ai-import/student-tours/prompt'
import type { PreparedSource } from '@/lib/ai-import/extract'
import { extractJsonObject, isUsageLimit, sortBadRequest } from '@/lib/ai-import/json-reply'
import { usageLimitMessage, type ClassifiedAiError } from '@/lib/ai-import/errors'
import { AiImportError, type Usage } from '@/lib/ai-import/ai-error'
import { assertAiOn } from '@/lib/ai-hub/switches'

export { AiImportError, type Usage }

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
  return workerCapUsd(aiWorker('ai-import'))
}

export function aiImportConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim())
}

export function costUsd(model: string, usage: Usage) {
  const price = PRICES[model] ?? PRICES[AI_IMPORT_DEFAULT_MODEL]
  return (
    (usage.inputTokens * price.input + usage.outputTokens * price.output + usage.cacheReadTokens * price.cacheRead + usage.cacheWriteTokens * price.cacheWrite) /
    1_000_000
  )
}

export type ExtractionResult = { extraction: AiExtraction; model: string; usage: Usage; costUsd: number; fallbackUsed: boolean }

/**
 * Maps a Claude SDK error to a group by its CLASS (never by guessing from the
 * text), most specific class first. The message never contains the key.
 */
export function classifyClaudeError(error: unknown): AiImportError {
  if (error instanceof AiImportError) return error
  if (error instanceof Anthropic.AuthenticationError) return new AiImportError('config', 'auth_invalid', 'Khóa Claude API không hợp lệ hoặc đã bị thu hồi.')
  if (error instanceof Anthropic.PermissionDeniedError) return new AiImportError('config', 'model_not_allowed', 'Tài khoản Claude không có quyền dùng mô hình này.')
  if (error instanceof Anthropic.NotFoundError) return new AiImportError('config', 'model_not_found', `Không tìm thấy mô hình "${aiImportModel()}". Kiểm tra biến AI_IMPORT_MODEL trên máy chủ (ví dụ claude-sonnet-5-5).`)
  if (error instanceof Anthropic.PaymentRequiredError) return new AiImportError('config', 'credit_low', 'Tài khoản Claude hết tín dụng hoặc chạm hạn mức chi tiêu. Kiểm tra trong Claude Console.')
  // Before the status classes: this fault is about money, whatever status it comes with (seen as 400).
  if (error instanceof Anthropic.APIError && isUsageLimit(error.message)) return new AiImportError('config', 'usage_limit', usageLimitMessage(error.message))
  if (error instanceof Anthropic.RateLimitError) return new AiImportError('provider', 'rate_limited', 'Claude đang giới hạn số yêu cầu. Thử lại sau ít phút.')
  if (error instanceof Anthropic.OverloadedError || error instanceof Anthropic.ServiceUnavailableError || error instanceof Anthropic.InternalServerError)
    return new AiImportError('provider', 'overloaded', 'Claude đang quá tải. Thử lại sau ít phút.')
  if (error instanceof Anthropic.APIConnectionTimeoutError || error instanceof Anthropic.RequestTimeoutError || error instanceof Anthropic.GatewayTimeoutError)
    return new AiImportError('provider', 'timeout', 'Claude trả lời quá lâu. Thử lại sau.')
  if (error instanceof Anthropic.APIConnectionError) return new AiImportError('provider', 'network', 'Máy chủ không kết nối được tới Claude API. Thử lại sau.')
  if (error instanceof Anthropic.ContentTooLargeError) return new AiImportError('document', 'too_long', 'File quá lớn để gửi cho Claude. Hãy tách thành file nhỏ hơn.')
  if (error instanceof Anthropic.BadRequestError) {
    const kind = sortBadRequest(error.message)
    // The API answers 400 when the prepaid balance runs out.
    if (kind === 'credit_low') return new AiImportError('config', 'credit_low', 'Tài khoản Claude hết tín dụng hoặc chạm hạn mức chi tiêu. Kiểm tra trong Claude Console.')
    if (kind === 'request_invalid') return new AiImportError('system', 'request_invalid', `Phần mềm gửi yêu cầu sai khuôn cho Claude (${error.message.slice(0, 200)}).`)
    return new AiImportError('document', 'rejected_request', `Claude không nhận nội dung này (${error.message.slice(0, 200)}). Kiểm tra file có hỏng hoặc quá nhiều trang không.`)
  }
  if (error instanceof Anthropic.APIError) return new AiImportError('provider', 'api_error', `Lỗi Claude API (${error.status ?? '?'}). Thử lại sau.`)
  return new AiImportError('system', 'unknown', error instanceof Error ? error.message.slice(0, 500) : 'Lỗi không xác định')
}

/**
 * "Kiểm tra kết nối": asks the API about the configured model (free), then
 * sends one tiny message (well under 0.001 USD). The model lookup alone does
 * not spend money, so it cannot prove that a reached spend limit or an empty
 * balance has been fixed.
 */
export async function checkClaudeConnection(): Promise<{ ok: true; model: string } | { ok: false; error: ClassifiedAiError }> {
  if (!aiImportConfigured()) return { ok: false, error: { category: 'config', code: 'key_missing', message: 'Chưa có khóa Claude API trên máy chủ (ANTHROPIC_API_KEY).' } }
  try {
    const client = new Anthropic({ maxRetries: 1, timeout: 20_000 })
    const info = await client.models.retrieve(aiImportModel())
    await assertAiOn('ai-import')
    await client.messages.create({ model: info.id, max_tokens: 16, messages: [{ role: 'user', content: 'ok' }] })
    return { ok: true, model: info.id }
  } catch (error) {
    return { ok: false, error: classifyClaudeError(error).classified }
  }
}

/**
 * The answer format, written into the (cached) system prompt. Not sent as
 * output_config.format: see lib/ai-import/json-reply.ts for why.
 */
const answerFormat = (schema: z.ZodType) => `Khuôn JSON phải trả về (JSON Schema). Mọi khóa đều phải có mặt; không biết thì ghi null (hoặc [] với mảng). Chỉ trả về một đối tượng JSON, không bọc trong \`\`\`, không thêm chữ nào khác:
${JSON.stringify(z.toJSONSchema(schema))}`
const ANSWER_FORMAT = answerFormat(aiExtractionPromptSchema)

type RawResult = { answer: unknown; model: string; usage: Usage; fallbackUsed: boolean }

/** One streamed call: system prompt (cached) + the files + a short user message. Returns the parsed JSON. */
async function callClaude(system: string, content: Anthropic.Beta.BetaContentBlockParam[], refusedMessage: string): Promise<RawResult> {
  if (!aiImportConfigured()) throw new AiImportError('config', 'key_missing', 'Chưa có khóa Claude API trên máy chủ (ANTHROPIC_API_KEY). Xem hướng dẫn cài khóa.')
  await assertAiOn('ai-import')
  const client = new Anthropic({ maxRetries: 2, timeout: 10 * 60 * 1000 })
  const model = aiImportModel()
  let message
  try {
    // Streaming: a long Word file can produce a large answer; streaming avoids HTTP timeouts.
    const stream = client.beta.messages.stream({
      model,
      max_tokens: 64000,
      betas: ['server-side-fallback-2026-07-01'],
      // If a safety classifier wrongly declines a travel brochure, the API retries on its recommended model.
      fallbacks: 'default',
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      output_config: { effort: (process.env.AI_IMPORT_EFFORT as 'low' | 'medium' | 'high' | undefined) || 'high' },
      messages: [{ role: 'user', content }],
    })
    message = await stream.finalMessage()
  } catch (error) {
    throw classifyClaudeError(error)
  }
  const usage: Usage = {
    inputTokens: message.usage.input_tokens ?? 0,
    outputTokens: message.usage.output_tokens ?? 0,
    cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
  }
  const fallbackUsed = (message.usage.iterations ?? []).some((entry) => entry.type === 'fallback_message')
  if (message.stop_reason === 'refusal') throw new AiImportError('document', 'refused', refusedMessage, usage)
  if (message.stop_reason === 'max_tokens') throw new AiImportError('document', 'too_long', 'File quá dài, câu trả lời bị cắt. Hãy tách file thành từng phần rồi tải lại.', usage)
  const answer = message.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('')
  return { answer: extractJsonObject(answer), model: message.model || model, usage, fallbackUsed }
}

/** Reads the files with Claude and returns the structured draft (not yet checked). */
export async function extractGroupTours(input: {
  sources: PreparedSource[]
  today: string
  marketHint?: string
  staffNote?: string
}): Promise<ExtractionResult> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...input.sources.flatMap((s) => s.blocks),
    { type: 'text', text: groupTourUserMessage({ today: input.today, marketHint: input.marketHint, staffNote: input.staffNote, fileNames: input.sources.map((s) => s.name) }) },
  ]
  const raw = await callClaude(`${GROUP_TOUR_SYSTEM_PROMPT}\n\n${ANSWER_FORMAT}`, content, 'Claude từ chối đọc file này. Hãy kiểm tra file có đúng là chương trình tour không.')
  const parsed = aiExtractionSchema.safeParse(raw.answer)
  if (!parsed.success) throw new AiImportError('provider', 'bad_output', 'Câu trả lời của Claude không đúng khuôn. Bấm "Chạy lại".', raw.usage)
  // Photos are chosen by staff only: whatever the AI wrote there is dropped.
  const extraction: AiExtraction = { ...parsed.data, tours: parsed.data.tours.map((tour) => ({ ...tour, gallery: undefined })) }
  return { extraction, model: raw.model, usage: raw.usage, costUsd: costUsd(raw.model, raw.usage), fallbackUsed: raw.fallbackUsed }
}

const HOTEL_ANSWER_FORMAT = answerFormat(aiHotelExtractionSchema)

export type HotelExtractionResult = { extraction: AiHotelExtraction; model: string; usage: Usage; costUsd: number; fallbackUsed: boolean }

/** Khách sạn & Resort: reads the files (+ the official page text) into hotel spec drafts. */
export async function extractHotels(input: {
  sources: PreparedSource[]
  today: string
  staffNote?: string
  website?: { url: string; text: string | null } | null
}): Promise<HotelExtractionResult> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...input.sources.flatMap((s) => s.blocks),
    ...(input.website?.text ? [{ type: 'text' as const, text: `=== TRANG WEB CHÍNH THỨC: ${input.website.url} ===\n${input.website.text}` }] : []),
    {
      type: 'text',
      text: hotelUserMessage({ today: input.today, staffNote: input.staffNote, fileNames: input.sources.map((s) => s.name), websiteUrl: input.website?.url ?? null, websiteRead: Boolean(input.website?.text) }),
    },
  ]
  const raw = await callClaude(`${HOTEL_SYSTEM_PROMPT}\n\n${HOTEL_ANSWER_FORMAT}`, content, 'Claude từ chối đọc tài liệu này. Hãy kiểm tra file có đúng là tài liệu khách sạn không.')
  const parsed = aiHotelExtractionSchema.safeParse(raw.answer)
  if (!parsed.success) throw new AiImportError('provider', 'bad_output', 'Câu trả lời của Claude không đúng khuôn. Bấm "Chạy lại".', raw.usage)
  return { extraction: { ...parsed.data, format: HOTEL_IMPORT_FORMAT }, model: raw.model, usage: raw.usage, costUsd: costUsd(raw.model, raw.usage), fallbackUsed: raw.fallbackUsed }
}

type ProgramResult<E> = { extraction: E; model: string; usage: Usage; costUsd: number; fallbackUsed: boolean }

/** A programme made for one real group → sample programme drafts, names and prices left out. */
async function readPrograms<E extends object>(system: string, schema: z.ZodType<E>, input: { sources: PreparedSource[]; staffNote?: string }): Promise<ProgramResult<E>> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...input.sources.flatMap((s) => s.blocks),
    { type: 'text', text: programUserMessage({ staffNote: input.staffNote, fileNames: input.sources.map((s) => s.name) }) },
  ]
  const raw = await callClaude(system, content, 'Claude từ chối đọc file này. Hãy kiểm tra file có đúng là chương trình tour không.')
  const parsed = schema.safeParse(raw.answer)
  if (!parsed.success) throw new AiImportError('provider', 'bad_output', 'Câu trả lời của Claude không đúng khuôn. Bấm "Chạy lại".', raw.usage)
  return { extraction: parsed.data, model: raw.model, usage: raw.usage, costUsd: costUsd(raw.model, raw.usage), fallbackUsed: raw.fallbackUsed }
}

const PROGRAM_SYSTEM = `${PROGRAM_SYSTEM_PROMPT}\n\n${answerFormat(aiProgramExtractionSchema)}`
const STUDENT_SYSTEM = `${STUDENT_SYSTEM_PROMPT}\n\n${answerFormat(aiStudentExtractionSchema)}`

/** Tour thiết kế riêng. */
export async function extractPrograms(input: { sources: PreparedSource[]; staffNote?: string }): Promise<ProgramResult<AiProgramExtraction>> {
  const result = await readPrograms(PROGRAM_SYSTEM, aiProgramExtractionSchema, input)
  return { ...result, extraction: { ...result.extraction, format: PROGRAM_IMPORT_FORMAT } }
}

/** Tour học sinh, sinh viên. */
export async function extractStudentPrograms(input: { sources: PreparedSource[]; staffNote?: string }): Promise<ProgramResult<AiStudentExtraction>> {
  const result = await readPrograms(STUDENT_SYSTEM, aiStudentExtractionSchema, input)
  return { ...result, extraction: { ...result.extraction, format: STUDENT_IMPORT_FORMAT } }
}
