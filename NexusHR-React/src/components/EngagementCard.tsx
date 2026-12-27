import { useQuery } from '@tanstack/react-query'
import { getEngagementResults } from '../api/teamApi'
import { monthText, officeMonth } from '../lib/officeTime'
import type { EngagementResults, EngagementScore } from '../types/team'
import { VerticalBar } from './common'
import { QueryCard } from './QueryCard'

// This month's pulse check results.
// scope "company" is for HR and ADMIN. For a manager, the backend sends only their own department.
export function EngagementCard({ scope }: { scope: 'company' | 'department' }) {
  const month = officeMonth()
  const query = useQuery({ queryKey: ['engagement', 'results', month], queryFn: () => getEngagementResults(month) })
  const pick = (r: EngagementResults) => (scope === 'company' ? r.company : r.departments?.[0])

  return (
    <QueryCard
      title={scope === 'company' ? 'Company engagement' : 'Department engagement'}
      query={query}
      isEmpty={(r) => !pick(r)?.responses}
      emptyText={`Nobody has answered the pulse check for ${monthText(month)} yet.`}
    >
      {(results) => <Scores score={pick(results)!} month={month} />}
    </QueryCard>
  )
}

function Scores({ score: s, month }: { score: EngagementScore; month: string }) {
  const answers = `${s.responses} ${s.responses === 1 ? 'answer' : 'answers'}`
  if (s.hidden) {
    return (
      <p className="m-0 text-muted">
        {s.name}: {answers} so far. Scores appear after 3 answers, to protect people’s privacy.
      </p>
    )
  }
  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <span className="big text-[44px]">{s.engagementPercent ?? '—'}%</span>
        <span className="pb-1 text-sm text-muted">{s.name} · {answers} · {monthText(month)}</span>
      </div>
      <div className="flex gap-2">
        <VerticalBar label="Job sat." value={s.jobSatisfaction ?? 0} max={5} />
        <VerticalBar label="Manager" value={s.managerSupport ?? 0} max={5} />
        <VerticalBar label="Balance" value={s.workLifeBalance ?? 0} max={5} />
        <VerticalBar label="Growth" value={s.careerGrowth ?? 0} max={5} />
      </div>
    </>
  )
}
