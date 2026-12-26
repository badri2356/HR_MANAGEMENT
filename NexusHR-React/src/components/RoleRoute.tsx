import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { hasAnyRole, type Role } from '../lib/roles'

// Wraps a page that only some roles can open.
// Right role -> show the page. Wrong role -> go to the dashboard, and the user stays logged in.
export function RoleRoute({ allow, children }: { allow: readonly Role[]; children: ReactNode }) {
  const { user } = useAuth()

  // "replace" = the forbidden URL is not kept in the history, so the Back button doesn't return to it
  if (!hasAnyRole(user, allow)) return <Navigate to="/dashboard" replace />

  return children
}
