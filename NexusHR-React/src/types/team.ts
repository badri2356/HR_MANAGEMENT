// Shapes of the answers a manager gets about their team (same fields as the Java DTOs).

// AttendanceSummaryDto.java: for a manager, the backend counts only their own team
export interface AttendanceSummary {
  date: string
  activeEmployee: number
  present: number
  late: number
  halfDay: number
  notCheckedIn: number
}

// LeaveResponseDto.java (only the fields we show)
export interface LeaveRequest {
  id: number
  employeeName: string
  type: 'CASUAL' | 'SICK' | 'EARNED'
  fromDate: string
  toDate: string
  days: number // working days
  reason: string | null
}

// EngagementResponseDto.java: averages from 1 to 5.
// All scores are null when "hidden" is true: fewer than 3 people answered, so an average could reveal who said what.
export interface EngagementScore {
  name: string
  responses: number
  jobSatisfaction: number | null
  managerSupport: number | null
  workLifeBalance: number | null
  careerGrowth: number | null
  engagementPercent: number | null
  hidden: boolean
}

// EngagementResultDto.java
export interface EngagementResults {
  month: string
  company: EngagementScore | null // only for HR and ADMIN
  departments: EngagementScore[] // a manager gets only their own department
}
