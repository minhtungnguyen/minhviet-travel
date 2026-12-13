import { describe, expect, it } from 'vitest'
import { aiImportAlertKind, buildAiImportAlertTelegram } from '@/lib/ai-import/ops-alert'

describe('aiImportAlertKind', () => {
  const auth = { category: 'config' as const, code: 'auth_invalid' as const, message: 'Khóa sai' }
  it('rings once when the breaker trips', () => {
    expect(aiImportAlertKind(auth, false)).toBe('breaker')
    expect(aiImportAlertKind(auth, true)).toBeNull()
  })
  it('ignores budget, file, provider faults and restart sweeps', () => {
    expect(aiImportAlertKind({ category: 'config', code: 'budget_exhausted', message: '' }, false)).toBeNull()
    expect(aiImportAlertKind({ category: 'document', code: 'too_long', message: '' }, false)).toBeNull()
    expect(aiImportAlertKind({ category: 'provider', code: 'overloaded', message: '' }, false)).toBeNull()
    expect(aiImportAlertKind({ category: 'system', code: 'restart', message: '' }, false)).toBeNull()
  })
  it('rings for every real system fault', () => {
    expect(aiImportAlertKind({ category: 'system', code: 'db_write', message: '' }, true)).toBe('system')
  })
})

describe('buildAiImportAlertTelegram', () => {
  it('escapes file names and links to the job', () => {
    const text = buildAiImportAlertTelegram(
      'breaker',
      { category: 'config', code: 'auth_invalid', message: 'Khóa Claude API không hợp lệ' },
      { id: 'job-1', fileNames: ['a<b>.pdf', 'b.pdf', 'c.pdf', 'd.pdf'] },
      'https://minhviettravel.com/',
    )
    expect(text).toContain('CẦU DAO ĐÃ NGẮT')
    expect(text).toContain('a&lt;b&gt;.pdf, b.pdf, c.pdf (+1)')
    expect(text).toContain('https://minhviettravel.com/admin/nhap-ai/job-1')
  })
})
