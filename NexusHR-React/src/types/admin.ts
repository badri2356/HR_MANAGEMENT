// Shapes of the company-wide answers, only for HR and ADMIN (same fields as the Java DTOs).

// AdminDashboardDto.java (only the fields we show)
export interface AdminDashboard {
  headCount: {
    total: number // without people who left
    byStatus: Record<string, number | undefined> // { "ACTIVE": 5, "ONBOARDING": 2 }
    byDepartment: Record<string, number>
  }
  attritionSummary: {
    high: number
    medium: number
    low: number
    topAtRisk: AttritionRisk[] // the 3 highest scores
  }
}

// AttritionInsightDto.java (only the fields we show)
export interface AttritionRisk {
  employeeId: number
  employeeName: string
  departmentName: string | null
  score: number // 0 to 100, higher = more likely to leave
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH'
  attendanceRate: number | null // null = no attendance data yet
  goalProgress: number | null // null = no goals
  reasons: string[] // the rules' own reasons, always there, also without the AI
}

// AttritionPrediction.java
export interface AttritionPrediction {
  employeeId: number
  reasons: string[]
  recommendation: string | null // null = no answer in time, see getAttritionPrediction
  source: 'AI' | 'RULES' // RULES = the AI was not available, so the backend used its own text
}

// SkillGapDto.java (only the fields we show)
export interface SkillGap {
  departmentId: number
  departmentName: string
  employeeCount: number
  requiredSkills: string[]
  missingSkills: string[] // nobody has it
  singlePersonSkills: string[] // only one person has it
  percentage: number
}

// PayrollRunResponseDto.java (only the fields we show)
export interface PayrollRun {
  id: number
  month: string // "2026-11"
  status: 'DRAFT' | 'PROCESSED' | 'PAID'
  employeeCount: number
  totalGross: number
  totalDeduction: number
  totalNet: number
  payslips: RunPayslip[] // only filled by GET /runs/{id} and right after creating
  skippedEmployees: string[] // "Name (reason)", only filled right after creating
}

// PayslipResponseDto.java (only the fields we show)
export interface RunPayslip {
  id: number
  employeeName: string
  workingDays: number
  absentDays: number
  halfDays: number // each one loses half a day's pay
  grossPay: number
  totalDeduction: number
  netPay: number
}

// SalaryStructureResponseDto.java, per month
export interface Salary {
  basic: number
  hra: number
  allowances: number
  grossMonthly: number
  pfApplicable: boolean
}
