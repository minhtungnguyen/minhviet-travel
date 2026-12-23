import type { AiErrorCategory, AiErrorCode, ClassifiedAiError } from '@/lib/ai-import/errors'

export type Usage = { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number }

/** Every error AI Import throws on purpose: carries its group and code (lib/ai-import/errors.ts). */
export class AiImportError extends Error {
  constructor(
    readonly category: AiErrorCategory,
    readonly code: AiErrorCode,
    message: string,
    readonly usage?: Usage,
  ) {
    super(message)
  }

  get classified(): ClassifiedAiError {
    return { category: this.category, code: this.code, message: this.message }
  }
}
