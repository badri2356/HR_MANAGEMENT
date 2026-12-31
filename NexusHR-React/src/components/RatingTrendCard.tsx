import type { UseQueryResult } from '@tanstack/react-query'
import { monthText } from '../lib/officeTime'
import type { RatingTrendPoint } from '../types/trend'
import { VerticalBar } from './common'
import { QueryCard } from './QueryCard'

// Average review rating per month, one bar per month. Used for one person and for a whole team.
export function RatingTrendCard({ title, query }: { title: string; query: UseQueryResult<RatingTrendPoint[]> }) {
  return (
    <QueryCard
      title={title}
      query={query}
      isEmpty={(trend) => trend.every((point) => point.reviews === 0)}
      emptyText="No reviews in the last 6 months."
    >
      {(trend) => (
        <>
          <div className="flex gap-2">
            {trend.map((point) => <MonthBar key={point.month} point={point} />)}
          </div>
          <span className="text-sm text-muted">Average rating out of 5, last 6 months</span>
        </>
      )}
    </QueryCard>
  )
}

function MonthBar({ point }: { point: RatingTrendPoint }) {
  const month = monthText(point.month).slice(0, 3) // "December 2026" -> "Dec"
  if (point.averageRating !== null) {
    return <VerticalBar label={`${month} ${point.averageRating}`} value={point.averageRating} max={5} />
  }
  // No review is not the same as a rating of 0, so the bar stays empty and shows a dash
  return (
    <div className="flex flex-1 flex-col items-center gap-2.5">
      <div className="hatch h-[120px] w-3.5 rounded-full bg-track" role="img" aria-label={`${month}: no reviews`} />
      <span className="text-center text-[13px] text-muted">{month} –</span>
    </div>
  )
}
