import { isAxiosError } from 'axios'
import { api, getData, getList, isNotFound } from '../lib/api'
import type { ApiResponse } from '../types/api'
import type { AdminDashboard, AttritionPrediction, AttritionRisk, PayrollRun, Salary, SkillGap } from '../types/admin'

// Company-wide calls. The backend answers 403 for anyone who isn't HR or ADMIN.

export const getAdminDashboard = () => getData<AdminDashboard>('/api/dashboard/admin')

// Highest risk first
export const getAttritionRisks = () => getList<AttritionRisk>('/api/insights/attrition')
// Asks the AI, so it can take a while
// The AI can be off or too slow. The backend then sends source "RULES", or the gateway stops waiting (504).
// In both cases we show the rule-based reasons. Other errors (e.g. 403) still show as errors.
export async function getAttritionPrediction(person: AttritionRisk): Promise<AttritionPrediction> {
  const rules: AttritionPrediction = { employeeId: person.employeeId, reasons: person.reasons, recommendation: null, source: 'RULES' }
  try {
    return (await getData<AttritionPrediction>(`/api/insights/attrition/${person.employeeId}/prediction`)) ?? rules
  } catch (error) {
    if (isAxiosError(error) && (error.response?.status ?? 0) >= 500) return rules
    throw error
  }
}
export const getSkillGaps = () => getList<SkillGap>('/api/insights/skill-gaps')

// Newest first
export const getPayrollRuns = () => getList<PayrollRun>('/api/payroll/runs')
export const getPayrollRun = (id: number) => getData<PayrollRun>(`/api/payroll/runs/${id}`)

// month looks like "2026-12". The answer also says who was skipped and why.
export async function createPayrollRun(month: string) {
  const res = await api.post<ApiResponse<PayrollRun | null> | null>('/api/payroll/runs', null, { params: { month } })
  return res.data?.data ?? null
}

// DRAFT -> PROCESSED -> PAID (both ADMIN only). Only a DRAFT can be deleted (HR and ADMIN).
export const processPayrollRun = (id: number) => api.patch(`/api/payroll/runs/${id}/process`)
export const payPayrollRun = (id: number) => api.patch(`/api/payroll/runs/${id}/pay`)
export const deletePayrollRun = (id: number) => api.delete(`/api/payroll/runs/${id}`)

// 404 = no salary set yet, so we return null
export async function getSalary(employeeId: number) {
  try {
    return await getData<Salary>(`/api/payroll/salary/${employeeId}`)
  } catch (error) {
    if (isNotFound(error)) return null
    throw error
  }
}
export const saveSalary = (employeeId: number, salary: Omit<Salary, 'grossMonthly'>) =>
  api.put(`/api/payroll/salary/${employeeId}`, salary)
