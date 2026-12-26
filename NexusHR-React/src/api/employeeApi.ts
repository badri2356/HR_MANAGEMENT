import { api } from '../lib/api'
import type { ApiResponse, PageResponse } from '../types/api'
import type { Department, Employee, NewEmployee } from '../types/employee'

// Every employee-service call lives here. Pages never write URLs themselves.

// GET /api/employees/{id}  (Admin, HR, Manager)
// GET /api/employees?page=0&size=9  (Admin, HR, Manager)
export async function getEmployees(page: number, size: number) {
  const res = await api.get<ApiResponse<PageResponse<Employee>>>('/api/employees', {
    params: { page, size }, // axios turns this into ?page=0&size=9
  })
  return res.data.data
}

// GET /api/employees/me  (everyone: the logged-in person's own profile)
export async function getMyProfile() {
  const res = await api.get<ApiResponse<Employee>>('/api/employees/me')
  return res.data.data
}

// GET /api/departments  (everyone)
export async function getDepartments() {
  const res = await api.get<ApiResponse<Department[]>>('/api/departments')
  return res.data.data
}

// POST /api/employees  (Admin, HR). The backend also creates the login and emails an invitation.
export const createEmployee = (employee: NewEmployee) => api.post('/api/employees', employee)

// PATCH /api/employees/{id}/approve  (Admin, HR): ONBOARDING -> ACTIVE
export const approveEmployee = (id: number) => api.patch(`/api/employees/${id}/approve`)
