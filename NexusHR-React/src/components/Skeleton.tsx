import type { ReactNode } from 'react'

// Grey shimmer blocks shown while data loads. They copy the size of the real content, so the page doesn't jump.

// One block. Give it a size with classes: <Skeleton className="h-6 w-40" />
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton ${className}`} />
}

// Wraps the blocks and tells screen readers what is happening (they can't see the shimmer)
export function LoadingArea({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

const times = (count: number, render: (index: number) => ReactNode) => Array.from({ length: count }, (_, i) => render(i))

// ---------- Inside a card ----------

// A big number, a line and a block. The default for every QueryCard.
export function StatSkeleton() {
  return (
    <>
      <Skeleton className="h-11 w-36" />
      <Skeleton className="h-4 w-3/5" />
      <Skeleton className="h-24 rounded-[20px]" />
    </>
  )
}

// Rows with a title, a small line and a chip: leave requests, notifications, goals, reviews
export function ListSkeleton({ rows = 3, avatar = false }: { rows?: number; avatar?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {times(rows, (i) => (
        <div key={i} className="card flex items-center gap-3.5 p-[18px]">
          {avatar && <Skeleton className="h-12 w-12 flex-none rounded-full" />}
          <span className="flex min-w-0 flex-1 flex-col gap-2.5">
            <Skeleton className="h-5 w-3/5" />
            <Skeleton className="h-3.5 w-4/5" />
          </span>
          <Skeleton className="h-7 w-16 flex-none rounded-full" />
        </div>
      ))}
    </div>
  )
}

// Label + value above a thin bar: leave balance, skill gaps
export function BarsSkeleton({ rows = 3 }: { rows?: number }) {
  return times(rows, (i) => (
    <div key={i} className="flex flex-col gap-2.5">
      <span className="flex justify-between gap-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-32" />
      </span>
      <Skeleton className="h-2.5 rounded-full" />
    </div>
  ))
}

// Label + input
export function FormSkeleton({ fields = 1 }: { fields?: number }) {
  return times(fields, (i) => (
    <div key={i} className="flex flex-col gap-2.5">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="h-[54px] rounded-full" />
    </div>
  ))
}

// ---------- Whole cards and pages ----------

function CardSkeleton({ size = 'flex-[1_1_340px]', children }: { size?: string; children: ReactNode }) {
  return (
    <div className={`glass flex min-w-0 ${size} flex-col gap-4 p-6`}>
      <Skeleton className="h-[26px] w-40" />
      {children}
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <>
      <div className="flex flex-wrap items-stretch gap-5">
        <CardSkeleton><StatSkeleton /></CardSkeleton>
        <CardSkeleton><BarsSkeleton /></CardSkeleton>
        <CardSkeleton><StatSkeleton /></CardSkeleton>
      </div>
      <div className="flex flex-wrap items-stretch gap-5">
        <CardSkeleton><ListSkeleton /></CardSkeleton>
        <CardSkeleton><StatSkeleton /></CardSkeleton>
        <CardSkeleton><ListSkeleton /></CardSkeleton>
      </div>
    </>
  )
}

export function PerformanceSkeleton() {
  return (
    <LoadingArea label="Loading performance" className="flex flex-wrap items-start gap-5">
      <CardSkeleton size="flex-[1.5_1_420px]"><ListSkeleton /></CardSkeleton>
      <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-5">
        <CardSkeleton size=""><StatSkeleton /></CardSkeleton>
        <CardSkeleton size=""><FormSkeleton fields={2} /></CardSkeleton>
      </div>
    </LoadingArea>
  )
}

// Same grid and card shape as EmployeesPage
export function CardGridSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <LoadingArea label="Loading employees" className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-[18px]">
      {times(cards, (i) => (
        <div key={i} className="glass flex flex-col gap-[18px] p-[22px]">
          <div className="flex items-center gap-3.5">
            <Skeleton className="h-[58px] w-[58px] flex-none rounded-full" />
            <span className="flex min-w-0 flex-1 flex-col gap-2.5">
              <Skeleton className="h-5 w-4/5" />
              <Skeleton className="h-4 w-3/5" />
            </span>
            <Skeleton className="h-7 w-16 flex-none rounded-full" />
          </div>
          <div className="card grid grid-cols-2 gap-2.5 rounded-[20px] px-4 py-3.5">
            {times(5, (field) => <LabelAndValue key={field} className={field === 4 ? 'col-span-2' : ''} />)}
          </div>
        </div>
      ))}
    </LoadingArea>
  )
}

// Same boxes as ProfilePage
export function ProfileSkeleton() {
  return (
    <LoadingArea label="Loading your profile" className="flex flex-col gap-7">
      <div className="glass flex flex-wrap items-center gap-5 p-6">
        <Skeleton className="h-24 w-24 flex-none rounded-full" />
        <span className="flex min-w-0 flex-1 flex-col gap-3">
          <Skeleton className="h-9 w-3/5 max-w-72" />
          <Skeleton className="h-5 w-2/5 max-w-44" />
        </span>
        <Skeleton className="h-7 w-16 rounded-full" />
      </div>
      <div className="flex flex-wrap items-stretch gap-5">
        <CardSkeleton size="flex-[2_1_420px]">
          <div className="card grid flex-1 grid-cols-1 content-start gap-5 p-5 sm:grid-cols-2">
            {times(5, (i) => <LabelAndValue key={i} />)}
          </div>
        </CardSkeleton>
        <CardSkeleton size="flex-[1_1_300px]">
          <div className="card flex flex-1 flex-col gap-5 p-5">
            {times(2, (i) => <LabelAndValue key={i} />)}
          </div>
        </CardSkeleton>
      </div>
      <CardSkeleton size="">
        <span className="flex gap-2">
          {times(4, (i) => <Skeleton key={i} className="h-7 w-20 rounded-full" />)}
        </span>
      </CardSkeleton>
    </LoadingArea>
  )
}

function LabelAndValue({ className = '' }: { className?: string }) {
  return (
    <span className={`flex flex-col gap-2 py-0.5 ${className}`}>
      <Skeleton className="h-3 w-16" />
      <Skeleton className="h-4 w-28" />
    </span>
  )
}

// The whole screen while we check the saved login.
// The sidebar and <main> use the same size classes as Layout.tsx: change them together.
export function AppShellSkeleton() {
  return (
    <LoadingArea label="Loading" className="flex min-h-screen flex-col lg:flex-row">
      <div className="glass m-4 flex flex-col gap-8 px-3.5 py-6 lg:sticky lg:top-4 lg:mr-0 lg:h-[calc(100vh-32px)] lg:w-[248px] lg:flex-none">
        <div className="flex items-center gap-3 px-2">
          <Skeleton className="h-10 w-10 rounded-full" />
          <Skeleton className="h-6 w-24" />
        </div>
        <div className="flex flex-row flex-wrap gap-1.5 lg:flex-col">
          {times(6, (i) => (
            <span key={i} className="flex h-12 items-center gap-3 px-4">
              <Skeleton className="h-5 w-5 flex-none rounded-full" />
              <Skeleton className={`h-4 ${i % 2 ? 'w-28' : 'w-20'}`} />
            </span>
          ))}
        </div>
        <div className="card mt-auto flex items-center gap-3 rounded-full p-2.5">
          <Skeleton className="h-[42px] w-[42px] flex-none rounded-full" />
          <span className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-3 w-14" />
          </span>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-7 px-5 pb-10 pt-4 lg:px-9 lg:pt-8">
        <div className="flex items-center justify-between gap-4">
          <span className="flex min-w-0 flex-1 flex-col gap-3.5">
            <Skeleton className="h-11 w-4/5 max-w-96 md:h-12" />
            <Skeleton className="h-5 w-3/5 max-w-52" />
          </span>
          <Skeleton className="h-[50px] w-[50px] flex-none rounded-full" />
        </div>
        <DashboardSkeleton />
      </div>
    </LoadingArea>
  )
}
