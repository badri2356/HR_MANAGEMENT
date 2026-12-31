import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { initials, useAuth } from '../context/AuthContext'
import { hasAnyRole, PAGE_ROLES, topRoleLabel, type Role } from '../lib/roles'
import { useMyName } from '../lib/useMyProfile'
import { Icon, type IconName } from './Icon'
import { Avatar, Logo } from './common'
import { ErrorBoundary } from './ErrorBoundary'
import { LiveNotifications } from './LiveNotifications'
import { Skeleton } from './Skeleton'

// The frame around every logged-in page: glass sidebar on the left, page content on the right.
// <Outlet /> is where React Router puts the current page (Dashboard, Employees...).

// "roles" = who can see the menu item. No roles = everyone.
const NAV: { to: string; label: string; icon: IconName; roles?: readonly Role[] }[] = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/profile', label: 'My profile', icon: 'profile' },
  { to: '/employees', label: 'Employees', icon: 'employees', roles: PAGE_ROLES.employees },
  { to: '/attendance', label: 'Attendance & leave', icon: 'calendar' },
  { to: '/payroll', label: 'Payroll', icon: 'payroll', roles: PAGE_ROLES.payroll },
  { to: '/performance', label: 'Performance', icon: 'performance' },
  { to: '/insights', label: 'AI insights', icon: 'ai', roles: PAGE_ROLES.insights },
  { to: '/audit-log', label: 'Audit log', icon: 'audit', roles: PAGE_ROLES.auditLog },
]

export function Layout() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const name = useMyName() // undefined while loading

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="glass m-4 flex flex-col gap-8 px-3.5 py-6 lg:sticky lg:top-4 lg:mr-0 lg:h-[calc(100vh-32px)] lg:w-[248px] lg:flex-none">
        <div className="px-2">
          <Logo />
        </div>

        <nav aria-label="Main" className="flex flex-row flex-wrap gap-1.5 lg:flex-col">
          {NAV.filter((item) => !item.roles || hasAnyRole(user, item.roles)).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex h-12 items-center gap-3 rounded-full px-4 text-[15px] font-medium no-underline transition-colors ${
                  isActive ? 'bg-acc text-[#14181D]' : 'text-ink hover:bg-glass2'
                }`
              }
            >
              <Icon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="card mt-auto flex items-center gap-3 rounded-full p-2.5">
          <Link to="/profile" title={name} className="flex min-w-0 flex-1 items-center gap-3 rounded-full text-ink no-underline">
            {/* split: for an email, only the part before @ counts */}
            <Avatar text={initials(name?.split('@')[0])} size={42} accent />
            <span className="flex min-w-0 flex-1 flex-col">
              {name ? <span className="truncate text-[15px] font-semibold">{name}</span> : <Skeleton className="my-1 h-3.5 w-24" />}
              <span className="text-[13px] text-muted">{topRoleLabel(user)}</span>
            </span>
          </Link>
          <button type="button" className="round-btn h-10 w-10" onClick={logout} aria-label="Log out" title="Log out">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col gap-7 px-5 pb-10 pt-4 lg:px-9 lg:pt-8">
        {/* key = a crashed page doesn't stay on screen when you open another one */}
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>

      <LiveNotifications />
    </div>
  )
}
