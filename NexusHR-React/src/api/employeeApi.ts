import { api, getData, getList } from '../lib/api'
import type { PageResponse } from '../types/api'
import type { Department, Employee, NewEmployee } from '../types/employee'

// Every employee-service call lives here. Pages never write URLs themselves.

// GET /api/employees/{id}  (Admin, HR, Manager)
// GET /api/employees?page=0&size=9  (Admin, HR, Manager)
export const getEmployees = (page: number, size: number) =>
  getData<PageResponse<Employee>>('/api/employees', { page, size }) // axios turns this into ?page=0&size=9

// GET /api/employees/me  (everyone: the logged-in person's own profile)
export const getMyProfile = () => getData<Employee>('/api/employees/me')

// GET /api/departments  (everyone)
export const getDepartments = () => getList<Department>('/api/departments')

// POST /api/employees  (Admin, HR). The backend also creates the login and emails an invitation.
export const createEmployee = (employee: NewEmployee) => api.post('/api/employees', employee)

// PATCH /api/employees/{id}/approve  (Admin, HR): ONBOARDING -> ACTIVE
export const approveEmployee = (id: number) => api.patch(`/api/employees/${id}/approve`)
