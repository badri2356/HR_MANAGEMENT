import { useQuery } from '@tanstack/react-query'
import { getMyLeaves } from '../api/selfServiceApi'
import { officeToday } from '../lib/officeTime'
import { dateRange, enumLabel } from '../types/employee'
import type { MyLeave } from '../types/selfService'
import { Chip } from './common'
import { QueryCard } from './QueryCard'
import { ListSkeleton } from './Skeleton'

const LEAVES_SHOWN = 4

// My approved leave from today on, the nearest first.
// Public holidays are missing here: the backend has them only in application.yml, no endpoint sends them.
export function UpcomingCard() {
  // Same key as "My leave requests", so both share one cached list. "select" picks what this card needs.
  const query = useQuery({ queryKey: ['leaves', 'me'], queryFn: getMyLeaves, select: upcomingLeaves })
  return (
    <QueryCard title="Upcoming" query={query} isEmpty={(l) => l.length === 0} emptyText="You have no approved leave coming up." skeleton={<ListSkeleton />}>
      {(leaves) => (
        <>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {leaves.slice(0, LEAVES_SHOWN).map((leave) => (
              <li key={leave.id} className="card flex items-center justify-between gap-3 p-4">
                <span className="flex min-w-0 flex-col gap-1">
                  <span>{enumLabel(leave.type)} leave</span>
                  <span className="text-sm text-muted">
                    {dateRange(leave.fromDate, leave.toDate)} · {leave.days} {leave.days === 1 ? 'day' : 'days'}
                  </span>
                </span>
                <Chip>{startsIn(leave.fromDate)}</Chip>
              </li>
            ))}
          </ul>
          {leaves.length > LEAVES_SHOWN && <span className="text-sm text-muted">+{leaves.length - LEAVES_SHOWN} more</span>}
        </>
      )}
    </QueryCard>
  )
}

function upcomingLeaves(leaves: MyLeave[]) {
  const today = officeToday()
  return leaves
    .filter((l) => l.status === 'APPROVED' && l.fromDate >= today)
    .sort((a, b) => a.fromDate.localeCompare(b.fromDate))
}

// "Today", "Tomorrow" or "In 5 days"
function startsIn(day: string) {
  const days = Math.round((Date.parse(day) - Date.parse(officeToday())) / (24 * 60 * 60 * 1000))
  if (days <= 0) return 'Today'
  return days === 1 ? 'Tomorrow' : `In ${days} days`
}
