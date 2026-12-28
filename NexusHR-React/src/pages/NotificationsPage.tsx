import { PageHeader } from '../components/common'
import { NotificationGroup } from '../components/NotificationList'
import { QueryCard } from '../components/QueryCard'
import { ListSkeleton } from '../components/Skeleton'
import { errorMessage } from '../lib/api'
import { officeDay, officeToday } from '../lib/officeTime'
import { useSeenNotifications } from '../lib/useNotifications'
import type { Notification } from '../types/selfService'

// All my notifications, for every role. Opening this page marks them as read, the same as opening the bell.
export function NotificationsPage() {
  const { query, isNew, markError } = useSeenNotifications()

  return (
    <>
      <PageHeader title="Notifications" subtitle="Everything we sent you, newest first" />
      <QueryCard
        title="All notifications"
        query={query}
        size=""
        isEmpty={(n) => n.length === 0}
        emptyText="No notifications yet."
        skeleton={<ListSkeleton rows={5} />}
      >
        {(notifications) => {
          const groups = groupByDay(notifications)
          return (
            <>
              {markError && <p className="m-0 text-danger" role="alert">Couldn’t mark as read. {errorMessage(markError)}</p>}
              <div className="card flex flex-col gap-5 p-4">
                <NotificationGroup title="Today" items={groups.today} isNew={isNew} />
                <NotificationGroup title="This week" items={groups.week} isNew={isNew} />
                <NotificationGroup title="Earlier" items={groups.earlier} isNew={isNew} />
              </div>
            </>
          )
        }}
      </QueryCard>
    </>
  )
}

const DAY_MS = 24 * 60 * 60 * 1000

// "This week" = the 6 days before today, so on a Monday you still see the weekend there.
// Days are text like "2026-12-28", so < and > compare them correctly.
function groupByDay(notifications: Notification[]) {
  const today = officeToday()
  const weekStart = officeDay(new Date(Date.now() - 6 * DAY_MS))
  const groups = { today: [] as Notification[], week: [] as Notification[], earlier: [] as Notification[] }

  for (const n of notifications) {
    const day = n.createdAt ? officeDay(new Date(n.createdAt)) : ''
    if (day >= today) groups.today.push(n)
    else if (day >= weekStart) groups.week.push(n)
    else groups.earlier.push(n)
  }
  return groups
}
