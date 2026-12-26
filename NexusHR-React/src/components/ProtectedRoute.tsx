import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { AppShellSkeleton } from './Skeleton'

// Wraps every page that needs login.
// - Still checking the saved session? Show the empty page shape (so the login page doesn't flash).
// - Not logged in? Send to /login and remember where they wanted to go.
// - Logged in? Show the page.
export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <AppShellSkeleton />
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
