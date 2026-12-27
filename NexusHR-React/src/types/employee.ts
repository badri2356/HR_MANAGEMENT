// Same values as the EmployeeStatus enum in Java
export type EmployeeStatus = 'ONBOARDING' | 'ACTIVE' | 'ON_LEAVE' | 'NOTICE_PERIOD' | 'EXITED'

// Same fields as EmployeeResponseDto.java
// LocalDate arrives as text like "2025-06-02". "| null" = the field can be empty.
export interface Employee {
  id: number
  userId: number | null
  firstName: string
  lastName: string
  employeeCode: string
  phone: string | null
  email: string
  designation: string | null
  employmentType: string | null
  employeeStatus: EmployeeStatus
  joiningDate: string | null
  exitDate: string | null
  departmentId: number | null
  departmentName: string | null
  managerId: number | null
  managerName: string | null
  skills: string[] | null // null in the paged list: the backend only loads skills for one person
}

// DepartmentResponseDto.java
export interface Department {
  id: number
  departmentName: string
}

// EmployeeRequestDto.java
export interface NewEmployee {
  firstName: string
  lastName: string
  email: string
  phone: string | null
  designation: string | null
  joiningDate: string
  employmentType: string
  departmentId: number
  managerId: number | null
}

// ---------- small helpers the pages will use ----------

export function fullName(e: Employee) {
  return `${e.firstName ?? ''} ${e.lastName ?? ''}`.trim() || '—'
}

export function employeeInitials(e: Employee) {
  return ((e.firstName?.[0] ?? '') + (e.lastName?.[0] ?? '')).toUpperCase()
}

// Java enum -> readable text: "FULL_TIME" -> "Full time"
export function enumLabel(value: string | null | undefined) {
  if (!value) return '—'
  const text = value.replaceAll('_', ' ').toLowerCase()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// "NOTICE_PERIOD" -> "Notice period"
export function statusLabel(status: EmployeeStatus) {
  return enumLabel(status)
}

// "2025-06-02" -> "2 Jun 2025"
export function formatDate(value: string | null | undefined) {
  if (!value) return '—'
  return new Date(value + 'T00:00:00').toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

// One day: "28 Dec 2026". Several days: "28 Dec 2026 – 29 Dec 2026"
export function dateRange(from: string, to: string) {
  return from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`
}
