import { describe, expect, it } from 'vitest'
import { nextInternalCode, withInternalCodePrefix } from '@/lib/group-tours/pricing'
import { internalTourCodeSchema } from '@/modules/group-tours/schemas/group-tour.schema'

describe('mã tour nội bộ MV_', () => {
  it('starts every new code with MV_', () => {
    expect(nextInternalCode('THS', 'TQ', [])).toBe('MV_THS_TQ_001')
  })

  it('keeps counting from old codes without MV_ and new codes with it', () => {
    expect(nextInternalCode('THS', 'TQ', ['THS_TQ_005'])).toBe('MV_THS_TQ_006')
    expect(nextInternalCode('THS', 'TQ', ['THS_TQ_005', 'MV_THS_TQ_006', 'MV_THS_HK_009', 'MV_ATHS_TQ_020'])).toBe('MV_THS_TQ_007')
  })

  it('adds the prefix once, also for a supplier called MV', () => {
    expect(withInternalCodePrefix('THS_TQ_001')).toBe('MV_THS_TQ_001')
    expect(withInternalCodePrefix('MV_THS_TQ_001')).toBe('MV_THS_TQ_001')
    expect(withInternalCodePrefix('MV_TQ_001')).toBe('MV_MV_TQ_001')
    expect(nextInternalCode('MV', 'TQ', ['MV_TQ_001'])).toBe('MV_MV_TQ_002')
  })

  it('reads both formats and refuses anything else', () => {
    for (const ok of ['THS_TQ_001', 'MV_THS_TQ_001']) expect(internalTourCodeSchema.safeParse(ok).success).toBe(true)
    for (const bad of ['mv_THS_TQ_001', 'XX_THS_TQ_001', 'MV-THS_TQ_001', 'MV_THS_TQ_1']) expect(internalTourCodeSchema.safeParse(bad).success).toBe(false)
  })
})
