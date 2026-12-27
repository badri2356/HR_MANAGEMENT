import { api, getData, getList } from '../lib/api'
import type { AttendanceSummary, EngagementResults, LeaveRequest } from '../types/team'

// Calls for managers (HR and ADMIN may use them too).
// The backend decides whose data comes back: a manager gets only their own team.

export const getAttendanceSummary = () => getData<AttendanceSummary>('/api/attendance/summary/today')

export const getPendingLeaves = () => getList<LeaveRequest>('/api/leaves/pending')

export type LeaveDecision = 'approve' | 'reject'
export const decideLeave = (id: number, decision: LeaveDecision) => api.patch(`/api/leaves/${id}/${decision}`)

// month looks like "2026-12"
export const getEngagementResults = (month: string) => getData<EngagementResults>('/api/engagement/results', { month })
