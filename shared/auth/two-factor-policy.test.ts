import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { mustTurnOnTwoFactor } from '@/shared/auth/two-factor-policy'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import type { ActorContext } from '@/shared/auth/guards'

type Position = { title: string; level: number | null } | null

function clientWith(result: { data: { positions: Position } | null; error: unknown }) {
  const maybeSingle = vi.fn().mockResolvedValue(result)
  const from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }))
  return { client: { from } as unknown as SupabaseClientLike, from }
}

const actor = (...roles: string[]) => ({ userId: 'u1', roles }) as ActorContext
const position = (value: Position) => clientWith({ data: { positions: value }, error: null })

afterEach(() => vi.unstubAllEnvs())

describe('who must turn two-factor on', () => {
  it('decides by role without reading the staff profile', async () => {
    const { client, from } = position(null)
    expect(await mustTurnOnTwoFactor(client, actor('SALES_MANAGER'))).toBe(true)
    expect(from).not.toHaveBeenCalled()
  })

  it('catches a department head whose role is the same as the team', async () => {
    expect(await mustTurnOnTwoFactor(position({ title: 'Trưởng phòng', level: 1 }).client, actor('MARKETING'))).toBe(true)
  })

  it('leaves deputies, staff and people without a staff profile alone', async () => {
    expect(await mustTurnOnTwoFactor(position({ title: 'Phó phòng', level: 2 }).client, actor('MARKETING'))).toBe(false)
    expect(await mustTurnOnTwoFactor(position(null).client, actor('MARKETING'))).toBe(false)
    expect(await mustTurnOnTwoFactor(clientWith({ data: null, error: null }).client, actor('SALES'))).toBe(false)
  })

  it('refuses rather than lets a head through when the profile cannot be read', async () => {
    await expect(mustTurnOnTwoFactor(clientWith({ data: null, error: { message: 'x' } }).client, actor('MARKETING'))).rejects.toMatchObject({ code: 'INTERNAL_ERROR' })
  })

  it('asks nobody when the server relaxes the mode', async () => {
    vi.stubEnv('ADMIN_MFA_MODE', 'optional')
    const { client, from } = position({ title: 'Trưởng phòng', level: 1 })
    expect(await mustTurnOnTwoFactor(client, actor('SUPER_ADMIN'))).toBe(false)
    expect(from).not.toHaveBeenCalled()
  })
})
