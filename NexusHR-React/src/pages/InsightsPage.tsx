import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getAttritionPrediction, getAttritionRisks, getSkillGaps } from '../api/adminApi'
import { Avatar, Chip, PageHeader, ProgressBar } from '../components/common'
import { EngagementCard } from '../components/EngagementCard'
import { Icon } from '../components/Icon'
import { QueryCard } from '../components/QueryCard'
import { BarsSkeleton, ListSkeleton } from '../components/Skeleton'
import { initials } from '../context/AuthContext'
import { enumLabel } from '../types/employee'
import type { AttritionRisk } from '../types/admin'

export function InsightsPage() {
  const [picked, setPicked] = useState<AttritionRisk | null>(null)

  return (
    <>
      <PageHeader title="AI insights" subtitle="Rule-based scores, explained in plain language by Spring AI" />
      <div className="flex flex-wrap items-start gap-5">
        <RiskList pickedId={picked?.employeeId} onPick={setPicked} />
        {picked ? (
          // key = start fresh for each person
          <Explanation key={picked.employeeId} person={picked} />
        ) : (
          <section className="glass flex flex-[1.6_1_460px] flex-col gap-2 p-7">
            <h2 className="m-0 text-[22px] font-normal">Why are they flagged?</h2>
            <p className="m-0 text-muted">Pick someone from the list to get an explanation.</p>
          </section>
        )}
      </div>
      <div className="flex flex-wrap items-start gap-5">
        <SkillGapsCard />
        <EngagementCard scope="company" />
      </div>
    </>
  )
}

function RiskList({ pickedId, onPick }: { pickedId?: number; onPick: (person: AttritionRisk) => void }) {
  const query = useQuery({ queryKey: ['insights', 'attrition'], queryFn: getAttritionRisks })
  return (
    <QueryCard title="Attrition risk" query={query} isEmpty={(p) => p.length === 0} emptyText="No working employees to score yet." skeleton={<ListSkeleton avatar />}>
      {(people) =>
        people.map((p) => (
          <button
            key={p.employeeId}
            type="button"
            aria-pressed={pickedId === p.employeeId}
            onClick={() => onPick(p)}
            className={`flex w-full cursor-pointer items-center gap-3.5 rounded-3xl p-3.5 text-left font-[inherit] text-ink ${
              pickedId === p.employeeId ? 'border-[1.5px] border-ink bg-solid' : 'border border-line bg-glass2'
            }`}
          >
            <Avatar text={initials(p.employeeName)} size={48} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-lg">{p.employeeName}</span>
              <span className="text-sm text-muted">{p.departmentName ?? 'No department'}</span>
            </span>
            <Chip tone={p.riskLevel === 'LOW' ? 'outline' : p.riskLevel === 'HIGH' ? 'dark' : 'acc'}>
              {enumLabel(p.riskLevel)} · {p.score ?? '—'}
            </Chip>
          </button>
        ))
      }
    </QueryCard>
  )
}

function Explanation({ person: p }: { person: AttritionRisk }) {
  const query = useQuery({
    queryKey: ['insights', 'prediction', p.employeeId],
    queryFn: () => getAttritionPrediction(p),
    staleTime: 5 * 60_000, // the AI is slow, so keep its answer for 5 minutes
    retry: false,
  })
  return (
    <QueryCard
      title={p.employeeName}
      query={query}
      size="flex-[1.6_1_460px]"
      emptyText="No explanation available yet."
      action={query.isFetching && <span className="text-sm text-muted" role="status">Asking the AI. This can take a minute…</span>}
    >
      {(prediction) => (
        <>
          {prediction.source !== 'AI' && (
            <span className="text-sm text-muted" role="status">
              AI explanation unavailable right now — showing rule-based reasons
            </span>
          )}

          <div className="flex flex-wrap gap-9">
            <BigStat label="Risk score" value={String(p.score ?? '—')} />
            <BigStat label="Attendance" value={p.attendanceRate == null ? '—' : `${p.attendanceRate}%`} />
            <BigStat label="Goal progress" value={p.goalProgress == null ? '—' : `${p.goalProgress}%`} />
          </div>

          <div className="card flex flex-col gap-2.5 px-[22px] py-5">
            <span className="font-semibold">Key drivers</span>
            {!prediction.reasons?.length && <span className="text-muted">No warning signs.</span>}
            {prediction.reasons?.map((reason) => (
              <span key={reason} className="flex gap-3 leading-normal">
                <span className="mt-2 h-2 w-2 flex-none rounded-full bg-ink" />
                {reason}
              </span>
            ))}
          </div>

          {prediction.recommendation && (
            <div className="card-dark flex flex-col gap-1.5 rounded-3xl px-[22px] py-5">
              <span className="flex items-center gap-2.5 text-[15px] font-semibold">
                <Icon name="ai" size={18} /> Recommended action
              </span>
              <span className="leading-normal">{prediction.recommendation}</span>
            </div>
          )}

          <span className="text-[13px] text-muted">
            {prediction.source === 'AI' && 'Written by AI · '}The risk level is always set by the rules
          </span>
        </>
      )}
    </QueryCard>
  )
}

function SkillGapsCard() {
  const query = useQuery({ queryKey: ['insights', 'skill-gaps'], queryFn: getSkillGaps })
  return (
    <QueryCard title="Skill gaps" query={query} isEmpty={(g) => g.length === 0} emptyText="No departments yet." skeleton={<BarsSkeleton />}>
      {(gaps) =>
        gaps.map((g) => (
          <div key={g.departmentId} className="flex flex-col gap-2.5">
            <span className="flex justify-between text-[17px]">
              <span>{g.departmentName}</span>
              {g.requiredSkills?.length > 0 && <span>{g.percentage ?? '—'}% covered</span>}
            </span>
            {!g.requiredSkills?.length ? (
              <span className="text-sm text-muted">No required skills are set for this department.</span>
            ) : (
              <>
                <ProgressBar value={g.percentage} />
                <span className="flex flex-wrap gap-2">
                  {g.missingSkills?.map((s) => <Chip key={s} tone="dark">Missing: {s}</Chip>)}
                  {g.singlePersonSkills?.map((s) => <Chip key={s} tone="outline">Only one: {s}</Chip>)}
                </span>
              </>
            )}
          </div>
        ))
      }
    </QueryCard>
  )
}

function BigStat({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex flex-col gap-2">
      <span className="text-[15px] text-muted">{label}</span>
      <span className="big text-[48px]">{value}</span>
    </span>
  )
}
