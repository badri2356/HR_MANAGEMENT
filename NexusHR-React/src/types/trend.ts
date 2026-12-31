// RatingTrendPoint.java: one month
export interface RatingTrendPoint {
  month: string // "2026-12"
  averageRating: number | null // 1 to 5, null = no review in this month
  reviews: number
}

// ManagerDashboardDto.java: numbers of the manager's own team
export interface ManagerDashboardData {
  teamSize: number
  onLeaveToday: number
  pendingLeaveRequests: number
  openGoals: number
  overdueGoals: number
  averageGoalProgress: number | null // %, null = no goals
  ratingTrend: RatingTrendPoint[] // last 6 months, oldest first
}
