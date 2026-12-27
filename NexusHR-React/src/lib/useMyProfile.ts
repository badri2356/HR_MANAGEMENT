import { useQuery } from '@tanstack/react-query'
import { getMyProfile } from '../api/employeeApi'
import { useAuth } from '../context/AuthContext'
import { isNotFound } from './api'

// The logged-in person's own profile. The sidebar, the dashboards and My profile use it,
// so they all share one cached copy.
export function useMyProfile() {
  return useQuery({
    queryKey: ['employees', 'me'],
    queryFn: getMyProfile,
    // 404 = this login has no employee record. Asking again won't change that, so don't retry it.
    retry: (failureCount, error) => !isNotFound(error) && failureCount < 1,
  })
}

// The name for the sidebar and the greeting: full name from the profile, or the login email if there is none.
// undefined = still loading, so we don't show the email for a moment and then switch to the name.
export function useMyName() {
  const { user } = useAuth()
  const { data, isPending } = useMyProfile()
  if (isPending) return undefined
  return [data?.firstName, data?.lastName].filter(Boolean).join(' ') || user?.email || 'My account'
}
