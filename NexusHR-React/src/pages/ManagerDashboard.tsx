import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { getEmployees } from '../api/employeeApi'
import { getAttendanceSummary, getManagerDashboard, getTeamAttendance } from '../api/teamApi'
import { AnnouncementsCard } from '../components/AnnouncementsCard'
import { Avatar, Chip, NoProfilePanel, PageHeader, ProgressBar } from '../components/common'
import { EngagementCard } from '../components/EngagementCard'
import { PendingLeaveCard } from '../components/PendingLeaveCard'
import { QueryCard } from '../components/QueryCard'
import { RatingTrendCard } from '../components/RatingTrendCard'
import { ListSkeleton } from '../components/Skeleton'
import { isNotFound } from '../lib/api'
import { greeting, todayText } from '../lib/greeting'
import { officeToday, shortTime } from '../lib/officeTime'
import { useMyName, useMyProfile } from '../lib/useMyProfile'
import { employeeInitials, enumLabel, fullName, statusLabel, type Employee } from '../types/employee'
import type { AttendanceSummary, TeamAttendance } from '../types/team'

// The manager's home page. The backend limits every answer to the manager's own team or department.
export function ManagerDashboard() {
  const profile = useMyProfile()
  const name = useMyName()

  return (
    <>
      <PageHeader title={greeting(name)} subtitle={todayText()} />
      {isNotFound(profile.error) ? (
        <NoProfilePanel />
      ) : (
        <>
          <div className="flex flex-wrap items-stretch gap-5">
            <TeamAttendanceCard />
            <PendingLeaveCard />
            <EngagementCard scope="department" />
          </div>
          <div className="flex flex-wrap items-stretch gap-5">
            <TeamOverviewCard />
            <TeamTrendCard />
          </div>
          <div className="flex flex-wrap items-stretch gap-5">
            <TeamCard />
            <AnnouncementsCard />
          </div>
        </>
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
      isEmpty={(s) => !s.activeEmployee}
      emptyText="No active employees report to you yet."
    >
      {(s) => <AttendanceNumbers summary={s} />}
    </QueryCard>
  )
}

function AttendanceNumbers({ summary: s }: { summary: AttendanceSummary }) {
  const checkedIn = (s.present ?? 0) + (s.late ?? 0) + (s.halfDay ?? 0)
  const rows = [
    { label: 'On time', value: s.present },
    { label: 'Late', value: s.late },
    { label: 'Half day', value: s.halfDay },
    { label: 'Absent / not in', value: s.notCheckedIn },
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
            <dd className="m-0 text-xl">{row.value ?? '—'}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

// ---------- Team overview and rating trend ----------

// Both cards use the same key, so there is only ONE API call
const MANAGER_DASHBOARD_KEY = ['dashboard', 'manager']

function TeamOverviewCard() {
  const query = useQuery({ queryKey: MANAGER_DASHBOARD_KEY, queryFn: getManagerDashboard })
  return (
    <QueryCard title="Team overview" query={query} isEmpty={(d) => d.teamSize === 0} emptyText="Nobody reports to you yet.">
      {(d) => (
        <dl className="card m-0 grid grid-cols-2 gap-4 p-4">
          <Stat label="People" value={d.teamSize} />
          <Stat label="On leave today" value={d.onLeaveToday} />
          <Stat label="Open goals" value={d.openGoals} />
          <Stat label="Overdue goals" value={d.overdueGoals} />
          <Stat label="Average goal progress" value={d.averageGoalProgress === null ? '—' : `${d.averageGoalProgress}%`} />
          <Stat label="Leave requests waiting" value={d.pendingLeaveRequests} />
        </dl>
      )}
    </QueryCard>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="m-0 text-xl">{value}</dd>
    </div>
  )
}

function TeamTrendCard() {
  const query = useQuery({ queryKey: MANAGER_DASHBOARD_KEY, queryFn: getManagerDashboard, select: (d) => d?.ratingTrend ?? [] })
  return <RatingTrendCard title="Team rating trend" query={query} />
}

// ---------- My team: every person, and when they checked in today ----------

function TeamCard() {
  const query = useQuery({ queryKey: ['team', 'today'], queryFn: getTeamToday })
  return (
    <QueryCard
      title="My team"
      query={query}
      size="flex-[2_1_520px]"
      isEmpty={(team) => team.length === 0}
      emptyText="Nobody reports to you yet."
      skeleton={<ListSkeleton avatar />}
      action={<Link to="/employees" className="pill h-10 px-4">Team details</Link>}
    >
      {(team) => (
        <ul className="card m-0 flex list-none flex-col px-[18px] py-1">
          {team.map((member) => <TeamRow key={member.employee.id} {...member} />)}
        </ul>
      )}
    </QueryCard>
  )
}

interface TeamMember {
  employee: Employee
  today?: TeamAttendance // undefined = no check-in today
}

// Two calls: who is in the team, and today's check-ins. The second has only people who checked in.
async function getTeamToday(): Promise<TeamMember[]> {
  const [team, records] = await Promise.all([getEmployees(0, 100), getTeamAttendance(officeToday())])
  return (team?.content ?? [])
    .filter((employee) => employee.employeeStatus !== 'EXITED')
    .map((employee) => ({ employee, today: records.find((r) => r.employeeId === employee.id) }))
}

function TeamRow({ employee: e, today }: TeamMember) {
  return (
    <li className="flex flex-wrap items-center gap-3.5 border-t border-track py-3.5 first:border-t-0">
      <Avatar text={employeeInitials(e)} />
      <span className="flex min-w-0 flex-[1_1_180px] flex-col">
        <span className="text-[17px]">{fullName(e)}</span>
        <span className="text-sm text-muted">
          {e.designation ?? '—'}{e.employeeStatus !== 'ACTIVE' && ` · ${statusLabel(e.employeeStatus)}`}
        </span>
      </span>
      <span className="text-sm text-muted">
        {today?.checkInTime && `In ${shortTime(today.checkInTime)}`}
        {today?.checkOutTime && ` · Out ${shortTime(today.checkOutTime)}`}
      </span>
      {today?.status ? (
        <Chip tone={today.status === 'PRESENT' ? 'acc' : 'dark'}>{enumLabel(today.status)}</Chip>
      ) : (
        <Chip tone="outline">Not checked in</Chip>
      )}
    </li>
  )
}
