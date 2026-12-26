import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { errorMessage } from '../lib/api'
import { LoadingArea, StatSkeleton } from './Skeleton'

// One dashboard card fed by one API call. It handles loading, error and empty,
// so each card only writes its own "data" part. If one call fails, the other cards still work.
export function QueryCard<T>({ title, query, isEmpty, emptyText = 'Nothing here yet.', action, dark = false, size = 'flex-[1_1_340px]', skeleton = <StatSkeleton />, children }: {
  title: string
  query: UseQueryResult<T>
  isEmpty?: (data: T) => boolean
  emptyText?: string
  action?: ReactNode
  dark?: boolean // true = use the contrasting card-dark
  size?: string // flex classes: how wide the card is in its row
  skeleton?: ReactNode // grey shapes while loading, similar to the real content
  children: (data: T) => ReactNode
}) {
  const { data, isError, error, refetch, isFetching } = query
  const muted = dark ? 'text-dark-muted' : 'text-muted'

  let body: ReactNode
  if (data !== undefined) {
    body = isEmpty?.(data) ? <p className={`m-0 ${muted}`}>{emptyText}</p> : children(data)
  } else if (isError) {
    body = (
      <div className="flex flex-col items-start gap-3" role="alert">
        <p className={`m-0 ${muted}`}>{errorMessage(error)}</p>
        <button type="button" className="pill pill-acc" disabled={isFetching} onClick={() => refetch()}>
          Try again
        </button>
      </div>
    )
  } else {
    body = <LoadingArea label={`Loading ${title}`} className="flex flex-col gap-4">{skeleton}</LoadingArea>
  }

  return (
    <section className={`${dark ? 'card-dark' : 'glass'} flex min-w-0 ${size} flex-col gap-4 p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-[22px] font-normal">{title}</h2>
        {action}
      </div>
      {body}
    </section>
  )
}
