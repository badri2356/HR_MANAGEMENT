import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Avatar, Chip, PageHeader } from '../components/common'
import { ExportButton } from '../components/ExportButton'
import { FileExportButtons } from '../components/FileExportButtons'
import { Icon } from '../components/Icon'
import { ShowFor } from '../components/ShowFor'
import { CardGridSkeleton, Skeleton } from '../components/Skeleton'
import { AddEmployeeForm } from '../components/AddEmployeeForm'
import { approveEmployee, getEmployees } from '../api/employeeApi'
import { errorMessage } from '../lib/api'
import { downloadCsv, getAllPages, type CsvColumn } from '../lib/csv'
import { officeToday } from '../lib/officeTime'
import {
  employeeInitials, formatDate, fullName, statusLabel,
  type Employee, type EmployeeStatus,
} from '../types/employee'

const PAGE_SIZE = 9 // 3 rows of 3 cards

const FILTERS: ('ALL' | EmployeeStatus)[] = ['ALL', 'ACTIVE', 'ONBOARDING', 'NOTICE_PERIOD', 'EXITED']

export function EmployeesPage() {
  const [page, setPage] = useState(0) // Spring pages start at 0
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('ALL')
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)

  // useQuery calls the API, remembers the answer, and gives us loading/error states.
  // queryKey = the "name" of this data. A new page number = a new key = a new API call.
  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['employees', page, PAGE_SIZE],
    queryFn: () => getEmployees(page, PAGE_SIZE),
    placeholderData: keepPreviousData, // keep showing the old page while the next one loads
  })

  const loaded = data !== undefined // null = the backend answered without data, shown as empty
  const employees = data?.content ?? []

  // Filter + search work on the employees of THIS page only (see note in the chat).
  const q = search.trim().toLowerCase()
  const shown = employees.filter(
    (e) =>
      (filter === 'ALL' || e.employeeStatus === filter) &&
      (!q || fullName(e).toLowerCase().includes(q) || (e.email ?? '').toLowerCase().includes(q)),
  )

  return (
    <>
      <PageHeader
        title="Employees"
        subtitle={loaded ? `${data?.totalElements ?? employees.length} people` : isError ? 'Not available' : <Skeleton className="my-1 h-4 w-20" />}
        actions={
          // Managers can view the list, but only ADMIN and HR can create (same rule as the backend)
          <ShowFor roles={['ADMIN', 'HR']}>
            <ExportButton onExport={exportEmployees} />
            <FileExportButtons url="/api/employees/export" fileName="employees" />
            <button type="button" className="pill pill-acc" aria-expanded={adding} onClick={() => setAdding(true)}>
              <Icon name="plus" size={18} /> Add employee
            </button>
          </ShowFor>
        }
      />

      {adding && <AddEmployeeForm onClose={() => setAdding(false)} />}

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="pill w-[280px] cursor-text">
          <Icon name="search" size={18} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email"
            aria-label="Search by name or email"
            className="w-full border-0 bg-transparent font-[inherit] text-[15px] text-ink outline-none placeholder:text-muted"
          />
        </label>
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`pill ${filter === f ? 'pill-acc' : ''}`}
          >
            {f === 'ALL' ? 'All' : statusLabel(f)}
          </button>
        ))}
      </div>

      {/* 1. First load */}
      {isPending && <CardGridSkeleton />}

      {/* 2. Error (server down, 403, 500...) */}
      {isError && (
        <div className="glass flex flex-col items-start gap-3 p-8" role="alert">
          <h2 className="m-0 text-2xl font-normal">Couldn’t load employees</h2>
          <p className="m-0 text-muted">{errorMessage(error)}</p>
          <button type="button" className="pill pill-acc" onClick={() => refetch()}>Try again</button>
        </div>
      )}

      {/* 3. Loaded but nothing to show */}
      {loaded && shown.length === 0 && (
        <div className="glass flex justify-center p-9 text-[17px]">
          {employees.length === 0 ? 'No employees to show yet.' : 'Nobody matches on this page. Try another filter or search.'}
        </div>
      )}

      {/* 4. The cards */}
      {loaded && shown.length > 0 && (
        <div className={`grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-[18px] ${isFetching ? 'opacity-60' : ''}`}>
          {shown.map((e) => (
            <EmployeeCard key={e.id} employee={e} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          <button type="button" className="pill" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            ← Previous
          </button>
          <span className="text-muted">Page {data.page + 1} of {data.totalPages}</span>
          <button type="button" className="pill" disabled={data.last} onClick={() => setPage((p) => p + 1)}>
            Next →
          </button>
        </nav>
      )}
    </>
  )
}

const COLUMNS: CsvColumn<Employee>[] = [
  { title: 'Code', value: (e) => e.employeeCode },
  { title: 'First name', value: (e) => e.firstName },
  { title: 'Last name', value: (e) => e.lastName },
  { title: 'Email', value: (e) => e.email },
  { title: 'Phone', value: (e) => e.phone },
  { title: 'Designation', value: (e) => e.designation },
  { title: 'Department', value: (e) => e.departmentName },
  { title: 'Manager', value: (e) => e.managerName },
  { title: 'Employment type', value: (e) => e.employmentType },
  { title: 'Status', value: (e) => e.employeeStatus },
  { title: 'Joined', value: (e) => e.joiningDate },
  { title: 'Exit date', value: (e) => e.exitDate },
]

// Everyone, not only this page or the current filter. The list can be up to 5 minutes old (cache in the backend).
async function exportEmployees() {
  downloadCsv(`employees-${officeToday()}.csv`, COLUMNS, await getAllPages(getEmployees))
}

function EmployeeCard({ employee: e }: { employee: Employee }) {
  return (
    <article className="glass flex flex-col gap-[18px] p-[22px]">
      <div className="flex items-center gap-3.5">
        <Avatar text={employeeInitials(e)} size={58} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[21px]">{fullName(e)}</span>
          <span className="text-[15px] text-muted">{e.designation ?? '—'}</span>
        </span>
        <Chip tone={e.employeeStatus === 'ACTIVE' ? 'acc' : e.employeeStatus === 'EXITED' ? 'outline' : 'dark'}>
          {statusLabel(e.employeeStatus)}
        </Chip>
      </div>
      <dl className="card m-0 grid grid-cols-2 gap-2.5 rounded-[20px] px-4 py-3.5 text-sm">
        <Field label="Department" value={e.departmentName ?? '—'} />
        <Field label="Joined" value={formatDate(e.joiningDate)} />
        <Field label="Manager" value={e.managerName ?? '—'} />
        <Field label="Code" value={e.employeeCode} />
        <div className="col-span-2">
          <Field label="Email" value={e.email} />
        </div>
      </dl>
      {e.employeeStatus === 'ONBOARDING' && (
        <ShowFor roles={['ADMIN', 'HR']}>
          <ApproveButton employee={e} />
        </ShowFor>
      )}
    </article>
  )
}

// Finishes onboarding. Only an ACTIVE employee can check in or apply for leave.
function ApproveButton({ employee }: { employee: Employee }) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => approveEmployee(employee.id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['employees'] }),
  })
  return (
    <>
      <button type="button" className="pill pill-acc" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
        {mutation.isPending ? 'Approving…' : 'Approve onboarding'}
      </button>
      {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
    </>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="m-0 text-base">{value}</dd>
    </div>
  )
}