import { Navigate, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { RoleRoute } from './components/RoleRoute'
import { PAGE_ROLES } from './lib/roles'
import { LoginPage } from './pages/LoginPage'
import { DashboardPage } from './pages/DashboardPage'
import { EmployeesPage } from './pages/EmployeesPage'
import { AttendanceLeavePage } from './pages/AttendanceLeavePage'
import { PerformancePage } from './pages/PerformancePage'
import { PayrollPage } from './pages/PayrollPage'
import { ProfilePage } from './pages/ProfilePage'
import { InsightsPage } from './pages/InsightsPage'
import { AuditLogPage } from './pages/AuditLogPage'
import { NotificationsPage } from './pages/NotificationsPage'

// The "map" of the app: which URL shows which page.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      {/* Everything inside here needs login, and gets the sidebar layout */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/employees" element={<RoleRoute allow={PAGE_ROLES.employees}><EmployeesPage /></RoleRoute>} />
          <Route path="/attendance" element={<AttendanceLeavePage />} />
          <Route path="/payroll" element={<RoleRoute allow={PAGE_ROLES.payroll}><PayrollPage /></RoleRoute>} />
          <Route path="/performance" element={<PerformancePage />} />
          <Route path="/insights" element={<RoleRoute allow={PAGE_ROLES.insights}><InsightsPage /></RoleRoute>} />
          <Route path="/audit-log" element={<RoleRoute allow={PAGE_ROLES.auditLog}><AuditLogPage /></RoleRoute>} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
