import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { getAdminDashboard, getPayrollRuns } from '../api/adminApi'
import { getAttendanceSummary } from '../api/teamApi'
import { AnnouncementsCard } from '../components/AnnouncementsCard'
import { Avatar, Chip, PageHeader, ProgressBar } from '../components/common'
import { EngagementCard } from '../components/EngagementCard'
import { Icon } from '../components/Icon'
import { PendingLeaveCard } from '../components/PendingLeaveCard'
import { QueryCard } from '../components/QueryCard'
import { ListSkeleton, Skeleton } from '../components/Skeleton'
import { initials } from '../context/AuthContext'
import { errorMessage } from '../lib/api'
import { greeting, todayText } from '../lib/greeting'
import { rupees } from '../lib/money'
import { monthText } from '../lib/officeTime'
import { useMyName } from '../lib/useMyProfile'
import { enumLabel } from '../types/employee'
import type { AttritionRisk, PayrollRun } from '../types/admin'

// The company dashboard, only for HR and ADMIN (DashboardPage decides who sees it).
export function HrDashboard() {
  const name = useMyName() // an admin login may have no employee record: then this is the email

  return (
    <>
      <PageHeader title={greeting(name)} subtitle={todayText()} />

      <div className="flex flex-wrap items-stretch gap-5">
        <CompanyCard />
        <AttritionCard />
      </div>
      <div className="flex flex-wrap items-stretch gap-5">
        <PayrollCard />
        <EngagementCard scope="company" />
        <PendingLeaveCard />
        <AnnouncementsCard />
      </div>
    </>
  )
}

// CompanyCard and AttritionCard both use this. Same key = one API call, shared by both.
function useAdminDashboard() {
  return useQuery({ queryKey: ['dashboard', 'admin'], queryFn: getAdminDashboard })
}

// ---------- Company: headcount, attendance, calendar ----------

function CompanyCard() {
  return (
    <QueryCard
      title="Company"
      query={useAdminDashboard()}
      size="flex-[1.5_1_520px]"
      isEmpty={(d) => !d.headCount}
      emptyText="No company data yet."
      skeleton={<CompanySkeleton />}
    >
      {({ headCount }) => {
        const onboarding = headCount.byStatus?.ONBOARDING ?? 0
        return (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <span className="big text-[54px]">
                {headCount.total ?? '—'} {headCount.total === 1 ? 'person' : 'people'}
              </span>
              {onboarding > 0 && (
                <Link to="/employees" className="pill">{onboarding} onboarding</Link>
              )}
            </div>
            <span className="text-muted">
              {Object.entries(headCount.byDepartment ?? {}).map(([name, count]) => `${name} ${count}`).join(' · ')}
            </span>
            <AttendanceStrip />
            <MonthCalendar />
          </>
        )
      }}
    </QueryCard>
  )
}

// Its own API call, because the dashboard answer is cached for up to 5 minutes and attendance changes all morning
function AttendanceStrip() {
  const { data: s, isError, error, refetch } = useQuery({ queryKey: ['attendance', 'summary'], queryFn: getAttendanceSummary })

  if (isError && !s) {
    return (
      <div className="flex flex-wrap items-center gap-3" role="alert">
        <span className="text-muted">{errorMessage(error)}</span>
        <button type="button" className="pill pill-acc" onClick={() => refetch()}>Try again</button>
      </div>
    )
  }
  if (s === undefined) return <StripSkeleton />
  if (s === null) return <span className="text-muted">No attendance data yet.</span>

  const box = 'flex h-[54px] items-center rounded-full px-5'
  return (
    <dl className="m-0 grid grid-cols-2 gap-2 text-[15px] sm:grid-cols-4">
      <div className="flex flex-col gap-2.5">
        <dt>On time</dt>
        <dd className={`${box} m-0 bg-acc font-medium text-[#14181D]`}>{s.present ?? '—'} of {s.activeEmployee ?? '—'}</dd>
      </div>
      <div className="flex flex-col gap-2.5">
        <dt>Late</dt>
        <dd className={`${box} m-0 bg-dark text-dark-ink`}>{s.late ?? '—'}</dd>
      </div>
      <div className="flex flex-col gap-2.5">
        <dt>Half day</dt>
        <dd className={`${box} m-0 border border-line bg-glass2`}>{s.halfDay ?? '—'}</dd>
      </div>
      <div className="flex flex-col gap-2.5">
        <dt>Absent / not in</dt>
        <dd className={`${box} m-0 border-[1.5px] border-ink`}>{s.notCheckedIn ?? '—'}</dd>
      </div>
    </dl>
  )
}

function StripSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex flex-col gap-2.5">
          <Skeleton className="my-1 h-3.5 w-14" />
          <Skeleton className="h-[54px] rounded-full" />
        </div>
      ))}
    </div>
  )
}

function CompanySkeleton() {
  return (
    <>
      <Skeleton className="h-[54px] w-52" />
      <Skeleton className="h-4 w-3/5" />
      <StripSkeleton />
      <Skeleton className="h-[380px] rounded-[20px]" />
    </>
  )
}

// ---------- Attrition ----------

function AttritionCard() {
  return (
    <QueryCard
      title="Attrition watch"
      query={useAdminDashboard()}
      isEmpty={(d) => !d.attritionSummary?.topAtRisk?.length}
      emptyText="No working employees to score yet."
      skeleton={<ListSkeleton avatar />}
      action={
        <Link to="/insights" className="round-btn h-[42px] w-[42px]" aria-label="All insights">
          <Icon name="sliders" size={18} />
        </Link>
      }
    >
      {({ attritionSummary: a }) => (
        <>
          <span className="text-muted">{a.high ?? '—'} high · {a.medium ?? '—'} medium · {a.low ?? '—'} low risk</span>
          {a.topAtRisk.map((person) => (
            <RiskRow key={person.employeeId} person={person} />
          ))}
        </>
      )}
    </QueryCard>
  )
}

function RiskRow({ person: p }: { person: AttritionRisk }) {
  return (
    <div className="card flex flex-col gap-3.5 p-[18px]">
      <span className="flex items-center gap-3">
        <Avatar text={initials(p.employeeName)} size={46} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-lg">{p.employeeName}</span>
          <span className="text-sm text-muted">{p.departmentName ?? 'No department'}</span>
        </span>
        <Chip tone={p.riskLevel === 'LOW' ? 'outline' : p.riskLevel === 'HIGH' ? 'dark' : 'acc'}>
          {enumLabel(p.riskLevel)} · {p.score ?? '—'}
        </Chip>
      </span>
      {p.attendanceRate == null ? (
        <span className="text-sm text-muted">No attendance data yet</span>
      ) : (
        <span className="flex flex-col gap-1.5">
          <span className="flex justify-between text-sm">
            <span>{p.attendanceRate}% attended</span>
            <span className="text-muted">target 90%</span>
          </span>
          <ProgressBar value={p.attendanceRate} />
        </span>
      )}
    </div>
  )
}

// ---------- Payroll ----------

const PAYROLL_TEXT: Record<PayrollRun['status'], string> = {
  DRAFT: 'Draft. An admin has to process it.',
  PROCESSED: 'Processed. Waiting for an admin to pay it.',
  PAID: 'Paid.',
}

function PayrollCard() {
  const query = useQuery({ queryKey: ['payroll', 'runs'], queryFn: getPayrollRuns })
  return (
    <QueryCard dark title="Latest payroll" query={query} isEmpty={(runs) => runs.length === 0} emptyText="No payroll run yet.">
      {(runs) => {
        const run = runs[0]! // the backend sorts newest first
        return (
          <>
            <span className="text-dark-muted">
              {monthText(run.month)} · {run.employeeCount} {run.employeeCount === 1 ? 'employee' : 'employees'} · {PAYROLL_TEXT[run.status]}
            </span>
            <div className="flex flex-wrap items-end gap-3">
              <span className="big text-[40px]">{rupees(run.totalNet)}</span>
              <span className="pb-1 text-sm text-dark-muted">net pay</span>
            </div>
            <dl className="m-0 mt-auto flex flex-wrap gap-2.5">
              <PayrollAmount label="Gross" value={rupees(run.totalGross)} />
              <PayrollAmount label="Deductions" value={'−' + rupees(run.totalDeduction)} />
            </dl>
          </>
        )
      }}
    </QueryCard>
  )
}

function PayrollAmount({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex-1 rounded-[18px] border border-dark-muted px-3.5 py-3">
      <dt className="text-[13px] text-dark-muted">{label}</dt>
      <dd className="m-0 text-lg">{value}</dd>
    </div>
  )
}

// ---------- Calendar ----------

// Calendar for the current month. Weekends are striped, today is yellow.
// It only shows dates: the backend has no holiday calendar yet.
function MonthCalendar() {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7 // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7

  const cells = Array.from({ length: cellCount }, (_, i) => {
    const date = new Date(year, month, i - offset + 1)
    return { date, inMonth: date.getMonth() === month, weekend: i % 7 >= 5 }
  })

  return (
    <div className="grid grid-cols-7 gap-2">
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => (
        <span key={d} className={`pl-2.5 text-[15px] ${i > 4 ? 'font-semibold' : 'text-muted'}`}>
          {d}
        </span>
      ))}
      {cells.map(({ date, inMonth, weekend }) => {
        const isToday = date.toDateString() === now.toDateString()
        const base = 'flex h-16 flex-col justify-between rounded-2xl border px-3 py-2 text-base'
        const look = isToday
          ? 'border-transparent bg-acc font-semibold text-[#14181D]'
          : weekend || !inMonth
            ? 'hatch border-line'
            : 'border-line bg-glass2'
        return (
          <div key={date.toISOString()} className={`${base} ${look} ${inMonth ? '' : 'opacity-55'}`}>
            <span>{date.getDate()}</span>
            {isToday && <span className="text-xs">Today</span>}
          </div>
        )
      })}
    </div>
  )
}
