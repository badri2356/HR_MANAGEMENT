import type { CurrentUser } from '../context/AuthContext'

// Same names as RoleName.java in auth-service
export type Role = 'ADMIN' | 'HR' | 'MANAGER' | 'EMPLOYEE'

// Who can open each page. The menu (Layout) and the routes (App) both read this list,
// so they can never disagree.
export const PAGE_ROLES = {
  employees: ['ADMIN', 'HR', 'MANAGER'],
  payroll: ['ADMIN', 'HR'],
  insights: ['ADMIN', 'HR'],
  auditLog: ['ADMIN'],
} as const satisfies Record<string, readonly Role[]>

// The user's roles without the "ROLE_" prefix.
// /api/auth/me sends "EMPLOYEE", but the JWT contains "ROLE_EMPLOYEE", so we accept both.
export function userRoles(user: CurrentUser | null): string[] {
  return (user?.roles ?? []).map((role) => role.replace(/^ROLE_/, ''))
}

// Strongest first. One user can have several roles, e.g. EMPLOYEE + HR.
const ROLE_LABELS: [Role, string][] = [['ADMIN', 'Admin'], ['HR', 'HR'], ['MANAGER', 'Manager'], ['EMPLOYEE', 'Employee']]

// The highest role as readable text, for the sidebar. No known role = empty.
export function topRoleLabel(user: CurrentUser | null) {
  const mine = userRoles(user)
  return ROLE_LABELS.find(([role]) => mine.includes(role))?.[1] ?? ''
}

// True if the user has at least one of the allowed roles.
//
// This only controls what we SHOW. The real protection is @PreAuthorize in the backend.
export function hasAnyRole(user: CurrentUser | null, allowed: readonly Role[]) {
  const mine = userRoles(user)
  return allowed.some((role) => mine.includes(role))
}
