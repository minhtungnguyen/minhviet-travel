import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import type { AccountStatus } from '@/modules/access-control/domain/types'

/**
 * Session-client reads/writes behind the "Nhân viên" screen. Every query
 * here runs as the signed-in admin, so RLS (`user.manage`,
 * `auth_can_grant_role`, `guard_user_profile_privileged_columns`,
 * `settings.organization.update`, `audit.read`) stays the real gate —
 * the service layer checks the same rules first only to give a clear
 * Vietnamese message instead of a raw database error.
 */

export type StaffListItem = {
  id: string
  displayName: string
  accountStatus: AccountStatus
  lastLoginAt: string | null
  createdAt: string
  departmentId: string | null
  positionId: string | null
  roleKeys: string[]
  roleNames: string[]
}

export type StaffEmployee = {
  id: string
  employeeCode: string | null
  departmentId: string | null
  positionId: string | null
  managerId: string | null
  hireDate: string | null
}

export type Department = { id: string; name: string; organizationId: string }
export type Position = { id: string; title: string; departmentId: string }
export type ManagerOption = { employeeId: string | null; userProfileId: string; displayName: string }
export type RoleWithPermissions = { id: string; key: string; name: string; description: string | null; permissionKeys: string[] }
export type StaffHistoryItem = {
  id: string
  action: string
  actorUserId: string | null
  reason: string | null
  success: boolean
  createdAt: string
}

export type NewStaffRows = {
  userId: string
  displayName: string
  organizationId: string
  employee: Omit<StaffEmployee, 'id'>
  roleIds: string[]
  actorId: string
}

export interface StaffRepository {
  listStaff(): Promise<StaffListItem[]>
  findStaff(id: string): Promise<StaffListItem | null>
  findEmployee(userProfileId: string): Promise<StaffEmployee | null>
  listRolesWithPermissions(): Promise<RoleWithPermissions[]>
  listPermissionKeys(): Promise<string[]>
  effectivePermissionKeys(userProfileId: string): Promise<string[]>
  listDepartments(): Promise<Department[]>
  listPositions(): Promise<Position[]>
  createPosition(departmentId: string, title: string): Promise<Position>
  listManagerOptions(): Promise<ManagerOption[]>
  insertNewStaff(rows: NewStaffRows): Promise<void>
  upsertEmployee(userProfileId: string, employee: Omit<StaffEmployee, 'id'>): Promise<void>
  /** Creates an empty employee row if missing (never overwrites) and returns its id. */
  ensureEmployeeId(userProfileId: string): Promise<string>
  setAccountStatus(userProfileId: string, status: AccountStatus): Promise<void>
  revokeAllRoles(userProfileId: string): Promise<string[]>
  countSuperAdmins(): Promise<number>
  listHistory(userProfileId: string, limit: number): Promise<StaffHistoryItem[]>
  displayNames(ids: string[]): Promise<Map<string, string>>
}

type RoleJoin = { roles: { key: string; name: string } | null }
type ProfileRow = {
  id: string
  display_name: string
  account_status: string
  last_login_at: string | null
  created_at: string
  employee_profiles: { department_id: string | null; position_id: string | null } | { department_id: string | null; position_id: string | null }[] | null
  user_roles: RoleJoin[] | null
}

const STAFF_SELECT =
  'id, display_name, account_status, last_login_at, created_at, employee_profiles(department_id, position_id), user_roles(roles(key, name))'

function mapStaff(row: ProfileRow): StaffListItem {
  const employee = Array.isArray(row.employee_profiles) ? row.employee_profiles[0] : row.employee_profiles
  const roles = (row.user_roles ?? []).map((r) => r.roles).filter((r): r is { key: string; name: string } => Boolean(r))
  return {
    id: row.id,
    displayName: row.display_name,
    accountStatus: row.account_status as AccountStatus,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    departmentId: employee?.department_id ?? null,
    positionId: employee?.position_id ?? null,
    roleKeys: roles.map((r) => r.key),
    roleNames: roles.map((r) => r.name),
  }
}

export class SupabaseStaffRepository implements StaffRepository {
  constructor(private readonly client: SupabaseClientLike) {}

  async listStaff() {
    const { data, error } = await this.client
      .from('user_profiles')
      .select(STAFF_SELECT)
      .is('deleted_at', null)
      .order('created_at', { ascending: true })
      .limit(500)
    if (error) throw mapDatabaseError(error, 'UserProfile')
    return ((data ?? []) as unknown as ProfileRow[]).map(mapStaff)
  }

  async findStaff(id: string) {
    const { data, error } = await this.client.from('user_profiles').select(STAFF_SELECT).eq('id', id).is('deleted_at', null).maybeSingle()
    if (error) throw mapDatabaseError(error, 'UserProfile')
    return data ? mapStaff(data as unknown as ProfileRow) : null
  }

  async findEmployee(userProfileId: string) {
    const { data, error } = await this.client
      .from('employee_profiles')
      .select('id, employee_code, department_id, position_id, manager_id, hire_date')
      .eq('user_profile_id', userProfileId)
      .maybeSingle()
    if (error) throw mapDatabaseError(error, 'EmployeeProfile')
    if (!data) return null
    return {
      id: data.id,
      employeeCode: data.employee_code,
      departmentId: data.department_id,
      positionId: data.position_id,
      managerId: data.manager_id,
      hireDate: data.hire_date,
    }
  }

  async listRolesWithPermissions() {
    const { data, error } = await this.client
      .from('roles')
      .select('id, key, name, description, role_permissions(permissions(key))')
      .order('name')
    if (error) throw mapDatabaseError(error, 'Role')
    type Row = { id: string; key: string; name: string; description: string | null; role_permissions: { permissions: { key: string } | null }[] | null }
    return ((data ?? []) as unknown as Row[]).map((r) => ({
      id: r.id,
      key: r.key,
      name: r.name,
      description: r.description,
      permissionKeys: (r.role_permissions ?? []).map((rp) => rp.permissions?.key).filter((k): k is string => Boolean(k)),
    }))
  }

  async listPermissionKeys() {
    const { data, error } = await this.client.from('permissions').select('key')
    if (error) throw mapDatabaseError(error, 'Permission')
    return (data ?? []).map((p) => p.key)
  }

  async effectivePermissionKeys(userProfileId: string) {
    const { data, error } = await this.client
      .from('user_roles')
      .select('roles(role_permissions(permissions(key)))')
      .eq('user_profile_id', userProfileId)
    if (error) throw mapDatabaseError(error, 'UserRole')
    type Row = { roles: { role_permissions: { permissions: { key: string } | null }[] } | null }
    const keys = new Set<string>()
    for (const row of (data ?? []) as unknown as Row[]) {
      for (const rp of row.roles?.role_permissions ?? []) if (rp.permissions?.key) keys.add(rp.permissions.key)
    }
    return [...keys]
  }

  async listDepartments() {
    const { data, error } = await this.client.from('departments').select('id, name, organization_id').eq('status', 'ACTIVE').order('name')
    if (error) throw mapDatabaseError(error, 'Department')
    return (data ?? []).map((d) => ({ id: d.id, name: d.name, organizationId: d.organization_id }))
  }

  async listPositions() {
    const { data, error } = await this.client.from('positions').select('id, title, department_id').eq('status', 'ACTIVE').order('level', { nullsFirst: false }).order('title')
    if (error) throw mapDatabaseError(error, 'Position')
    return (data ?? []).map((p) => ({ id: p.id, title: p.title, departmentId: p.department_id }))
  }

  async createPosition(departmentId: string, title: string) {
    const { data, error } = await this.client
      .from('positions')
      .insert({ department_id: departmentId, title })
      .select('id, title, department_id')
      .single()
    if (error) throw mapDatabaseError(error, 'Position')
    return { id: data.id, title: data.title, departmentId: data.department_id }
  }

  async listManagerOptions() {
    const { data, error } = await this.client
      .from('user_profiles')
      .select('id, display_name, account_status, employee_profiles(id)')
      .is('deleted_at', null)
      .in('account_status', ['INVITED', 'ACTIVE'])
    if (error) throw mapDatabaseError(error, 'UserProfile')
    type Row = { id: string; display_name: string; employee_profiles: { id: string } | { id: string }[] | null }
    return ((data ?? []) as unknown as Row[])
      .map((r) => {
        const emp = Array.isArray(r.employee_profiles) ? r.employee_profiles[0] : r.employee_profiles
        return { employeeId: emp?.id ?? null, userProfileId: r.id, displayName: r.display_name }
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi'))
  }

  async ensureEmployeeId(userProfileId: string) {
    const existing = await this.findEmployee(userProfileId)
    if (existing) return existing.id
    const { data, error } = await this.client
      .from('employee_profiles')
      .insert({ user_profile_id: userProfileId })
      .select('id')
      .single()
    if (error) throw mapDatabaseError(error, 'EmployeeProfile')
    return data.id
  }

  async insertNewStaff(rows: NewStaffRows) {
    const profile = await this.client
      .from('user_profiles')
      .insert({ id: rows.userId, display_name: rows.displayName, account_status: 'INVITED' })
    if (profile.error) throw mapDatabaseError(profile.error, 'UserProfile')

    const membership = await this.client
      .from('user_organization_memberships')
      .insert({ user_profile_id: rows.userId, organization_id: rows.organizationId, status: 'ACTIVE' })
    if (membership.error) throw mapDatabaseError(membership.error, 'OrganizationMembership')

    await this.upsertEmployee(rows.userId, rows.employee)

    if (rows.roleIds.length > 0) {
      const roles = await this.client
        .from('user_roles')
        .insert(rows.roleIds.map((roleId) => ({ user_profile_id: rows.userId, role_id: roleId, created_by: rows.actorId })))
      if (roles.error) throw mapDatabaseError(roles.error, 'UserRole')
    }
  }

  async upsertEmployee(userProfileId: string, employee: Omit<StaffEmployee, 'id'>) {
    const { error } = await this.client.from('employee_profiles').upsert(
      {
        user_profile_id: userProfileId,
        employee_code: employee.employeeCode,
        department_id: employee.departmentId,
        position_id: employee.positionId,
        manager_id: employee.managerId,
        hire_date: employee.hireDate,
      },
      { onConflict: 'user_profile_id' },
    )
    if (error) throw mapDatabaseError(error, 'EmployeeProfile')
  }

  async setAccountStatus(userProfileId: string, status: AccountStatus) {
    const { error } = await this.client.from('user_profiles').update({ account_status: status }).eq('id', userProfileId)
    if (error) throw mapDatabaseError(error, 'UserProfile')
  }

  async revokeAllRoles(userProfileId: string) {
    const { data, error } = await this.client
      .from('user_roles')
      .delete()
      .eq('user_profile_id', userProfileId)
      .select('roles(key)')
    if (error) throw mapDatabaseError(error, 'UserRole')
    return ((data ?? []) as unknown as RoleJoin[]).map((r) => r.roles?.key).filter((k): k is string => Boolean(k))
  }

  async countSuperAdmins() {
    const { count, error } = await this.client
      .from('user_roles')
      .select('roles!inner(key)', { count: 'exact', head: true })
      .eq('roles.key', 'SUPER_ADMIN')
    if (error) throw mapDatabaseError(error, 'UserRole')
    return count ?? 0
  }

  async listHistory(userProfileId: string, limit: number) {
    // Older rows name the target only inside `reason` ("target_user=<id>"),
    // newer staff rows use entity_id — read both.
    const { data, error } = await this.client
      .from('audit_logs')
      .select('id, action, actor_user_id, reason, success, created_at')
      .or(`entity_id.eq.${userProfileId},reason.ilike.*target_user=${userProfileId}*`)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw mapDatabaseError(error, 'AuditLog')
    return (data ?? []).map((r) => ({
      id: r.id,
      action: r.action,
      actorUserId: r.actor_user_id,
      reason: r.reason,
      success: r.success,
      createdAt: r.created_at,
    }))
  }

  async displayNames(ids: string[]) {
    const unique = [...new Set(ids.filter(Boolean))]
    if (unique.length === 0) return new Map<string, string>()
    const { data, error } = await this.client.from('user_profiles').select('id, display_name').in('id', unique)
    if (error) throw mapDatabaseError(error, 'UserProfile')
    return new Map((data ?? []).map((r) => [r.id, r.display_name]))
  }
}
