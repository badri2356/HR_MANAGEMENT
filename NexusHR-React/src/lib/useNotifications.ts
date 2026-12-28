import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getMyNotifications, markAllNotificationsRead } from '../api/selfServiceApi'
import type { Notification } from '../types/selfService'

export const NOTIFICATIONS_KEY = ['notifications', 'me']

// The logged-in person's notifications. The bell and the Notifications page both use this,
// so there is ONE API call and one cached list. The backend sends the full list,
// so we count the unread ones here and don't need a second call for the number.
export function useNotifications() {
  const query = useQuery({
    queryKey: NOTIFICATIONS_KEY,
    queryFn: getMyNotifications,
    staleTime: 60_000, // new ones arrive live, so opening another page doesn't need a new call
  })
  const unread = query.data?.filter((n) => !n.read).length ?? 0
  return { query, unread }
}

// For a screen that SHOWS the list (the open dropdown, the Notifications page). Like Instagram:
// opening it marks everything as read, but isNew() remembers what was unread, so it stays highlighted until you close it.
// One that arrives live while it is open is new too, and counts on the badge until the next time you open the list.
export function useSeenNotifications() {
  const { query } = useNotifications()
  const { data } = query
  const { mutate: markAllRead, error: markError } = useMarkAllRead()
  const [newIds, setNewIds] = useState<ReadonlySet<number>>(new Set())
  const opened = useRef(false)

  useEffect(() => {
    if (!data) return // still loading
    const unreadIds = data.filter((n) => !n.read).map((n) => n.id)
    if (unreadIds.length > 0) setNewIds((old) => new Set([...old, ...unreadIds]))
    // Only once per opening
    if (!opened.current && unreadIds.length > 0) markAllRead(unreadIds)
    opened.current = true
  }, [data, markAllRead])

  const isNew = (n: Notification) => !n.read || newIds.has(n.id)
  return { query, isNew, markError }
}

function useMarkAllRead() {
  const queryClient = useQueryClient()

  const setRead = (ids: number[], read: boolean) =>
    queryClient.setQueryData<Notification[]>(NOTIFICATIONS_KEY, (list) =>
      list?.map((n) => (ids.includes(n.id) ? { ...n, read } : n)),
    )

  return useMutation({
    mutationFn: (_unreadIds: number[]) => markAllNotificationsRead(),
    // Badge to 0 right away, without waiting for the server
    onMutate: async (ids) => {
      // An older answer that is still on its way must not bring the badge back
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_KEY })
      setRead(ids, true)
    },
    // It didn't work: they are still unread, so the badge comes back
    onError: (_error, ids) => setRead(ids, false),
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  })
}
