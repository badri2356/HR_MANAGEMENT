import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getMyNotifications, markAllNotificationsRead } from '../api/selfServiceApi'
import { errorMessage } from '../lib/api'
import { Chip } from './common'
import { QueryCard } from './QueryCard'
import { ListSkeleton } from './Skeleton'

const NOTIFICATIONS_SHOWN = 4

// The logged-in person's latest notifications. Used on the employee and HR dashboards.
export function NotificationsCard() {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['notifications', 'me'], queryFn: getMyNotifications })
  const markRead = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', 'me'] }),
  })
  const unread = query.data?.filter((n) => !n.read).length ?? 0

  return (
    <QueryCard
      title="Notifications"
      query={query}
      isEmpty={(n) => n.length === 0}
      emptyText="No notifications yet."
      skeleton={<ListSkeleton />}
      action={
        unread > 0 && (
          <button type="button" className="pill h-9 px-4 text-sm" disabled={markRead.isPending} onClick={() => markRead.mutate()}>
            Mark {unread} as read
          </button>
        )
      }
    >
      {(notifications) => (
        <>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {notifications.slice(0, NOTIFICATIONS_SHOWN).map((n) => (
              <li key={n.id} className="card flex flex-col gap-1 p-4">
                <span className="flex items-center justify-between gap-3">
                  <span className={n.read ? '' : 'font-semibold'}>{n.title}</span>
                  {!n.read && <Chip>New</Chip>}
                </span>
                <span className="text-sm text-muted wrap-anywhere">{n.message}</span>
                <span className="text-[13px] text-muted">
                  {n.createdAt && new Date(n.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                </span>
              </li>
            ))}
          </ul>
          {markRead.error && <p className="m-0 text-danger" role="alert">{errorMessage(markRead.error)}</p>}
        </>
      )}
    </QueryCard>
  )
}
