import { api, getData, getList } from '../lib/api'
import type { AttendanceSummary, EngagementResults, LeaveRequest, TeamAttendance } from '../types/team'
import type { ManagerDashboardData } from '../types/trend'

// Calls for managers (HR and ADMIN may use them too).
// The backend decides whose data comes back: a manager gets only their own team.

// Only for the role MANAGER
export const getManagerDashboard = () => getData<ManagerDashboardData>('/api/dashboard/manager')

export const getAttendanceSummary = () => getData<AttendanceSummary>('/api/attendance/summary/today')

// The check-ins of one day ("2026-12-31"). People who didn't check in are not in the list.
export const getTeamAttendance = (date: string) => getList<TeamAttendance>('/api/attendance', { date })

export const getPendingLeaves = () => getList<LeaveRequest>('/api/leaves/pending')

export type LeaveDecision = 'approve' | 'reject'
export const decideLeave = (id: number, decision: LeaveDecision) => api.patch(`/api/leaves/${id}/${decision}`)

// month looks like "2026-12"
export const getEngagementResults = (month: string) => getData<EngagementResults>('/api/engagement/results', { month })
