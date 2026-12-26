import type { ReactNode } from 'react'
import { useAuth } from '../context/AuthContext'
import { hasAnyRole, type Role } from '../lib/roles'

// Shows its children only for some roles, e.g. a button only HR can use. Everyone else sees nothing.
// Example: <ShowFor roles={['ADMIN', 'HR']}><button>Add employee</button></ShowFor>
export function ShowFor({ roles, children }: { roles: readonly Role[]; children: ReactNode }) {
  const { user } = useAuth()
  return hasAnyRole(user, roles) ? children : null
}
