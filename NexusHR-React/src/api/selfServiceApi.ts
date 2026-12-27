import { api, downloadFile, getData, getList, isNotFound } from '../lib/api'
import type { Attendance, Goal, LeaveBalance, MyLeave, NewLeave, Notification, Payslip, PulseAnswer } from '../types/selfService'

// Calls an employee makes about THEMSELVES. None of them sends an employee id:
// the backend reads who you are from the JWT.

// month looks like "2026-12"
export const getMyAttendance = (month: string) => getList<Attendance>('/api/attendance/me', { month })
export const checkIn = () => api.post('/api/attendance/check-in')
export const checkOut = () => api.post('/api/attendance/check-out')

export const getMyLeaveBalance = () => getList<LeaveBalance>('/api/leaves/balance/me')
export const getMyLeaves = () => getList<MyLeave>('/api/leaves/me')
export const applyForLeave = (leave: NewLeave) => api.post('/api/leaves', leave)
export const cancelLeave = (id: number) => api.patch(`/api/leaves/${id}/cancel`)

// Newest first, only months that are already PAID
export const getMyPayslips = () => getList<Payslip>('/api/payroll/payslips/me')
// Also used on the Payroll page: HR and ADMIN may download anyone's payslip
export const downloadPayslip = (payslip: Pick<Payslip, 'id' | 'month'>) =>
  downloadFile(`/api/payroll/payslips/${payslip.id}/pdf`, `Payslip-${payslip.month}.pdf`)

export const getMyGoals = () => getList<Goal>('/api/performances/goals/me')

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
export const getMyNotifications = () => getList<Notification>('/api/notifications/me')
export const markAllNotificationsRead = () => api.patch('/api/notifications/read-all')
