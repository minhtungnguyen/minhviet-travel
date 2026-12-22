import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import type { z } from 'zod'
import { classifyClaudeError, costUsd } from '@/lib/ai-import/claude'
import { AiImportError, type Usage } from '@/lib/ai-import/ai-error'
import { extractJsonObject } from '@/lib/ai-import/json-reply'
import { assertAiOn } from '@/lib/ai-hub/switches'
import type { AiWorkerKey } from '@/lib/ai-hub/registry'

export type AiSpend = { model: string; usage: Usage; costUsd: number }

const spendOfError = new WeakMap<object, AiSpend>()
/** What a failed call still cost, so the monthly cap stays true. */
export const failedSpend = (error: unknown): AiSpend | null => (error && typeof error === 'object' ? (spendOfError.get(error) ?? null) : null)

/**
 * One short Claude call that answers in JSON, for AIs a person is waiting on.
 * Every AI built on it is behind its switch and "Dừng tất cả AI" without
 * writing any code for it. The answer is checked against `schema`.
 */
export async function askClaudeJson<T>(
  worker: AiWorkerKey,
  input: { model: string; system: string; user: string; schema: z.ZodType<T>; effort?: 'low' | 'medium' | 'high'; maxTokens?: number },
): Promise<{ answer: T; spend: AiSpend }> {
  if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new AiImportError('config', 'key_missing', 'Chưa có khóa Claude API trên máy chủ (ANTHROPIC_API_KEY).')
  await assertAiOn(worker)
  // Under Nginx's 60 seconds: the person sees our message, not a gateway error.
  const client = new Anthropic({ maxRetries: 0, timeout: 50_000 })
  let message
  try {
    message = await client.beta.messages
      .stream({
        model: input.model,
        max_tokens: input.maxTokens ?? 4000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: [{ type: 'text', text: input.system, cache_control: { type: 'ephemeral' } }],
        output_config: { effort: input.effort ?? 'low' },
        messages: [{ role: 'user', content: input.user }],
      })
      .finalMessage()
  } catch (error) {
    throw classifyClaudeError(error)
  }
  const usage: Usage = {
    inputTokens: message.usage.input_tokens ?? 0,
    outputTokens: message.usage.output_tokens ?? 0,
    cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
  }
  const model = message.model || input.model
  const spend: AiSpend = { model, usage, costUsd: Number(costUsd(model, usage).toFixed(4)) }
  const failed = (error: AiImportError) => {
    spendOfError.set(error, spend)
    return error
  }
  if (message.stop_reason === 'refusal') throw failed(new AiImportError('document', 'refused', 'Claude từ chối trả lời nội dung này. Thử viết lại yêu cầu ngắn gọn hơn.', usage))
  if (message.stop_reason === 'max_tokens') throw failed(new AiImportError('provider', 'too_long', 'Câu trả lời của AI bị cắt vì quá dài. Bấm thử lại.', usage))
  const text = message.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
  const parsed = input.schema.safeParse(extractJsonObject(text))
  if (!parsed.success) throw failed(new AiImportError('provider', 'bad_output', 'Câu trả lời của AI không đúng khuôn. Bấm thử lại.', usage))
  return { answer: parsed.data, spend }
}
