'use server'

import { revalidatePath } from 'next/cache'
import { resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { AccessControlService } from '@/modules/access-control/application/access-control.service'
import { SupabaseAccessControlRepository } from '@/modules/access-control/infrastructure/access-control.repository'
import { newRequestId } from '@/shared/http/request-id'
import {
  StaffAccountService,
  type EmployeeUpdateInput,
  type InviteStaffInput,
  type StaffStatusAction,
} from '@/modules/access-control/application/staff-account.service'
import { SupabaseStaffRepository } from '@/modules/access-control/infrastructure/staff.repository'
import { SupabaseStaffAuthAdmin } from '@/modules/access-control/infrastructure/staff-auth-admin'
import { resolveAppUrl } from '@/lib/admin/staff-links'

async function getService() {
  return new AccessControlService(new SupabaseAccessControlRepository(await getServerSupabaseClient()), recordAuditLog)
}

export type ActionResult = { ok: true } | { ok: false; message: string }

async function getStaffService() {
  return new StaffAccountService(
    new SupabaseStaffRepository(await getServerSupabaseClient()),
    new SupabaseStaffAuthAdmin(),
    recordAuditLog,
    resolveAppUrl(),
  )
}

function failure(error: unknown): { ok: false; message: string } {
  return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
}

/** The one-time link is returned to the admin's screen only — never stored, never logged. */
export async function inviteStaffAction(
  input: InviteStaffInput,
): Promise<{ ok: true; userId: string; link: string } | { ok: false; message: string }> {
  try {
    const actor = await resolveActor()
    const result = await (await getStaffService()).invite(actor, input, newRequestId())
    revalidatePath('/admin/users')
    return { ok: true, ...result }
  } catch (error) {
    return failure(error)
  }
}

export async function createPasswordLinkAction(
  userProfileId: string,
): Promise<{ ok: true; link: string } | { ok: false; message: string }> {
  try {
    const actor = await resolveActor()
    const result = await (await getStaffService()).createPasswordLink(actor, userProfileId, newRequestId())
    revalidatePath(`/admin/users/${userProfileId}`)
    return { ok: true, link: result.link }
  } catch (error) {
    return failure(error)
  }
}

export async function changeStaffStatusAction(
  userProfileId: string,
  action: StaffStatusAction,
  reason: string | null,
): Promise<{ ok: true; warning?: string } | { ok: false; message: string }> {
  try {
    const actor = await resolveActor()
    const result = await (await getStaffService()).changeStatus(actor, userProfileId, action, reason, newRequestId())
    revalidatePath(`/admin/users/${userProfileId}`)
    revalidatePath('/admin/users')
    return result.loginBlockFailed
      ? { ok: true, warning: 'Đã đổi trạng thái, nhưng chưa chặn được phiên đăng nhập cũ. Người này vẫn không vào được Admin; thử lại sau ít phút.' }
      : { ok: true }
  } catch (error) {
    return failure(error)
  }
}

export async function resetTwoFactorAction(userProfileId: string, reason: string): Promise<ActionResult> {
  try {
    const actor = await resolveActor()
    await (await getStaffService()).resetTwoFactor(actor, userProfileId, reason, newRequestId())
    revalidatePath(`/admin/users/${userProfileId}`)
    return { ok: true }
  } catch (error) {
    return failure(error)
  }
}

export async function updateEmployeeAction(userProfileId: string, input: EmployeeUpdateInput): Promise<ActionResult> {
  try {
    const actor = await resolveActor()
    await (await getStaffService()).updateEmployee(actor, userProfileId, input, newRequestId())
    revalidatePath(`/admin/users/${userProfileId}`)
    revalidatePath('/admin/users')
    return { ok: true }
  } catch (error) {
    return failure(error)
  }
}

export async function createPositionAction(
  departmentId: string,
  title: string,
): Promise<{ ok: true; position: { id: string; title: string; departmentId: string } } | { ok: false; message: string }> {
  try {
    const actor = await resolveActor()
    const position = await (await getStaffService()).createPosition(actor, departmentId, title, newRequestId())
    return { ok: true, position }
  } catch (error) {
    return failure(error)
  }
}

export async function assignRoleAction(userProfileId: string, roleId: string): Promise<ActionResult> {
  try {
    const actor = await resolveActor()
    const service = await getService()
    await service.assignRole(actor, { userProfileId, roleId, scopes: [] }, newRequestId())
    revalidatePath(`/admin/users/${userProfileId}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

export async function revokeRoleAction(userProfileId: string, roleId: string): Promise<ActionResult> {
  try {
    const actor = await resolveActor()
    const service = await getService()
    await service.revokeRole(actor, { userProfileId, roleId }, newRequestId())
    revalidatePath(`/admin/users/${userProfileId}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

export async function grantWebsiteAccessAction(userProfileId: string, websiteId: string): Promise<ActionResult> {
  try {
    const actor = await resolveActor()
    const service = await getService()
    await service.grantWebsiteAccess(actor, { userProfileId, websiteId }, newRequestId())
    revalidatePath(`/admin/users/${userProfileId}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

export async function revokeWebsiteAccessAction(userProfileId: string, websiteId: string): Promise<ActionResult> {
  try {
    const actor = await resolveActor()
    const service = await getService()
    await service.revokeWebsiteAccess(actor, { userProfileId, websiteId }, newRequestId())
    revalidatePath(`/admin/users/${userProfileId}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
