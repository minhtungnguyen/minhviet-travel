import { describe, expect, it } from 'vitest'
import { allStopped, stoppedReason, type AiSwitchBoard } from '@/lib/ai-hub/switch-rules'

const board = (...switches: [string, boolean, string?][]): AiSwitchBoard => ({ ready: true, switches: switches.map(([key, on, reason = '']) => ({ key, on, reason, updatedAt: '' })) })

describe('AI switches', () => {
  it('an AI without a switch is on, also before the SQL is applied', () => {
    expect(stoppedReason(board(), 'ai-sale')).toBeNull()
    expect(stoppedReason({ ready: false, switches: [] }, 'ai-sale')).toBeNull()
  })
  it('one switch stops one AI and tells staff why', () => {
    const b = board(['ai-sale', false, 'đang kiểm tra giá'])
    expect(stoppedReason(b, 'ai-sale')).toContain('đang kiểm tra giá')
    expect(stoppedReason(b, 'ai-import')).toBeNull()
    expect(allStopped(b)).toBe(false)
  })
  it('the main switch stops every AI, and lifting it leaves the others as they were', () => {
    expect(stoppedReason(board(['all', false], ['ai-sale', true]), 'ai-sale')).toContain('Tất cả AI')
    const b = board(['all', true], ['ai-sale', false])
    expect([stoppedReason(b, 'ai-sale') !== null, stoppedReason(b, 'ai-import')]).toEqual([true, null])
  })
})
