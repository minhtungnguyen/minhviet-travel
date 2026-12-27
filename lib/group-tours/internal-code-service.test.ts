import { describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/organization/resolve-website-organization', () => ({ resolveWebsiteOrganizationId: async () => 'org-1' }))
vi.mock('@/shared/auth/guards', () => ({ hasPermission: () => true, requirePermission: () => undefined, requireWebsiteAccess: () => undefined }))

import { GroupTourService } from '@/modules/group-tours/application/group-tour.service'

const WEBSITE = '11111111-1111-4111-8111-111111111111'
const input = { websiteId: WEBSITE, market: 'INTERNATIONAL', slug: 'tour-gia', name: 'Tour giả lập', summary: 'Tóm tắt', durationDays: 4, durationNights: 3, region: 'Trung Quốc', status: 'DRAFT' }

function setup(savedCode?: string) {
  const update = vi.fn(async (..._args: unknown[]) => undefined)
  const create = vi.fn(async (..._args: unknown[]) => 'new-id')
  const repository = {
    findById: async () => ({ ...input, id: 't1', internalCode: savedCode }),
    listInternalCodes: async () => (savedCode ? [savedCode] : []),
    replaceDepartures: async () => undefined,
    update,
    create,
  }
  const service = new GroupTourService(repository as never, {} as never, (async () => undefined) as never)
  return { service, update, create }
}
const actor = { userId: 'u1', organizationId: 'org-1' } as never

describe('GroupTourService: mã nội bộ', () => {
  it('suggests the next MV_ code after an old one', async () => {
    expect(await setup('THS_TQ_005').service.suggestInternalCode(actor, WEBSITE, 'THS', 'TQ')).toBe('MV_THS_TQ_006')
  })

  it('a new tour is always stored with MV_', async () => {
    const { service, create } = setup()
    await service.save(actor, null, { ...input, internalCode: 'THS_TQ_001' }, 'r')
    expect(create.mock.calls[0][0]).toMatchObject({ internalCode: 'MV_THS_TQ_001' })
  })

  it.each([
    ['MV_THS_TQ_001', 'THS_TQ_001'],
    ['THS_TQ_001', 'THS_TQ_001'],
  ])('saved %s, form has %s: saves and keeps the stored code', async (saved, sent) => {
    const { service, update } = setup(saved)
    await service.save(actor, 't1', { ...input, internalCode: sent }, 'r')
    expect(update.mock.calls[0][1]).toMatchObject({ internalCode: saved })
  })

  it.each(['MV_THS_TQ_002', undefined])('refuses to change or clear a saved code (%s)', async (sent) => {
    await expect(setup('MV_THS_TQ_001').service.save(actor, 't1', { ...input, internalCode: sent }, 'r')).rejects.toThrow(/giữ nguyên/)
  })
})
