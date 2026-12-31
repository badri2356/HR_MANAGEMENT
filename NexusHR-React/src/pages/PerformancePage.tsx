import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getEmployees } from '../api/employeeApi'
import { createGoal, createReview, getEmployeeGoals, getEmployeeReviews, getRatingTrend, getScoreCard, updateGoal } from '../api/performanceApi'
import { Chip, NoProfilePanel, PageHeader, ProgressBar } from '../components/common'
import { DateField } from '../components/DateField'
import { QueryCard } from '../components/QueryCard'
import { ListSkeleton, PerformanceSkeleton } from '../components/Skeleton'
import { RatingTrendCard } from '../components/RatingTrendCard'
import { SelectField } from '../components/SelectField'
import { useAuth } from '../context/AuthContext'
import { errorMessage, isNotFound } from '../lib/api'
import { officeToday } from '../lib/officeTime'
import { hasAnyRole, PAGE_ROLES } from '../lib/roles'
import { useMyProfile } from '../lib/useMyProfile'
import { enumLabel, formatDate, fullName, type Employee } from '../types/employee'
import type { GoalStatus } from '../types/performance'
import type { Goal } from '../types/selfService'

// Everyone sees their own goals and reviews. People with a team can also open a team member.
export function PerformancePage() {
  const { user } = useAuth()
  const profile = useMyProfile()
  const me = profile.data
  const mayHaveTeam = hasAnyRole(user, PAGE_ROLES.employees)

  // The backend sends a manager only their team, but HR and ADMIN get everyone, so we filter on managerId
  const people = useQuery({
    queryKey: ['employees', 'all'],
    queryFn: () => getEmployees(0, 100),
    enabled: mayHaveTeam && !!me,
  })
  const team = people.data?.content?.filter((e) => e.managerId === me?.id && e.employeeStatus !== 'EXITED') ?? []

  const [pickedId, setPickedId] = useState<number | null>(null)
  const person = team.find((e) => e.id === pickedId) ?? me

  return (
    <>
      <PageHeader title="Performance" subtitle="Goals, reviews and scores" />

      {profile.isPending && <PerformanceSkeleton />}
      {(isNotFound(profile.error) || me === null) && <NoProfilePanel />}
      {profile.isError && !me && !isNotFound(profile.error) && (
        <LoadError message={errorMessage(profile.error)} onRetry={() => profile.refetch()} />
      )}
      {people.isError && <LoadError message={`Couldn’t load your team. ${errorMessage(people.error)}`} onRetry={() => people.refetch()} />}

      {me && person && (
        <>
          {team.length > 0 && (
            <div className="flex flex-wrap gap-2.5" role="group" aria-label="Whose performance">
              {[me, ...team].map((e) => (
                <button
                  key={e.id}
                  type="button"
                  aria-pressed={person.id === e.id}
                  onClick={() => setPickedId(e.id)}
                  className={`pill ${person.id === e.id ? 'pill-acc' : ''}`}
                >
                  {e.id === me.id ? 'Me' : fullName(e)}
                </button>
              ))}
            </div>
          )}
          {/* key = forms start empty again when you switch person */}
          <PersonPerformance key={person.id} person={person} isMe={person.id === me.id} />
        </>
      )}
    </>
  )
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <section className="glass flex flex-col items-start gap-3 p-6" role="alert">
      <p className="m-0">{message}</p>
      <button type="button" className="pill pill-acc" onClick={onRetry}>Try again</button>
    </section>
  )
}

function PersonPerformance({ person, isMe }: { person: Employee; isMe: boolean }) {
  return (
    <>
      <div className="flex flex-wrap items-start gap-5">
        <GoalsCard person={person} isMe={isMe} />
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-5">
          <ScoreCardCard personId={person.id} />
          <PersonTrendCard personId={person.id} />
          <NewGoalCard person={person} isMe={isMe} />
        </div>
      </div>
      <div className="flex flex-wrap items-start gap-5">
        <ReviewsCard personId={person.id} />
        <NewReviewCard person={person} isMe={isMe} />
      </div>
    </>
  )
}

// After any change: refresh goals, reviews and score of everyone, plus "My goals" on the dashboard
function useRefreshPerformance() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['performance'] }),
      queryClient.invalidateQueries({ queryKey: ['goals'] }),
    ])
}

// ---------- Score ----------

function ScoreCardCard({ personId }: { personId: number }) {
  const query = useQuery({ queryKey: ['performance', 'score', personId], queryFn: () => getScoreCard(personId) })
  return (
    <QueryCard dark title="Score" query={query} size="" emptyText="No score yet.">
      {(s) => (
        <dl className="m-0 grid grid-cols-2 gap-4">
          <Stat label="Average progress" value={s.goalCompletion == null ? '—' : `${s.goalCompletion}%`} />
          <Stat label="Average rating" value={s.averageRating == null ? '—' : `${s.averageRating} / 5`} />
          <Stat label="Goals done" value={`${s.completedGoals ?? '—'} of ${s.totalGoals ?? '—'}`} />
          <Stat label="Reviews" value={String(s.totalReviews ?? '—')} />
        </dl>
      )}
    </QueryCard>
  )
}

// Starts with 'performance', so it reloads after a new review
function PersonTrendCard({ personId }: { personId: number }) {
  const query = useQuery({ queryKey: ['performance', 'trend', personId], queryFn: () => getRatingTrend(personId) })
  return <RatingTrendCard title="Rating trend" query={query} />
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-dark-muted">{label}</dt>
      <dd className="big m-0 mt-1 text-[28px]">{value}</dd>
    </div>
  )
}

// ---------- Goals ----------

function GoalsCard({ person, isMe }: { person: Employee; isMe: boolean }) {
  const query = useQuery({ queryKey: ['performance', 'goals', person.id], queryFn: () => getEmployeeGoals(person.id) })
  return (
    <QueryCard
      title={isMe ? 'My goals' : `${person.firstName}’s goals`}
      query={query}
      size="flex-[1.5_1_420px]"
      isEmpty={(g) => g.length === 0}
      emptyText="No goals yet."
      skeleton={<ListSkeleton />}
    >
      {(goals) => goals.map((g) => <GoalRow key={g.id} goal={g} />)}
    </QueryCard>
  )
}

const OPEN_STATUSES: GoalStatus[] = ['ON_TRACK', 'AT_RISK', 'BEHIND']

function GoalRow({ goal: g }: { goal: Goal }) {
  const refresh = useRefreshPerformance()
  const [editing, setEditing] = useState(false)
  const [progress, setProgress] = useState(g.progress ?? 0)
  const [status, setStatus] = useState<GoalStatus>(g.status)

  const mutation = useMutation({
    // At 100% the backend sets DONE itself. Below 100% a goal can't be DONE, so we send an open status.
    mutationFn: () => updateGoal(g.id, progress === 100 ? { progress } : { progress, status: status === 'DONE' ? 'ON_TRACK' : status }),
    onSuccess: async () => {
      await refresh()
      setEditing(false)
    },
  })

  function startEditing() {
    setProgress(g.progress ?? 0)
    setStatus(g.status)
    mutation.reset()
    setEditing(true)
  }

  return (
    <div className="card flex flex-col gap-3 p-[18px]">
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-[17px] wrap-anywhere">{g.title}</span>
        <Chip tone={g.status === 'ON_TRACK' ? 'acc' : g.status === 'DONE' ? 'outline' : 'dark'}>{enumLabel(g.status)}</Chip>
      </span>
      <ProgressBar value={editing ? progress : g.progress} />
      <span className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>{editing ? progress : g.progress}% · due {formatDate(g.dueDate)}</span>
        {!editing && (
          <button type="button" className="pill h-9 border-track px-4 text-sm" onClick={startEditing}>Update</button>
        )}
      </span>
      {editing && (
        <>
          <label className="flex flex-col gap-1.5 text-sm text-muted">
            Progress
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full accent-ink"
            />
          </label>
          {progress < 100 && (
            <span role="group" aria-label="Status" className="flex flex-wrap gap-2">
              {OPEN_STATUSES.map((s) => {
                const selected = (status === 'DONE' ? 'ON_TRACK' : status) === s
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setStatus(s)}
                    className={`pill h-9 px-4 text-sm ${selected ? 'pill-acc' : 'border-track'}`}
                  >
                    {enumLabel(s)}
                  </button>
                )
              })}
            </span>
          )}
          <span className="flex gap-2">
            <button type="button" className="pill pill-acc h-10" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
              {mutation.isPending ? 'Saving…' : 'Save'}
            </button>
            <button type="button" className="pill h-10 border-track" disabled={mutation.isPending} onClick={() => setEditing(false)}>
              Close
            </button>
          </span>
        </>
      )}
      {editing && mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
    </div>
  )
}

function NewGoalCard({ person, isMe }: { person: Employee; isMe: boolean }) {
  const refresh = useRefreshPerformance()
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const mutation = useMutation({
    mutationFn: () => createGoal({ employeeId: person.id, title, dueDate }),
    onSuccess: () => {
      setTitle('')
      setDueDate('')
      return refresh()
    },
  })
  return (
    <section className="glass flex flex-col gap-4 p-6">
      <h2 className="m-0 text-[22px] font-normal">{isMe ? 'Add a goal' : `Add a goal for ${person.firstName}`}</h2>
      <form
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault()
          mutation.mutate()
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm text-muted">
          Goal
          <input className="field" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <DateField label="Due date" value={dueDate} min={officeToday()} onChange={setDueDate} />
        <button type="submit" className="pill pill-acc" disabled={mutation.isPending}>
          {mutation.isPending ? 'Adding…' : 'Add goal'}
        </button>
        {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
      </form>
    </section>
  )
}

// ---------- Reviews ----------

function ReviewsCard({ personId }: { personId: number }) {
  const query = useQuery({ queryKey: ['performance', 'reviews', personId], queryFn: () => getEmployeeReviews(personId) })
  return (
    <QueryCard title="Reviews" query={query} size="flex-[1.5_1_420px]" isEmpty={(r) => r.length === 0} emptyText="No reviews yet." skeleton={<ListSkeleton />}>
      {(reviews) =>
        reviews.map((r) => (
          <div key={r.id} className="card flex flex-col gap-1.5 p-[18px]">
            <span className="flex items-center justify-between gap-3">
              <span className="text-[17px]">{enumLabel(r.type)} review · {r.reviewerName}</span>
              <Chip>{r.rating} / 5</Chip>
            </span>
            {r.comments && <span className="text-muted wrap-anywhere">{r.comments}</span>}
            <span className="text-[13px] text-muted">
              {r.submittedAt && new Date(r.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
          </div>
        ))
      }
    </QueryCard>
  )
}

function NewReviewCard({ person, isMe }: { person: Employee; isMe: boolean }) {
  const refresh = useRefreshPerformance()
  const [rating, setRating] = useState('')
  const [comments, setComments] = useState('')
  const mutation = useMutation({
    mutationFn: () => createReview({ employeeId: person.id, type: isMe ? 'SELF' : 'MANAGER', rating: Number(rating), comments }),
    onSuccess: () => {
      setRating('')
      setComments('')
      return refresh()
    },
  })
  return (
    <section className="glass flex min-w-0 flex-[1_1_340px] flex-col gap-4 p-6">
      <h2 className="m-0 text-[22px] font-normal">{isMe ? 'Write a self review' : `Review ${person.firstName}`}</h2>
      <form
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault()
          mutation.mutate()
        }}
      >
        <SelectField label="Rating" value={rating} onChange={setRating} required>
          <option value="">Choose…</option>
          <option value="5">5 · Excellent</option>
          <option value="4">4 · Good</option>
          <option value="3">3 · Okay</option>
          <option value="2">2 · Needs work</option>
          <option value="1">1 · Poor</option>
        </SelectField>
        <label className="flex flex-col gap-1.5 text-sm text-muted">
          Comments
          <textarea
            className="field h-28 resize-y rounded-[20px] py-3"
            maxLength={2000}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
          />
        </label>
        <button type="submit" className="pill pill-acc" disabled={mutation.isPending}>
          {mutation.isPending ? 'Sending…' : 'Send review'}
        </button>
        <span className="text-sm text-muted">A review can’t be changed after you send it.</span>
        {mutation.isSuccess && <p className="m-0" role="status">Review saved.</p>}
        {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
      </form>
    </section>
  )
}
