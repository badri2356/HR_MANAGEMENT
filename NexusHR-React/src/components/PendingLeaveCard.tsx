import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { decideLeave, getPendingLeaves, type LeaveDecision } from '../api/teamApi'
import { errorMessage } from '../lib/api'
import { dateRange, enumLabel } from '../types/employee'
import type { LeaveRequest } from '../types/team'
import { Chip } from './common'
import { QueryCard } from './QueryCard'
import { ListSkeleton } from './Skeleton'

// Leave requests waiting for a decision. The backend sends a manager only their own team, HR and ADMIN everyone.
export function PendingLeaveCard() {
  const query = useQuery({ queryKey: ['leaves', 'pending'], queryFn: getPendingLeaves })
  const count = query.data?.length ?? 0
  return (
    <QueryCard
      title="Leave requests"
      query={query}
      isEmpty={(leaves) => leaves.length === 0}
      emptyText="Nothing is waiting for you."
      skeleton={<ListSkeleton />}
      action={count > 0 && <Chip>{count} waiting</Chip>}
    >
      {(leaves) => (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {leaves.map((leave) => (
            <LeaveRow key={leave.id} leave={leave} />
          ))}
        </ul>
      )}
    </QueryCard>
  )
}

// Each row has its own mutation, so deciding one request doesn't block the others
function LeaveRow({ leave }: { leave: LeaveRequest }) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (decision: LeaveDecision) => decideLeave(leave.id, decision),
    // After success AND failure: if someone else already decided it, the row should disappear too
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] }) // "On leave today" can change too
      return queryClient.invalidateQueries({ queryKey: ['leaves'] })
    },
  })

  return (
    <li className="card flex flex-col gap-3.5 p-[18px]">
      <span className="flex flex-col gap-1">
        <span className="text-[17px]">{leave.employeeName} · {enumLabel(leave.type)} leave</span>
        <span className="text-sm text-muted">{dateRange(leave.fromDate, leave.toDate)} · {leave.days} {leave.days === 1 ? 'day' : 'days'}</span>
        {leave.reason && <span className="text-sm text-muted wrap-anywhere">{leave.reason}</span>}
      </span>
      <span className="flex gap-2">
        <button
          type="button"
          className="pill pill-acc h-[42px] flex-1"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate('approve')}
          aria-label={`Approve leave for ${leave.employeeName}`}
        >
          Approve
        </button>
        <button
          type="button"
          className="pill h-[42px] flex-1 border-track"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate('reject')}
          aria-label={`Reject leave for ${leave.employeeName}`}
        >
          Reject
        </button>
      </span>
      {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
    </li>
  )
}
