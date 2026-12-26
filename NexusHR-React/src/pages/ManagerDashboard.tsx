import { useQuery } from '@tanstack/react-query'
import { getAttendanceSummary } from '../api/teamApi'
import { NoProfilePanel, PageHeader, ProgressBar } from '../components/common'
import { EngagementCard } from '../components/EngagementCard'
import { PendingLeaveCard } from '../components/PendingLeaveCard'
import { QueryCard } from '../components/QueryCard'
import { displayName, useAuth } from '../context/AuthContext'
import { isNotFound } from '../lib/api'
import { greeting, todayText } from '../lib/greeting'
import { useMyProfile } from '../lib/useMyProfile'
import type { AttendanceSummary } from '../types/team'

// The manager's home page. The backend limits every answer to the manager's own team or department.
export function ManagerDashboard() {
  const { user } = useAuth()
  const profile = useMyProfile()
  const firstName = profile.data?.firstName ?? displayName(user).split(' ')[0]

  return (
    <>
      <PageHeader title={`${greeting()}, ${firstName}`} subtitle={todayText()} />
      {isNotFound(profile.error) ? (
        <NoProfilePanel />
      ) : (
        <div className="flex flex-wrap items-stretch gap-5">
          <TeamAttendanceCard />
          <PendingLeaveCard />
          <EngagementCard scope="department" />
        </div>
      )}
    </>
  )
}

// ---------- Team attendance ----------

function TeamAttendanceCard() {
  const query = useQuery({ queryKey: ['attendance', 'summary'], queryFn: getAttendanceSummary })
  return (
    <QueryCard
      title="Team attendance today"
      query={query}
      isEmpty={(s) => s.activeEmployee === 0}
      emptyText="No active employees report to you yet."
    >
      {(s) => <AttendanceNumbers summary={s} />}
    </QueryCard>
  )
}

function AttendanceNumbers({ summary: s }: { summary: AttendanceSummary }) {
  const checkedIn = s.present + s.late + s.halfDay
  const rows = [
    { label: 'On time', value: s.present },
    { label: 'Late', value: s.late },
    { label: 'Half day', value: s.halfDay },
    { label: 'Not checked in', value: s.notCheckedIn },
  ]
  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <span className="big text-[44px]">{checkedIn} of {s.activeEmployee}</span>
        <span className="pb-1 text-sm text-muted">checked in</span>
      </div>
      <ProgressBar value={checkedIn} max={s.activeEmployee} />
      <dl className="card m-0 grid grid-cols-2 gap-4 p-4">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-sm text-muted">{row.label}</dt>
            <dd className="m-0 text-xl">{row.value}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
