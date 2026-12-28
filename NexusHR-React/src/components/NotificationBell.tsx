import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { errorMessage } from '../lib/api'
import { useNotifications, useSeenNotifications } from '../lib/useNotifications'
import { Icon } from './Icon'
import { NotificationGroup } from './NotificationList'
import { ListSkeleton, LoadingArea } from './Skeleton'

const NOTIFICATIONS_SHOWN = 10

// The bell in the page header: unread number, and a dropdown with the latest notifications.
// The dropdown is placed under the whole <header> (see PageHeader), so it also fits on a phone.
export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const { unread } = useNotifications()
  const box = useRef<HTMLDivElement>(null)
  const bell = useRef<HTMLButtonElement>(null)

  // Only while it is open: Escape and a click outside close it
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      bell.current?.focus() // keyboard users continue where they were
    }
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <div
      ref={box}
      // Tab moved the focus out of the dropdown: close it
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <button
        ref={bell}
        type="button"
        className="round-btn relative"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        title="Notifications"
        aria-expanded={open}
        aria-controls="notification-panel"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="bell" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-acc px-1.5 text-xs font-semibold text-[#14181D]">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && <NotificationPanel onClose={() => setOpen(false)} />}
    </div>
  )
}

// Mounted only while the dropdown is open, so "new" is remembered until you close it
function NotificationPanel({ onClose }: { onClose: () => void }) {
  const { query, isNew, markError } = useSeenNotifications()
  const { data, isError, error, refetch, isFetching } = query
  const latest = data?.slice(0, NOTIFICATIONS_SHOWN) ?? []

  return (
    <section
      id="notification-panel"
      aria-label="Notifications"
      className="card absolute right-0 top-full z-20 mt-2.5 flex w-full max-w-[400px] flex-col gap-3 border border-track p-4 shadow-2xl"
    >
      <h2 className="m-0 px-1 text-lg font-medium">Notifications</h2>

      {markError && <p className="m-0 px-1 text-danger" role="alert">Couldn’t mark as read. {errorMessage(markError)}</p>}

      {data ? (
        data.length === 0 ? (
          <p className="m-0 px-1 text-muted">No notifications yet.</p>
        ) : (
          <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto p-1 [scrollbar-color:var(--muted)_transparent] [scrollbar-width:thin]">
            <NotificationGroup title="New" items={latest.filter(isNew)} isNew={isNew} onOpen={onClose} />
            <NotificationGroup title="Earlier" items={latest.filter((n) => !isNew(n))} isNew={isNew} onOpen={onClose} />
          </div>
        )
      ) : isError ? (
        <div className="flex flex-col items-start gap-3 px-1" role="alert">
          <p className="m-0 text-muted">{errorMessage(error)}</p>
          <button type="button" className="pill pill-acc" disabled={isFetching} onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : (
        <LoadingArea label="Loading notifications"><ListSkeleton /></LoadingArea>
      )}

      <Link to="/notifications" onClick={onClose} className="pill h-10 border-track text-sm">
        See all notifications
      </Link>
    </section>
  )
}
