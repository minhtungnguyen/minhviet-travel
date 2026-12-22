import { describe, expect, it, vi } from 'vitest'
import type { ActorContext } from '@/shared/auth/guards'
import { StaffAccountService } from '@/modules/access-control/application/staff-account.service'
import type { StaffRepository, StaffListItem } from '@/modules/access-control/infrastructure/staff.repository'
import type { StaffAuthAdmin } from '@/modules/access-control/infrastructure/staff-auth-admin'

const ADMIN_ID = '11111111-1111-4111-8111-111111111111'
const TARGET_ID = '22222222-2222-4222-8222-222222222222'
const CEO_ID = '33333333-3333-4333-8333-333333333333'
const ROLE_WRITER = '44444444-4444-4444-8444-444444444444'
const ROLE_CEO = '55555555-5555-4555-8555-555555555555'

function actor(overrides: Partial<ActorContext> = {}): ActorContext {
  return {
    userId: ADMIN_ID,
    organizationId: 'org-1',
    roles: ['ADMIN'],
    permissions: new Set(['user.manage', 'content.article.read', 'content.article.create']),
    websiteIds: [],
    accountStatus: 'ACTIVE',
    ...overrides,
  }
}

function staff(id: string, roleKeys: string[], extra: Partial<StaffListItem> = {}): StaffListItem {
  return {
    id,
    displayName: 'Người ' + id.slice(0, 2),
    accountStatus: 'ACTIVE',
    lastLoginAt: '2026-12-01T00:00:00Z',
    createdAt: '2026-11-01T00:00:00Z',
    departmentId: null,
    positionId: null,
    roleKeys,
    roleNames: roleKeys,
    ...extra,
  }
}

function setup(overrides: Partial<StaffRepository> = {}) {
  const people: Record<string, { s: StaffListItem; perms: string[] }> = {
    [TARGET_ID]: { s: staff(TARGET_ID, ['CONTENT_WRITER']), perms: ['content.article.read'] },
    [CEO_ID]: { s: staff(CEO_ID, ['CEO']), perms: ['finance.cost.read'] },
  }
  const repo: StaffRepository = {
    listStaff: async () => [],
    findStaff: async (id) => people[id]?.s ?? null,
    findEmployee: async () => null,
    listRolesWithPermissions: async () => [
      { id: ROLE_WRITER, key: 'CONTENT_WRITER', name: 'Người viết bài', description: null, permissionKeys: ['content.article.read', 'content.article.create'] },
      { id: ROLE_CEO, key: 'CEO', name: 'CEO', description: null, permissionKeys: ['finance.cost.read'] },
    ],
    listPermissionKeys: async () => [],
    effectivePermissionKeys: async (id) => people[id]?.perms ?? [],
    listDepartments: async () => [],
    listPositions: async () => [],
    createPosition: async () => ({ id: 'p', title: 't', departmentId: 'd' }),
    listManagerOptions: async () => [],
    insertNewStaff: vi.fn(async () => {}),
    upsertEmployee: vi.fn(async () => {}),
    ensureEmployeeId: async () => 'emp-1',
    setAccountStatus: vi.fn(async () => {}),
    revokeAllRoles: vi.fn(async () => ['CONTENT_WRITER']),
    countSuperAdmins: async () => 1,
    listHistory: async () => [],
    displayNames: async () => new Map(),
    ...overrides,
  }
  const auth: StaffAuthAdmin = {
    createInvite: vi.fn(async () => ({ userId: TARGET_ID, tokenHash: 'hash-1' })),
    createRecovery: vi.fn(async () => ({ tokenHash: 'hash-2' })),
    setBlocked: vi.fn(async () => {}),
    deleteIdentity: vi.fn(async () => {}),
    findEmail: async () => 'a@b.vn',
    removeTwoFactor: vi.fn(async () => {}),
  }
  const audit = vi.fn(async () => {})
  return { repo, auth, audit, service: new StaffAccountService(repo, auth, audit, 'https://minhviettravel.com') }
}

const invite = {
  email: 'Moi@CongTy.vn',
  displayName: 'Nhân viên mới',
  departmentId: null,
  positionId: null,
  managerUserId: null,
  employeeCode: null,
  hireDate: null,
  roleIds: [ROLE_WRITER],
}

describe('StaffAccountService.invite', () => {
  it('creates login + rows and returns a one-time link, never a password', async () => {
    const { service, auth, repo, audit } = setup()
    const result = await service.invite(actor(), invite, 'req')
    expect(auth.createInvite).toHaveBeenCalledWith('moi@congty.vn', 'Nhân viên mới')
    expect(repo.insertNewStaff).toHaveBeenCalledWith(expect.objectContaining({ userId: TARGET_ID, roleIds: [ROLE_WRITER], organizationId: 'org-1' }))
    expect(result.link).toContain('/auth/confirm?token_hash=hash-1&type=invite')
    expect(JSON.stringify(audit.mock.calls)).not.toContain('hash-1')
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'staff.invited', reason: 'roles=CONTENT_WRITER' }))
  })

  it('refuses roles stronger than the admin before creating any login', async () => {
    const { service, auth } = setup()
    await expect(service.invite(actor(), { ...invite, roleIds: [ROLE_CEO] }, 'req')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(auth.createInvite).not.toHaveBeenCalled()
  })

  it('requires user.manage', async () => {
    const { service } = setup()
    await expect(service.invite(actor({ permissions: new Set() }), invite, 'req')).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('removes the half-created login if saving the profile fails', async () => {
    const { service, auth } = setup({ insertNewStaff: async () => { throw new Error('rls') } })
    await expect(service.invite(actor(), invite, 'req')).rejects.toThrow('rls')
    expect(auth.deleteIdentity).toHaveBeenCalledWith(TARGET_ID)
  })

  it('rejects a malformed email', async () => {
    const { service } = setup()
    await expect(service.invite(actor(), { ...invite, email: 'a@b.com;c@d.com' }, 'req')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })
})

describe('StaffAccountService.changeStatus', () => {
  it('locks immediately: status + login block + audit with reason', async () => {
    const { service, repo, auth, audit } = setup()
    await service.changeStatus(actor(), TARGET_ID, 'lock', 'nghỉ phép dài', 'req')
    expect(repo.setAccountStatus).toHaveBeenCalledWith(TARGET_ID, 'SUSPENDED')
    expect(auth.setBlocked).toHaveBeenCalledWith(TARGET_ID, true)
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'staff.locked', reason: 'status=ACTIVE->SUSPENDED; ly_do=nghỉ phép dài' }))
  })

  it('terminate also removes every role', async () => {
    const { service, repo, audit } = setup()
    await service.changeStatus(actor(), TARGET_ID, 'terminate', 'nghỉ việc', 'req')
    expect(repo.setAccountStatus).toHaveBeenCalledWith(TARGET_ID, 'TERMINATED')
    expect(repo.revokeAllRoles).toHaveBeenCalledWith(TARGET_ID)
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ reason: expect.stringContaining('roles_removed=CONTENT_WRITER') }))
  })

  it('needs a reason to lock', async () => {
    const { service } = setup()
    await expect(service.changeStatus(actor(), TARGET_ID, 'lock', ' ', 'req')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('an ADMIN cannot lock the CEO (R4)', async () => {
    const { service, repo } = setup()
    await expect(service.changeStatus(actor(), CEO_ID, 'lock', 'thử', 'req')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(repo.setAccountStatus).not.toHaveBeenCalled()
  })

  it('nobody can lock themselves', async () => {
    const { service } = setup()
    await expect(service.changeStatus(actor(), ADMIN_ID, 'lock', 'thử', 'req')).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('unlock returns a never-signed-in person to INVITED and lifts the block', async () => {
    const { service, repo, auth } = setup({
      findStaff: async () => staff(TARGET_ID, [], { accountStatus: 'SUSPENDED', lastLoginAt: null }),
      effectivePermissionKeys: async () => [],
    })
    const result = await service.changeStatus(actor(), TARGET_ID, 'unlock', null, 'req')
    expect(result.status).toBe('INVITED')
    expect(repo.setAccountStatus).toHaveBeenCalledWith(TARGET_ID, 'INVITED')
    expect(auth.setBlocked).toHaveBeenCalledWith(TARGET_ID, false)
  })

  it('reports (does not hide) a failed login block', async () => {
    const { service, auth, audit } = setup()
    vi.mocked(auth.setBlocked).mockRejectedValueOnce(new Error('down'))
    const result = await service.changeStatus(actor(), TARGET_ID, 'lock', 'nghỉ phép', 'req')
    expect(result.loginBlockFailed).toBe(true)
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ reason: expect.stringContaining('auth_block=failed') }))
  })

  it('cannot lock the last SUPER_ADMIN', async () => {
    const { service } = setup({ findStaff: async () => staff(TARGET_ID, ['SUPER_ADMIN']) })
    await expect(
      service.changeStatus(actor({ roles: ['SUPER_ADMIN'] }), TARGET_ID, 'lock', 'thử khóa', 'req'),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
  })
})

describe('StaffAccountService.createPasswordLink', () => {
  it('returns a recovery link and audits without the token', async () => {
    const { service, audit } = setup()
    const { link } = await service.createPasswordLink(actor(), TARGET_ID, 'req')
    expect(link).toContain('type=recovery')
    expect(JSON.stringify(audit.mock.calls)).not.toContain('hash-2')
  })
  it('refuses for a locked account', async () => {
    const { service } = setup({ findStaff: async () => staff(TARGET_ID, [], { accountStatus: 'SUSPENDED' }), effectivePermissionKeys: async () => [] })
    await expect(service.createPasswordLink(actor(), TARGET_ID, 'req')).rejects.toMatchObject({ code: 'CONFLICT' })
  })
})

describe('StaffAccountService.resetTwoFactor', () => {
  const superAdmin = () => actor({ roles: ['SUPER_ADMIN'] })

  it('SUPER_ADMIN removes it for someone else and the reason is audited', async () => {
    const { service, auth, audit } = setup()
    await service.resetTwoFactor(superAdmin(), TARGET_ID, 'mất điện thoại', 'req')
    expect(auth.removeTwoFactor).toHaveBeenCalledWith(TARGET_ID)
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'staff.two_factor_reset', reason: 'ly_do=mất điện thoại' }))
  })
  it('refuses ADMIN, a missing reason, and your own account', async () => {
    const { service, auth } = setup()
    await expect(service.resetTwoFactor(actor(), TARGET_ID, 'mất máy', 'req')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(service.resetTwoFactor(superAdmin(), TARGET_ID, ' ', 'req')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await expect(service.resetTwoFactor(superAdmin(), ADMIN_ID, 'mất máy', 'req')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(auth.removeTwoFactor).not.toHaveBeenCalled()
  })
})

describe('StaffAccountService.updateEmployee', () => {
  it('stores the manager as their employee row and logs changed field names only', async () => {
    const { service, repo, audit } = setup()
    await service.updateEmployee(
      actor(),
      TARGET_ID,
      { departmentId: null, positionId: null, managerUserId: CEO_ID, employeeCode: '', hireDate: null },
      'req',
    )
    expect(repo.upsertEmployee).toHaveBeenCalledWith(TARGET_ID, expect.objectContaining({ managerId: 'emp-1', employeeCode: null }))
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ reason: 'fields=managerId' }))
  })
  it('a person cannot manage themselves', async () => {
    const { service } = setup()
    await expect(
      service.updateEmployee(actor(), TARGET_ID, { departmentId: null, positionId: null, managerUserId: TARGET_ID, employeeCode: null, hireDate: null }, 'req'),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })
})
