import { useQuery } from '@tanstack/react-query'
import { getMyProfile } from '../api/employeeApi'
import { isNotFound } from './api'

// The logged-in person's own profile. Used by My profile and EmployeeDashboard,
// so both share one cached copy.
export function useMyProfile() {
  return useQuery({
    queryKey: ['employees', 'me'],
    queryFn: getMyProfile,
    // 404 = this login has no employee record. Asking again won't change that, so don't retry it.
    retry: (failureCount, error) => !isNotFound(error) && failureCount < 1,
  })
}
