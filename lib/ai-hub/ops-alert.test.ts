import { describe, expect, it } from 'vitest'
import { buildAiCrashTelegram, buildAiFailureTelegram } from '@/lib/ai-hub/ops-alert'

describe('AI ops alert', () => {
  it('says nothing when everything worked', () => {
    expect(buildAiFailureTelegram('Trợ lý truyền thông', [], 3, 'https://x/admin')).toBeNull()
  })

  it('sends one message for the whole run and escapes HTML', () => {
    const text = buildAiFailureTelegram('Trợ lý truyền thông', [{ what: 'Tour <Trung Quốc>', reason: 'sai khuôn' }, { what: 'Lễ hội', reason: 'hết giờ' }], 3, 'https://x/admin')!
    expect(text).toContain('TRỢ LÝ TRUYỀN THÔNG')
    expect(text).toContain('2/3 việc')
    expect(text).toContain('Tour &lt;Trung Quốc&gt;')
    expect(text).toContain('https://x/admin')
  })

  it('reports a run that could not start', () => {
    expect(buildAiCrashTelegram('Trợ lý', 'timeout', 'https://x')).toContain('Chi tiết: timeout')
  })
})
