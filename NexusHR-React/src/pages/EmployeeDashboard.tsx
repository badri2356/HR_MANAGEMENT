import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getMyGoals, getMyPayslips, getMyPulse, submitPulse } from '../api/selfServiceApi'
import { AttendanceCard } from '../components/AttendanceCard'
import { Chip, NoProfilePanel, PageHeader, ProgressBar, VerticalBar } from '../components/common'
import { Icon } from '../components/Icon'
import { LeaveBalanceCard } from '../components/LeaveBalanceCard'
import { NotificationsCard } from '../components/NotificationsCard'
import { QueryCard } from '../components/QueryCard'
import { ListSkeleton } from '../components/Skeleton'
import { displayName, useAuth } from '../context/AuthContext'
import { errorMessage, isNotFound } from '../lib/api'
import { greeting, todayText } from '../lib/greeting'
import { rupees } from '../lib/money'
import { monthText, officeMonth } from '../lib/officeTime'
import { useMyProfile } from '../lib/useMyProfile'
import { enumLabel, formatDate } from '../types/employee'
import type { PulseAnswer } from '../types/selfService'

// The employee's home page. Every card shows only the logged-in person's own data.
export function EmployeeDashboard() {
  const { user } = useAuth()
  const profile = useMyProfile()
  const firstName = profile.data?.firstName ?? displayName(user).split(' ')[0]

  return (
    <>
      <PageHeader title={`${greeting()}, ${firstName}`} subtitle={todayText()} />
      {isNotFound(profile.error) ? (
        <NoProfilePanel />
      ) : (
        <>
          <div className="flex flex-wrap items-stretch gap-5">
            <AttendanceCard />
            <LeaveBalanceCard />
            <PayslipCard />
          </div>
          <div className="flex flex-wrap items-stretch gap-5">
            <GoalsCard />
            <PulseCard />
            <NotificationsCard />
          </div>
        </>
      )}
    </>
  )
}

// ---------- Payslip ----------

function PayslipCard() {
  const query = useQuery({ queryKey: ['payslips', 'me'], queryFn: getMyPayslips })
  return (
    <QueryCard dark title="Latest payslip" query={query} isEmpty={(p) => p.length === 0} emptyText="Your first payslip appears here after payroll is paid.">
      {(payslips) => {
        const latest = payslips[0]!
        return (
          <>
            <span className="text-dark-muted">{monthText(latest.month)}</span>
            <div className="flex flex-wrap items-end gap-3">
              <span className="big text-[44px]">{rupees(latest.netPay)}</span>
              <span className="pb-1 text-sm text-dark-muted">net pay</span>
            </div>
            <span className="text-sm text-dark-muted">
              Gross {rupees(latest.grossPay)} · Deductions {rupees(latest.totalDeduction)}
            </span>
            {/* The backend has no payslip download endpoint yet */}
            <button type="button" className="pill pill-acc mt-auto" disabled>
              <Icon name="download" size={18} /> Download coming soon
            </button>
          </>
        )
      }}
    </QueryCard>
  )
}

// ---------- Goals ----------

const GOALS_SHOWN = 3

function GoalsCard() {
  const query = useQuery({ queryKey: ['goals', 'me'], queryFn: getMyGoals })
  return (
    <QueryCard title="My goals" query={query} isEmpty={(g) => g.length === 0} emptyText="You have no goals yet." skeleton={<ListSkeleton />}>
      {(goals) => {
        const open = goals.filter((g) => g.status !== 'DONE') // the backend sorts by due date
        const average = Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length)
        return (
          <>
            <span className="text-muted">
              {average}% average progress · {goals.length - open.length} of {goals.length} done
            </span>
            {open.slice(0, GOALS_SHOWN).map((g) => (
              <div key={g.id} className="card flex flex-col gap-2.5 p-4">
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0 wrap-anywhere">{g.title}</span>
                  <Chip tone={g.status === 'ON_TRACK' ? 'acc' : 'dark'}>{enumLabel(g.status)}</Chip>
                </span>
                <ProgressBar value={g.progress} />
                <span className="flex justify-between text-sm text-muted">
                  <span>{g.progress}%</span>
                  <span>Due {formatDate(g.dueDate)}</span>
                </span>
              </div>
            ))}
            {open.length === 0 && <span>All your goals are done. Well done!</span>}
            {open.length > GOALS_SHOWN && <span className="text-sm text-muted">+{open.length - GOALS_SHOWN} more</span>}
          </>
        )
      }}
    </QueryCard>
  )
}

// ---------- Pulse check ----------

const QUESTIONS: { key: keyof PulseAnswer; label: string; short: string }[] = [
  { key: 'jobSatisfaction', label: 'Job satisfaction', short: 'Job sat.' },
  { key: 'managerSupport', label: 'Manager support', short: 'Manager' },
  { key: 'workLifeBalance', label: 'Work-life balance', short: 'Balance' },
  { key: 'careerGrowth', label: 'Career growth', short: 'Growth' },
]

function PulseCard() {
  const month = officeMonth()
  const query = useQuery({ queryKey: ['pulse', 'me', month], queryFn: () => getMyPulse(month) })
  return (
    <QueryCard title="Pulse check" query={query} action={query.data === null && <Chip>Pending</Chip>}>
      {(answer) =>
        answer === null ? (
          <PulseForm />
        ) : (
          <>
            <span className="text-muted">Thanks, you answered for {monthText(month)}.</span>
            <div className="flex gap-2">
              {QUESTIONS.map((q) => (
                <VerticalBar key={q.key} label={q.short} value={answer[q.key]} max={5} />
              ))}
            </div>
          </>
        )
      }
    </QueryCard>
  )
}

function PulseForm() {
  const queryClient = useQueryClient()
  const [answers, setAnswers] = useState<Partial<PulseAnswer>>({})
  const mutation = useMutation({
    mutationFn: submitPulse,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pulse', 'me'] }),
  })
  const complete = QUESTIONS.every((q) => answers[q.key] !== undefined)

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (complete) mutation.mutate(answers as PulseAnswer)
      }}
    >
      <span className="text-sm text-muted">1 = poor, 5 = great. You can answer once a month.</span>
      {QUESTIONS.map((q) => (
        <div key={q.key} role="group" aria-label={q.label} className="flex flex-wrap items-center justify-between gap-2">
          <span>{q.label}</span>
          <span className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={answers[q.key] === n}
                onClick={() => setAnswers((old) => ({ ...old, [q.key]: n }))}
                className={`h-9 w-9 cursor-pointer rounded-full border ${
                  answers[q.key] === n ? 'border-transparent bg-acc font-semibold text-[#14181D]' : 'border-line bg-glass2 text-ink'
                }`}
              >
                {n}
              </button>
            ))}
          </span>
        </div>
      ))}
      <button type="submit" className="pill pill-acc" disabled={!complete || mutation.isPending}>
        {mutation.isPending ? 'Sending…' : 'Send answers'}
      </button>
      {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
    </form>
  )
}
