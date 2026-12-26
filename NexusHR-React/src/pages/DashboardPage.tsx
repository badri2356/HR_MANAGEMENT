import { useAuth } from '../context/AuthContext'
import { hasAnyRole } from '../lib/roles'
import { EmployeeDashboard } from './EmployeeDashboard'
import { HrDashboard } from './HrDashboard'
import { ManagerDashboard } from './ManagerDashboard'

// /dashboard is one URL, but each role sees a different screen.
// We check the strongest role first, because one user can have several roles.
// The last line is the safe default: with no known role, you only get the personal dashboard.
export function DashboardPage() {
  const { user } = useAuth()

  if (hasAnyRole(user, ['ADMIN', 'HR'])) return <HrDashboard />
  if (hasAnyRole(user, ['MANAGER'])) return <ManagerDashboard />
  return <EmployeeDashboard />
}
