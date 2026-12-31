import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { applyForLeave, cancelLeave, getMyAttendance, getMyLeaves } from '../api/selfServiceApi'
import { AttendanceCard } from '../components/AttendanceCard'
import { AttendanceExportCard } from '../components/AttendanceExportCard'
import { Chip, NoProfilePanel, PageHeader } from '../components/common'
import { DateField } from '../components/DateField'
import { LeaveBalanceCard } from '../components/LeaveBalanceCard'
import { QueryCard } from '../components/QueryCard'
import { ShowFor } from '../components/ShowFor'
import { ListSkeleton } from '../components/Skeleton'
import { errorMessage, isNotFound } from '../lib/api'
import { addMonths, hoursText, monthText, officeMonth, officeToday, shortTime } from '../lib/officeTime'
import { useMyProfile } from '../lib/useMyProfile'
import { dateRange, enumLabel, formatDate } from '../types/employee'
import type { LeaveType, MyLeave } from '../types/selfService'

// Every role manages their OWN attendance and leave here. Managers approve their team's leave on the dashboard.
export function AttendanceLeavePage() {
  const profile = useMyProfile()

  return (
    <>
      <PageHeader title="Attendance & leave" subtitle="Check in, apply for leave and see your history" />
      {isNotFound(profile.error) ? (
        <NoProfilePanel />
      ) : (
        <>
          <div className="flex flex-wrap items-stretch gap-5">
            <AttendanceCard />
            <LeaveBalanceCard />
            <ApplyLeaveCard />
          </div>
          <div className="flex flex-wrap items-start gap-5">
            <MyLeavesCard />
            <MonthAttendanceCard />
          </div>
        </>
      )}
      <ShowFor roles={['ADMIN', 'HR']}>
        <AttendanceExportCard />
      </ShowFor>
    </>
  )
}

// ---------- Apply for leave ----------

const LEAVE_TYPES: LeaveType[] = ['CASUAL', 'SICK', 'EARNED']

function ApplyLeaveCard() {
  const queryClient = useQueryClient()
  const [leaveType, setLeaveType] = useState<LeaveType>('CASUAL')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [reason, setReason] = useState('')

  const mutation = useMutation({
    mutationFn: applyForLeave,
    onSuccess: () => {
      setFromDate('')
      setToDate('')
      setReason('')
      // Refreshes "My leave requests" AND the balance, because both keys start with 'leaves'
      return queryClient.invalidateQueries({ queryKey: ['leaves'] })
    },
  })

  return (
    <section className="glass flex min-w-0 flex-[1_1_340px] flex-col gap-4 p-6">
      <h2 className="m-0 text-[22px] font-normal">Apply for leave</h2>
      <form
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault()
          mutation.mutate({ leaveType, fromDate, toDate, reason })
        }}
      >
        <div role="group" aria-label="Leave type" className="flex flex-wrap gap-2">
          {LEAVE_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={leaveType === type}
              onClick={() => setLeaveType(type)}
              className={`pill h-10 px-4 ${leaveType === type ? 'pill-acc' : ''}`}
            >
              {enumLabel(type)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <DateField label="From" value={fromDate} min={officeToday()} onChange={setFromDate} />
          {/* "To" can't be before "From" */}
          <DateField label="To" value={toDate} min={fromDate || officeToday()} onChange={setToDate} />
        </div>

        <label className="flex flex-col gap-1.5 text-sm text-muted">
          Reason (optional)
          <input className="field" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
        </label>

        <button type="submit" className="pill pill-acc" disabled={mutation.isPending}>
          {mutation.isPending ? 'Sending…' : 'Send request'}
        </button>
        {mutation.isSuccess && <p className="m-0" role="status">Request sent. You’ll get a notification when it’s decided.</p>}
        {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
      </form>
    </section>
  )
}

// ---------- My leave requests ----------

function MyLeavesCard() {
  const query = useQuery({ queryKey: ['leaves', 'me'], queryFn: getMyLeaves })
  return (
    <QueryCard
      title="My leave requests"
      query={query}
      isEmpty={(leaves) => leaves.length === 0}
      emptyText="You haven’t applied for leave yet."
      skeleton={<ListSkeleton />}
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

// Same rule as LeaveRequestServiceImpl.cancel(): pending, or approved but not started yet.
// ISO dates ("2026-12-28") can be compared as text.
function canCancel(leave: MyLeave) {
  return leave.status === 'PENDING' || (leave.status === 'APPROVED' && leave.fromDate > officeToday())
}

function LeaveRow({ leave }: { leave: MyLeave }) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const mutation = useMutation({
    mutationFn: () => cancelLeave(leave.id),
    onSettled: () => {
      setConfirming(false)
      return queryClient.invalidateQueries({ queryKey: ['leaves'] })
    },
  })

  return (
    <li className="card flex flex-col gap-3 p-[18px]">
      <span className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="text-[17px]">{enumLabel(leave.type)} leave</span>
          <span className="text-sm text-muted">
            {dateRange(leave.fromDate, leave.toDate)} · {leave.days} {leave.days === 1 ? 'day' : 'days'}
          </span>
          {leave.reason && <span className="text-sm text-muted wrap-anywhere">{leave.reason}</span>}
        </span>
        <Chip tone={leave.status === 'APPROVED' ? 'acc' : leave.status === 'PENDING' ? 'dark' : 'outline'}>
          {enumLabel(leave.status)}
        </Chip>
      </span>

      {canCancel(leave) && !confirming && (
        <button type="button" className="pill h-10 self-start border-track px-4" onClick={() => setConfirming(true)}>
          Cancel leave
        </button>
      )}
      {canCancel(leave) && confirming && (
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm">Cancel this leave?</span>
          <button type="button" className="pill pill-acc h-10 px-4" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
            Yes, cancel it
          </button>
          <button type="button" className="pill h-10 border-track px-4" disabled={mutation.isPending} onClick={() => setConfirming(false)}>
            Keep it
          </button>
        </span>
      )}
      {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
    </li>
  )
}

// ---------- My attendance, month by month ----------

function MonthAttendanceCard() {
  const [month, setMonth] = useState(officeMonth())
  // Same key as AttendanceCard, so after a check-in this list refreshes too
  const query = useQuery({ queryKey: ['attendance', 'me', month], queryFn: () => getMyAttendance(month) })

  return (
    <QueryCard
      title="My attendance"
      query={query}
      isEmpty={(records) => records.length === 0}
      emptyText={`No check-ins in ${monthText(month)}.`}
      skeleton={<ListSkeleton />}
      action={
        <span className="flex items-center gap-2">
          <button type="button" className="round-btn h-9 w-9" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
            ←
          </button>
          <span className="min-w-[130px] text-center text-sm">{monthText(month)}</span>
          <button
            type="button"
            className="round-btn h-9 w-9 disabled:opacity-50"
            aria-label="Next month"
            disabled={month >= officeMonth()}
            onClick={() => setMonth(addMonths(month, 1))}
          >
            →
          </button>
        </span>
      }
    >
      {(records) => (
        <>
          <ul className="card m-0 flex list-none flex-col p-0 px-[18px]">
            {records.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-track py-3 last:border-b-0">
                <span className="min-w-[100px]">{formatDate(r.workDate)}</span>
                <span className="text-sm text-muted">
                  {shortTime(r.checkInTime)} – {r.checkOutTime ? shortTime(r.checkOutTime) : '…'}
                  {r.workedMinutes != null && ` · ${hoursText(r.workedMinutes)}`}
                </span>
                <Chip tone={r.status === 'PRESENT' ? 'acc' : 'outline'}>{enumLabel(r.status)}</Chip>
              </li>
            ))}
          </ul>
          <span className="text-sm text-muted">Days without a check-in aren’t listed.</span>
        </>
      )}
    </QueryCard>
  )
}
