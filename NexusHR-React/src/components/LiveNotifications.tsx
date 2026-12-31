import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { connectNotifications } from '../lib/liveNotifications'
import { NOTIFICATIONS_KEY } from '../lib/useNotifications'
import type { Notification } from '../types/selfService'

const TOAST_MS = 6000

// Lives in Layout, so it is connected while you are logged in and disconnects on logout.
// A live message goes into the shared list (bell and Notifications page update) and shows a small toast.
export function LiveNotifications() {
  const queryClient = useQueryClient()
  const [toast, setToast] = useState<Notification | null>(null)

  useEffect(() => {
    const reload = () => void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY })
    return connectNotifications({
      onMissed: reload,
      onMessage: (notification) => {
        // List not loaded yet, or loading right now: ask the server, so an older answer can't hide this one
        const busy = queryClient.isFetching({ queryKey: NOTIFICATIONS_KEY }) > 0
        const list = queryClient.getQueryData<Notification[]>(NOTIFICATIONS_KEY)
        if (list) {
          queryClient.setQueryData(NOTIFICATIONS_KEY, [notification, ...list.filter((n) => n.id !== notification.id)])
        }
        if (busy || !list) reload()
        // Leave changed: the leave cards and the manager's "Team overview" on the open page load again
        if (notification.type.startsWith('LEAVE_')) {
          void queryClient.invalidateQueries({ queryKey: ['leaves'] })
          void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
        }
        // Same for company news
        if (notification.type === 'ANNOUNCEMENT') void queryClient.invalidateQueries({ queryKey: ['announcements'] })
        setToast(notification)
      },
    })
  }, [queryClient])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  // Bottom-right. z-10 is lower than the bell's dropdown (z-20), so the toast never covers it.
  // The outer box is always there: screen readers only announce changes inside an existing role="status"
  return (
    <div role="status" className="pointer-events-none fixed bottom-5 right-5 z-10 w-[calc(100%-40px)] max-w-[360px]">
      {toast && (
        <div className="card pointer-events-auto flex items-start gap-3 border border-line p-4 shadow-xl">
          <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 flex-none rounded-full border border-ink bg-acc" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-semibold">{toast.title}</span>
            <span className="text-sm text-muted wrap-anywhere">{toast.message}</span>
          </span>
          <button type="button" className="round-btn h-8 w-8" aria-label="Close message" onClick={() => setToast(null)}>
            <span aria-hidden="true">✕</span>
          </button>
        </div>
      )}
    </div>
  )
}
