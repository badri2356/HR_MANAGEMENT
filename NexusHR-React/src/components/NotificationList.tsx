import { Link } from 'react-router'
import { notificationLink } from '../lib/notificationLinks'
import { relativeTime } from '../lib/relativeTime'
import type { Notification } from '../types/selfService'

// One group: a small heading and its notifications. Used in the bell dropdown and on the Notifications page.
// An empty group shows nothing.
export function NotificationGroup({ title, items, isNew, onOpen }: {
  title: string
  items: Notification[]
  isNew: (n: Notification) => boolean
  onOpen?: () => void // after a click that opens another page
}) {
  if (items.length === 0) return null
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="m-0 px-1 text-sm font-semibold text-muted">{title}</h3>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {items.map((n) => (
          <li key={n.id}>
            <NotificationRow notification={n} isNew={isNew(n)} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function NotificationRow({ notification: n, isNew, onOpen }: { notification: Notification; isNew: boolean; onOpen?: () => void }) {
  const link = notificationLink(n.type)
  const look = `flex items-start gap-3 rounded-[20px] border p-3.5 text-ink no-underline ${
    isNew ? 'border-ink bg-acc/20' : 'border-transparent'
  }`
  const content = (
    <>
      <span aria-hidden="true" className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${isNew ? 'border border-ink bg-acc' : ''}`} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={isNew ? 'font-semibold' : ''}>
          {isNew && <span className="sr-only">New: </span>}
          {n.title}
        </span>
        <span className="text-sm text-muted wrap-anywhere">{n.message}</span>
        <span className="text-[13px] text-muted">{relativeTime(n.createdAt)}</span>
      </span>
    </>
  )

  if (!link) return <div className={look}>{content}</div>
  return (
    <Link to={link} onClick={onOpen} className={`${look} ${isNew ? 'hover:bg-acc/30' : 'hover:bg-track'}`}>
      {content}
    </Link>
  )
}
