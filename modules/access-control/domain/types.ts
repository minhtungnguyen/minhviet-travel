/**
 * Domain types for identity + RBAC (database/migrations/0005_identity_and_rbac.sql).
 * Combined into one module per sprint-1-implementation-plan.md §2.
 */

export type AccountStatus = 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'DISABLED' | 'TERMINATED'
export type PermissionScopeLevel =
  | 'ORGANIZATION'
  | 'BRAND'
  | 'WEBSITE'
  | 'BUSINESS_UNIT'
  | 'OWN'
  | 'ASSIGNED'
  | 'ALL'

export type UserProfile = {
  id: string
  displayName: string
  avatarMediaId: string | null
  locale: string
  timezone: string
  accountStatus: AccountStatus
  lastLoginAt: string | null
  createdAt: string
}

export type EmployeeProfile = {
  id: string
  userProfileId: string
  employeeCode: string | null
  departmentId: string | null
  positionId: string | null
  officeId: string | null
  managerId: string | null
  hireDate: string | null
}

/**
 * Seeded roles: the 8 Sprint 1 roles plus the 10 travel-company roles from
 * database/seeds/0031_travel_company_roles.sql. Roles are data (table
 * `roles`), so `Role.key` still accepts any string.
 */
export type RoleKey =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'MANAGER'
  | 'SALES'
  | 'BOOKING'
  | 'OPERATION'
  | 'MARKETING'
  | 'VIEWER'
  | 'CEO'
  | 'SALES_MANAGER'
  | 'CUSTOMER_CARE'
  | 'OPS_MANAGER'
  | 'PRODUCT'
  | 'TOUR_GUIDE'
  | 'CHIEF_ACCOUNTANT'
  | 'ACCOUNTANT'
  | 'CONTENT_EDITOR'
  | 'CONTENT_WRITER'

export type Role = {
  id: string
  key: RoleKey | string
  name: string
  description: string | null
  isSystem: boolean
}

export type Permission = {
  id: string
  key: string
  module: string
  action: string
}

export type UserRole = {
  id: string
  userProfileId: string
  roleId: string
  scopes: RoleScope[]
}

export type EntityStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'

export type UserWebsiteAccess = {
  id: string
  userProfileId: string
  websiteId: string
  status: EntityStatus
}

export type OrganizationMembership = {
  id: string
  userProfileId: string
  organizationId: string
  status: EntityStatus
}

export type RoleScope = {
  id: string
  userRoleId: string
  scopeLevel: PermissionScopeLevel
  scopeResourceId: string | null
}
