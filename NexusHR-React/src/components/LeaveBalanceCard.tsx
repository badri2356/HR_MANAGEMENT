import { useQuery } from '@tanstack/react-query'
import { getMyLeaveBalance } from '../api/selfServiceApi'
import { enumLabel } from '../types/employee'
import { ProgressBar } from './common'
import { QueryCard } from './QueryCard'
import { BarsSkeleton } from './Skeleton'

// Days left per leave type, for this year. Used on the employee dashboard and the Attendance & leave page.
export function LeaveBalanceCard() {
  const query = useQuery({ queryKey: ['leaves', 'balance', 'me'], queryFn: getMyLeaveBalance })
  return (
    <QueryCard title="Leave balance" query={query} isEmpty={(b) => b.length === 0} emptyText="No leave types set up yet." skeleton={<BarsSkeleton />}>
      {(balances) =>
        balances.map((b) => (
          <div key={b.leaveType} className="flex flex-col gap-1.5">
            <span className="flex justify-between gap-3">
              <span>{enumLabel(b.leaveType)}</span>
              <span className="text-muted">
                {b.available} of {b.allocated} days left{b.pending > 0 && ` · ${b.pending} pending`}
              </span>
            </span>
            <ProgressBar value={b.available} max={b.allocated} />
          </div>
        ))
      }
    </QueryCard>
  )
}
