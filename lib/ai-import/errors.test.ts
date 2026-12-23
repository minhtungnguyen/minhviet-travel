import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import Anthropic from '@anthropic-ai/sdk'
import { aiErrorHint, aiErrorLabel, canRetryAfter, decodeJobError, encodeJobError, opensBreaker, usageLimitEndsAt } from '@/lib/ai-import/errors'
import { AiImportError, classifyClaudeError } from '@/lib/ai-import/claude'
import { extractJsonObject, sortBadRequest } from '@/lib/ai-import/json-reply'
import { rowToJob } from '@/lib/ai-import/job-model'

const apiError = (status: number, message = 'x') => Anthropic.APIError.generate(status, { type: 'error', error: { type: 'x', message } }, message, new Headers())

describe('error prefix in ai_import_jobs.error', () => {
  it('round-trips group, code and message', () => {
    const text = encodeJobError({ category: 'config', code: 'auth_invalid', message: 'Khóa Claude API không hợp lệ.' })
    expect(text).toBe('[config:auth_invalid] Khóa Claude API không hợp lệ.')
    expect(decodeJobError(text)).toEqual({ category: 'config', code: 'auth_invalid', message: 'Khóa Claude API không hợp lệ.' })
  })

  it('treats old rows without a prefix as system/unknown and empty as no error', () => {
    expect(decodeJobError('Máy chủ khởi động lại')).toEqual({ category: 'system', code: 'unknown', message: 'Máy chủ khởi động lại' })
    expect(decodeJobError('')).toBeNull()
    expect(decodeJobError(null)).toBeNull()
  })

  it('never stores more than the column allows', () => {
    expect(encodeJobError({ category: 'document', code: 'too_long', message: 'a'.repeat(3000) }).length).toBe(2000)
  })

  it('job rows expose the clean message plus the group', () => {
    const job = rowToJob({ id: 'j', status: 'failed', error: '[provider:overloaded] Claude đang quá tải.' })
    expect(job?.error).toBe('Claude đang quá tải.')
    expect(job?.errorInfo).toEqual({ category: 'provider', code: 'overloaded', message: 'Claude đang quá tải.' })
  })
})

describe('classifying Claude SDK errors by class', () => {
  it.each([
    [401, 'config', 'auth_invalid'],
    [403, 'config', 'model_not_allowed'],
    [404, 'config', 'model_not_found'],
    [429, 'provider', 'rate_limited'],
    [500, 'provider', 'overloaded'],
    [529, 'provider', 'overloaded'],
  ])('HTTP %i → %s/%s', (status, category, code) => {
    const classified = classifyClaudeError(apiError(status))
    expect(classified).toBeInstanceOf(AiImportError)
    expect([classified.category, classified.code]).toEqual([category, code])
  })

  it('a 400 about the credit balance is a config fault, other 400s are about the file', () => {
    expect(classifyClaudeError(apiError(400, 'Your credit balance is too low to access the Anthropic API.')).code).toBe('credit_low')
    expect(classifyClaudeError(apiError(400, 'messages.0.content.1: PDF has too many pages')).category).toBe('document')
  })

  // Real answer on 23/12/2026; it used to be shown as "File chưa đọc được".
  it.each([400, 429])('a reached Console spend limit (HTTP %i) stops the system and never blames the file', (status) => {
    const fault = classifyClaudeError(apiError(status, 'You have reached your specified workspace API usage limits. You will regain access on 2027-01-01 at 00:00 UTC.'))
    expect([fault.category, fault.code]).toEqual(['config', 'usage_limit'])
    expect(fault.message).toContain('07:00 ngày 01/01/2027')
    expect(opensBreaker(fault)).toBe(true)
    expect(aiErrorLabel(fault)).toBe('Hết hạn mức AI')
    expect(aiErrorHint(fault.classified, true)).toContain('Spend limit')
    expect(aiErrorHint(fault.classified, false)).not.toContain('Console')
    const stored = decodeJobError(encodeJobError(fault.classified))
    expect(usageLimitEndsAt(stored!.message)).toBe(Date.parse('2027-01-01T00:00:00Z'))
  })

  it('a spend limit without a date stays closed until someone checks the connection', () => {
    expect(usageLimitEndsAt(classifyClaudeError(apiError(400, 'You have reached your specified API usage limits.')).message)).toBeNull()
  })

  it('a 400 about our own request (schema / grammar) is a system fault, never the file, and does not stop the system', () => {
    const grammar = classifyClaudeError(
      apiError(400, 'The compiled grammar is too large, which would cause performance issues. Simplify your tool schemas or reduce the number of strict tools.'),
    )
    expect(grammar.category).toBe('system')
    expect(grammar.code).toBe('request_invalid')
    expect(opensBreaker(grammar)).toBe(false)
    expect(aiErrorHint(grammar.classified, false)).toContain('không phải lỗi file')
    expect(classifyClaudeError(apiError(400, 'Schema is too complex for compilation.')).code).toBe('request_invalid')
  })

  it('network faults and timeouts are provider faults', () => {
    expect(classifyClaudeError(new Anthropic.APIConnectionError({ message: 'reset' })).code).toBe('network')
    expect(classifyClaudeError(new Anthropic.APIConnectionTimeoutError()).code).toBe('timeout')
  })

  it('keeps errors that were already classified and never leaks a key in the message', () => {
    const own = new AiImportError('document', 'refused', 'Claude từ chối đọc file này.')
    expect(classifyClaudeError(own)).toBe(own)
    expect(classifyClaudeError(apiError(401, 'invalid x-api-key sk-ant-123')).message).not.toContain('sk-ant')
  })
})

describe('cầu dao and hints', () => {
  it('only non-budget config faults stop new uploads', () => {
    expect(opensBreaker({ category: 'config', code: 'auth_invalid' })).toBe(true)
    expect(opensBreaker({ category: 'config', code: 'budget_exhausted' })).toBe(false)
    expect(opensBreaker({ category: 'provider', code: 'overloaded' })).toBe(false)
    expect(opensBreaker({ category: 'document', code: 'no_text' })).toBe(false)
    expect(opensBreaker(null)).toBe(false)
  })

  it('"Chạy lại" waits while the system is stopped', () => {
    expect(canRetryAfter({ breakerOpen: true, budgetExhausted: false })).toBe(false)
    expect(canRetryAfter({ breakerOpen: false, budgetExhausted: true })).toBe(false)
    expect(canRetryAfter({ breakerOpen: false, budgetExhausted: false })).toBe(true)
  })

  it('staff are told the file is fine; approvers get the fix', () => {
    const fault = { category: 'config' as const, code: 'auth_invalid' as const, message: 'Khóa Claude API không hợp lệ.' }
    expect(aiErrorHint(fault, false)).toContain('không phải do file của bạn')
    expect(aiErrorHint(fault, false)).not.toContain('cai-khoa-claude-api')
    expect(aiErrorHint(fault, true)).toContain('Kiểm tra kết nối')
    expect(aiErrorHint({ category: 'document', code: 'no_text', message: '' }, false)).toContain('sửa file')
  })
})

describe('plain JSON answer from Claude', () => {
  it('reads a bare object, a fenced object and an object after a stray sentence', () => {
    expect(extractJsonObject('{"tours":[],"fileNote":null}')).toEqual({ tours: [], fileNote: null })
    expect(extractJsonObject('```json\n{"tours":[],"fileNote":"x"}\n```')).toEqual({ tours: [], fileNote: 'x' })
    expect(extractJsonObject('Đây là kết quả:\n{"tours":[],"fileNote":null}')).toEqual({ tours: [], fileNote: null })
  })

  it('gives undefined (→ "Chạy lại") for text that is not JSON', () => {
    expect(extractJsonObject('Xin lỗi, tôi không đọc được file.')).toBeUndefined()
    expect(extractJsonObject('{"tours": [')).toBeUndefined()
  })

  it('the tour schema can be written into the prompt as JSON Schema', async () => {
    const { z } = await import('zod')
    const { aiExtractionPromptSchema } = await import('@/lib/ai-import/group-tours/ai-schema')
    const text = JSON.stringify(z.toJSONSchema(aiExtractionPromptSchema))
    expect(text).toContain('priceQuote')
    // Photos are chosen by staff, never asked from the AI.
    expect(text).not.toContain('"gallery"')
    expect(text.length).toBeLessThan(20000)
  })

  it('sorts 400 messages', () => {
    expect(sortBadRequest('Your credit balance is too low')).toBe('credit_low')
    expect(sortBadRequest('The compiled grammar is too large')).toBe('request_invalid')
    expect(sortBadRequest('messages.0.content.1: PDF has too many pages')).toBe('rejected_request')
  })
})
