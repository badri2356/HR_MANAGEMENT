import { api, getData, isNotFound } from '../lib/api'
import type { Attendance, Goal, LeaveBalance, MyLeave, NewLeave, Notification, Payslip, PulseAnswer } from '../types/selfService'

// Calls an employee makes about THEMSELVES. None of them sends an employee id:
// the backend reads who you are from the JWT.

// month looks like "2026-12"
export const getMyAttendance = (month: string) => getData<Attendance[]>('/api/attendance/me', { month })
export const checkIn = () => api.post('/api/attendance/check-in')
export const checkOut = () => api.post('/api/attendance/check-out')

export const getMyLeaveBalance = () => getData<LeaveBalance[]>('/api/leaves/balance/me')
export const getMyLeaves = () => getData<MyLeave[]>('/api/leaves/me')
export const applyForLeave = (leave: NewLeave) => api.post('/api/leaves', leave)
export const cancelLeave = (id: number) => api.patch(`/api/leaves/${id}/cancel`)

// Newest first, only months that are already PAID
export const getMyPayslips = () => getData<Payslip[]>('/api/payroll/payslips/me')

export const getMyGoals = () => getData<Goal[]>('/api/performances/goals/me')

// The backend answers 404 when you haven't answered this month. That isn't an error for us, so we return null.
export async function getMyPulse(month: string) {
  try {
    return await getData<PulseAnswer>('/api/engagement/me', { month })
  } catch (error) {
    if (isNotFound(error)) return null
    throw error
  }
}
export const submitPulse = (answer: PulseAnswer) => api.post('/api/engagement/responses', answer)

// Newest first
export const getMyNotifications = () => getData<Notification[]>('/api/notifications/me')
export const markAllNotificationsRead = () => api.patch('/api/notifications/read-all')
