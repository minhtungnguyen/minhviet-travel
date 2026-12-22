import { z } from 'zod'
import { AppError } from '@/shared/errors/app-error'
import { requirePermission, type ActorContext } from '@/shared/auth/guards'
import type { AuditLogger } from '@/modules/audit/domain/types'
import type { AccountStatus } from '@/modules/access-control/domain/types'
import type { StaffRepository, StaffEmployee } from '@/modules/access-control/infrastructure/staff.repository'
import type { StaffAuthAdmin } from '@/modules/access-control/infrastructure/staff-auth-admin'
import { canGrantRole, canManagePerson } from '@/lib/admin/permission-catalog'
import { buildStaffLink, normalizeStaffEmail } from '@/lib/admin/staff-links'

const uuid = z.string().uuid()
const optionalUuid = z.string().uuid().nullable()

export const inviteStaffSchema = z
  .object({
    email: z.string().min(3).max(254),
    displayName: z.string().trim().min(2, 'Nhập họ tên (ít nhất 2 ký tự).').max(120),
    departmentId: optionalUuid,
    positionId: optionalUuid,
    /** The manager's user id (any active staff); stored as their employee row id. */
    managerUserId: optionalUuid,
    employeeCode: z.string().trim().max(50).nullable(),
    hireDate: z.string().date().nullable(),
    roleIds: z.array(uuid).max(10),
  })
  .strict()
export type InviteStaffInput = z.infer<typeof inviteStaffSchema>

export const employeeUpdateSchema = inviteStaffSchema.pick({
  departmentId: true,
  positionId: true,
  managerUserId: true,
  employeeCode: true,
  hireDate: true,
})
export type EmployeeUpdateInput = z.infer<typeof employeeUpdateSchema>

/** What the admin can do to an account. Each maps to one target status. */
export type StaffStatusAction = 'lock' | 'unlock' | 'terminate'
const REASON_REQUIRED: StaffStatusAction[] = ['lock', 'terminate']

function cleanReason(reason: string | null | undefined): string {
  return (reason ?? '').replace(/\s+/g, ' ').trim().slice(0, 300)
}

export class StaffAccountService {
  constructor(
    private readonly repository: StaffRepository,
    private readonly authAdmin: StaffAuthAdmin,
    private readonly auditLogger: AuditLogger,
    private readonly appUrl: string,
  ) {}

  /**
   * Creates the login + profile + roles for a new staff member and returns
   * a one-time link to hand over. Nobody chooses or sees a password: the
   * person sets it themselves after opening the link.
   */
  async invite(actor: ActorContext, raw: InviteStaffInput, requestId: string) {
    requirePermission(actor, 'user.manage')
    const parsed = inviteStaffSchema.safeParse(raw)
    if (!parsed.success) throw AppError.validation(parsed.error.issues[0]?.message ?? 'Thông tin chưa hợp lệ.')
    const input = parsed.data
    const email = normalizeStaffEmail(input.email)
    if (!email) throw AppError.validation('Email chưa đúng định dạng.')
    if (!actor.organizationId) throw AppError.membershipRequired('Tài khoản của bạn chưa thuộc công ty nào.')

    const roles = await this.repository.listRolesWithPermissions()
    const chosen = input.roleIds.map((id) => roles.find((r) => r.id === id))
    if (chosen.some((r) => !r)) throw AppError.validation('Có vai trò không tồn tại.')
    const blocked = chosen.filter((r) => !canGrantRole(r!, r!.permissionKeys, actor))
    if (blocked.length > 0) {
      throw AppError.forbidden(`Bạn không được gán vai trò mạnh hơn quyền của mình: ${blocked.map((r) => r!.name).join(', ')}.`)
    }

    const { userId, tokenHash } = await this.authAdmin.createInvite(email, input.displayName)
    try {
      await this.repository.insertNewStaff({
        userId,
        displayName: input.displayName,
        organizationId: actor.organizationId,
        employee: {
          employeeCode: input.employeeCode || null,
          departmentId: input.departmentId,
          positionId: input.positionId,
          managerId: input.managerUserId ? await this.repository.ensureEmployeeId(input.managerUserId) : null,
          hireDate: input.hireDate,
        },
        roleIds: input.roleIds,
        actorId: actor.userId,
      })
    } catch (error) {
      // Half-finished invite: remove the login so the email can be invited again.
      await this.authAdmin.deleteIdentity(userId).catch(() => {})
      throw error
    }

    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      action: 'staff.invited',
      entityType: 'user_profile',
      entityId: userId,
      requestId,
      source: 'admin-ui',
      reason: `roles=${chosen.map((r) => r!.key).join(',') || '-'}`,
    })

    return { userId, link: buildStaffLink(this.appUrl, tokenHash, 'invite') }
  }

  /** One-time "đặt lại mật khẩu" link; the old password keeps working until the person uses it. */
  async createPasswordLink(actor: ActorContext, userProfileId: string, requestId: string) {
    await this.assertCanManage(actor, userProfileId)
    const staff = await this.repository.findStaff(userProfileId)
    if (!staff) throw AppError.notFound('UserProfile', userProfileId)
    if (['SUSPENDED', 'DISABLED', 'TERMINATED'].includes(staff.accountStatus)) {
      throw AppError.conflict('Tài khoản đang bị khóa. Mở khóa trước rồi mới tạo link.')
    }
    const email = await this.authAdmin.findEmail(userProfileId)
    if (!email) throw AppError.conflict('Tài khoản không có email đăng nhập.')

    const firstTime = staff.accountStatus === 'INVITED' && !staff.lastLoginAt
    const { tokenHash } = await this.authAdmin.createRecovery(email)
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      action: 'staff.password_link_created',
      entityType: 'user_profile',
      entityId: userProfileId,
      requestId,
      source: 'admin-ui',
    })
    // A recovery token also works for someone who never accepted the invite;
    // `firstTime` only changes the wording of the set-password page.
    return { link: buildStaffLink(this.appUrl, tokenHash, 'recovery', firstTime) }
  }

  /**
   * Someone lost their phone and their recovery code. SUPER_ADMIN only, and
   * never on yourself: their password still protects the account until they
   * scan a new QR code.
   */
  async resetTwoFactor(actor: ActorContext, userProfileId: string, reasonRaw: string | null, requestId: string) {
    if (!actor.roles.includes('SUPER_ADMIN')) throw AppError.forbidden('Chỉ SUPER_ADMIN mới đặt lại xác thực 2 lớp cho người khác.')
    await this.assertCanManage(actor, userProfileId)
    const reason = cleanReason(reasonRaw)
    if (reason.length < 3) throw AppError.validation('Ghi ngắn lý do (ví dụ: mất điện thoại, đổi máy).')
    await this.authAdmin.removeTwoFactor(userProfileId)
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      action: 'staff.two_factor_reset',
      entityType: 'user_profile',
      entityId: userProfileId,
      requestId,
      source: 'admin-ui',
      reason: `ly_do=${reason}`,
    })
  }

  async changeStatus(
    actor: ActorContext,
    userProfileId: string,
    action: StaffStatusAction,
    reasonRaw: string | null,
    requestId: string,
  ) {
    const target = await this.assertCanManage(actor, userProfileId)
    const reason = cleanReason(reasonRaw)
    if (REASON_REQUIRED.includes(action) && reason.length < 3) {
      throw AppError.validation('Ghi ngắn lý do (ví dụ: nghỉ phép dài, nghỉ việc, đổi bộ phận).')
    }

    let next: AccountStatus
    if (action === 'unlock') {
      if (!['SUSPENDED', 'DISABLED', 'TERMINATED'].includes(target.accountStatus)) {
        throw AppError.conflict('Tài khoản này đang không bị khóa.')
      }
      next = target.lastLoginAt ? 'ACTIVE' : 'INVITED'
    } else {
      next = action === 'lock' ? 'SUSPENDED' : 'TERMINATED'
      if (target.accountStatus === next) throw AppError.conflict('Tài khoản đã ở trạng thái này.')
      if (target.roleKeys.includes('SUPER_ADMIN') && (await this.repository.countSuperAdmins()) <= 1) {
        throw AppError.conflict('Không thể khóa SUPER_ADMIN cuối cùng.')
      }
    }

    await this.repository.setAccountStatus(userProfileId, next)
    let removedRoles: string[] = []
    if (action === 'terminate') removedRoles = await this.repository.revokeAllRoles(userProfileId)

    let loginNote = ''
    try {
      await this.authAdmin.setBlocked(userProfileId, action !== 'unlock')
    } catch {
      loginNote = '; auth_block=failed'
    }

    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      action: `staff.${action === 'lock' ? 'locked' : action === 'unlock' ? 'unlocked' : 'terminated'}`,
      entityType: 'user_profile',
      entityId: userProfileId,
      requestId,
      source: 'admin-ui',
      reason:
        `status=${target.accountStatus}->${next}` +
        (removedRoles.length ? `; roles_removed=${removedRoles.join(',')}` : '') +
        (reason ? `; ly_do=${reason}` : '') +
        loginNote,
    })

    return { status: next, loginBlockFailed: loginNote !== '' }
  }

  async updateEmployee(actor: ActorContext, userProfileId: string, raw: EmployeeUpdateInput, requestId: string) {
    requirePermission(actor, 'user.manage')
    if (!uuid.safeParse(userProfileId).success) throw AppError.validation('Mã nhân viên không hợp lệ.')
    const parsed = employeeUpdateSchema.safeParse(raw)
    if (!parsed.success) throw AppError.validation(parsed.error.issues[0]?.message ?? 'Thông tin chưa hợp lệ.')
    const { managerUserId, ...rest } = parsed.data
    if (managerUserId === userProfileId) throw AppError.validation('Một người không thể tự quản lý chính mình.')
    const before = await this.repository.findEmployee(userProfileId)
    const next: Omit<StaffEmployee, 'id'> = {
      ...rest,
      employeeCode: rest.employeeCode || null,
      managerId: managerUserId ? await this.repository.ensureEmployeeId(managerUserId) : null,
    }
    await this.repository.upsertEmployee(userProfileId, next)

    const changed = (Object.keys(next) as (keyof typeof next)[]).filter((k) => (before?.[k] ?? null) !== next[k])
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      action: 'staff.profile_updated',
      entityType: 'user_profile',
      entityId: userProfileId,
      requestId,
      source: 'admin-ui',
      reason: changed.length ? `fields=${changed.join(',')}` : 'fields=-',
    })
  }

  async createPosition(actor: ActorContext, departmentId: string, titleRaw: string, requestId: string) {
    requirePermission(actor, 'settings.organization.update')
    const title = titleRaw.replace(/\s+/g, ' ').trim()
    if (!uuid.safeParse(departmentId).success) throw AppError.validation('Chọn phòng ban trước.')
    if (title.length < 2 || title.length > 80) throw AppError.validation('Tên chức vụ 2–80 ký tự.')
    const position = await this.repository.createPosition(departmentId, title)
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      action: 'position.created',
      entityType: 'position',
      entityId: position.id,
      requestId,
      source: 'admin-ui',
    })
    return position
  }

  /**
   * Shared gate for lock / unlock / terminate / password link:
   * user.manage, never yourself, and never someone "stronger" than you
   * (risk R4 — the database adds the SUPER_ADMIN part of this in the
   * guard trigger; the rest is enforced here until policies 0040).
   */
  private async assertCanManage(actor: ActorContext, userProfileId: string) {
    requirePermission(actor, 'user.manage')
    if (!uuid.safeParse(userProfileId).success) throw AppError.validation('Mã nhân viên không hợp lệ.')
    if (userProfileId === actor.userId) throw AppError.forbidden('Bạn không thể tự thao tác trên tài khoản của chính mình.')
    const target = await this.repository.findStaff(userProfileId)
    if (!target) throw AppError.notFound('UserProfile', userProfileId)
    const permissionKeys = await this.repository.effectivePermissionKeys(userProfileId)
    if (!canManagePerson({ roles: target.roleKeys, permissionKeys }, actor)) {
      throw AppError.forbidden('Người này có quyền cao hơn bạn. Chỉ SUPER_ADMIN mới thao tác được.')
    }
    return target
  }
}
