import type { LeaveRequest } from './team'

// Shapes of the "my own data" answers from employee-service.
// Each type has the same fields as the Java DTO named above it.

// AttendanceResponseDto.java. LocalTime arrives as text like "09:30:00".
export interface Attendance {
  id: number
  workDate: string
  checkInTime: string
  checkOutTime: string | null // null until check-out
  workedMinutes: number | null
  status: 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LATE'
}

// LeaveBalanceDto.java
export interface LeaveBalance {
  leaveType: 'CASUAL' | 'SICK' | 'EARNED'
  allocated: number
  used: number
  pending: number
  available: number
}

export type LeaveType = LeaveBalance['leaveType']

// LeaveResponseDto.java: one of my own requests
export interface MyLeave extends LeaveRequest {
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
}

// LeaveRequestDto.java: what we send when applying
export interface NewLeave {
  leaveType: LeaveType
  fromDate: string
  toDate: string
  reason: string
}

// PayslipResponseDto.java (only the fields we show)
export interface Payslip {
  id: number
  month: string // "2026-11"
  workingDays: number
  absentDays: number
  grossPay: number
  totalDeduction: number
  netPay: number
}

// GoalResponseDto.java
export interface Goal {
  id: number
  title: string
  progress: number // 0 to 100
  status: 'ON_TRACK' | 'AT_RISK' | 'BEHIND' | 'DONE'
  dueDate: string
}

// EngagementResponseDto.java: my own answers, 1 to 5
export interface PulseAnswer {
  jobSatisfaction: number
  managerSupport: number
  workLifeBalance: number
  careerGrowth: number
}

// NotificationResponseDto.java
export interface Notification {
  id: number
  type: string
  title: string
  message: string
  read: boolean
  createdAt: string
}
