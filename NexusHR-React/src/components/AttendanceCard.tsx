import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { checkIn, checkOut, getMyAttendance } from '../api/selfServiceApi'
import { errorMessage } from '../lib/api'
import { hoursText, officeMonth, officeToday, shortTime } from '../lib/officeTime'
import { enumLabel } from '../types/employee'
import type { Attendance } from '../types/selfService'
import { Chip } from './common'
import { QueryCard } from './QueryCard'

// Today's check-in and check-out. Used on the employee dashboard and the Attendance & leave page.
export function AttendanceCard() {
  const queryClient = useQueryClient()
  const month = officeMonth()
  const query = useQuery({ queryKey: ['attendance', 'me', month], queryFn: () => getMyAttendance(month) })

  // onSettled runs after success AND failure, so the card always shows what the backend really saved
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['attendance', 'me'] })
  const inMutation = useMutation({ mutationFn: checkIn, onSettled: refresh })
  const outMutation = useMutation({ mutationFn: checkOut, onSettled: refresh })
  const busy = inMutation.isPending || outMutation.isPending
  const actionError = outMutation.error ?? inMutation.error

  return (
    <QueryCard title="Today’s attendance" query={query}>
      {(records) => {
        const today = records.find((r) => r.workDate === officeToday())
        return (
          <>
            {today ? <TodayTimes record={today} /> : <p className="m-0 text-muted">You haven’t checked in yet today.</p>}

            {!today && (
              <button type="button" className="pill pill-acc mt-auto" disabled={busy} onClick={() => inMutation.mutate()}>
                {busy ? 'Checking in…' : 'Check in'}
              </button>
            )}
            {today && !today.checkOutTime && (
              <div className="mt-auto flex flex-col gap-2">
                <button type="button" className="pill pill-acc" disabled={busy} onClick={() => outMutation.mutate()}>
                  {busy ? 'Checking out…' : 'Check out'}
                </button>
                <span className="text-sm text-muted">You can check out once a day. 8 hours or more is a full day, 4 to 8 hours a half day, under 4 hours counts as absent.</span>
              </div>
            )}
            {actionError && <p className="m-0 text-danger" role="alert">{errorMessage(actionError)}</p>}
          </>
        )
      }}
    </QueryCard>
  )
}

function TodayTimes({ record }: { record: Attendance }) {
  const minutes = record.workedMinutes
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="big text-[44px]">{shortTime(record.checkInTime)}</span>
        <Chip tone={record.status === 'PRESENT' ? 'acc' : 'dark'}>{enumLabel(record.status)}</Chip>
      </div>
      <span className="text-muted">
        {record.checkOutTime
          ? `Checked out at ${shortTime(record.checkOutTime)}${minutes == null ? '' : ` · ${hoursText(minutes)} worked`}`
          : 'Checked in. Have a good day!'}
      </span>
    </>
  )
}
