// Same names as the AuditAction enum in employee-service. The order is the order in the dropdown.
export const AUDIT_ACTIONS = [
  'LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGOUT', 'PASSWORD_RESET_REQUESTED', 'PASSWORD_CHANGED',
  'USER_ROLES_CHANGED', 'USER_STATUS_CHANGED',
  'EMPLOYEE_CREATED', 'EMPLOYEE_UPDATED', 'EMPLOYEE_APPROVED', 'EMPLOYEE_OFFBOARDED', 'EMPLOYEE_EXITED', 'SALARY_UPDATED',
  'LEAVE_APPROVED', 'LEAVE_REJECTED',
  'PAYROLL_CREATED', 'PAYROLL_PROCESSED', 'PAYROLL_PAID', 'PAYROLL_DELETED',
  'DOCUMENT_VERIFIED',
] as const

// AuditLogResponseDto.java
export interface AuditLog {
  id: number
  userEmail: string
  userRole: string | null // "HR" or "EMPLOYEE,HR". null = nobody was logged in
  action: string
  entityType: string // "EMPLOYEE", "PAYROLL_RUN"...
  entityId: number | null
  details: string | null
  ipAddress: string | null
  createdAt: string // "2026-12-31T09:30:00Z"
}

// Empty text = this filter is off
export interface AuditFilters {
  action: string
  user: string // part of an email address
  from: string // "2026-12-01"
  to: string
}
