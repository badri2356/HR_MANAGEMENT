import { useState, type FormEvent } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getAuditLogs } from '../api/auditApi'
import { PageHeader } from '../components/common'
import { DateField } from '../components/DateField'
import { ExportButton } from '../components/ExportButton'
import { QueryCard } from '../components/QueryCard'
import { SelectField } from '../components/SelectField'
import { ListSkeleton } from '../components/Skeleton'
import { TextField } from '../components/TextField'
import { downloadCsv, getAllPages, type CsvColumn } from '../lib/csv'
import { officeDateTime, officeToday } from '../lib/officeTime'
import { AUDIT_ACTIONS, type AuditFilters, type AuditLog } from '../types/audit'
import { enumLabel } from '../types/employee'

const PAGE_SIZE = 20
const NO_FILTERS: AuditFilters = { action: '', user: '', from: '', to: '' }

// Who did what, and when. Only for ADMIN (RoleRoute here, @PreAuthorize in the backend).
export function AuditLogPage() {
  // "filters" is what we asked the backend for. The form below has its own copy until you press Search,
  // so we don't send a request for every letter you type.
  const [filters, setFilters] = useState(NO_FILTERS)
  const [page, setPage] = useState(0) // Spring pages start at 0

  const query = useQuery({
    queryKey: ['audit-logs', filters, page],
    queryFn: () => getAuditLogs(filters, page, PAGE_SIZE),
    placeholderData: keepPreviousData, // keep showing the old page while the next one loads
  })
  const total = query.data?.totalElements

  function search(next: AuditFilters) {
    const nothingChanged = page === 0 && JSON.stringify(next) === JSON.stringify(filters)
    setFilters(next)
    setPage(0)
    // Same search again = the same key, so React Query would not ask the backend. We want the newest entries.
    if (nothingChanged) query.refetch()
  }

  return (
    <>
      <PageHeader
        title="Audit log"
        subtitle="Who did what, and when. Newest first"
        actions={<ExportButton disabled={!total} onExport={() => exportLogs(filters)} />}
      />
      <FilterForm onSearch={search} />
      <QueryCard
        title="Entries"
        query={query}
        size=""
        isEmpty={(p) => p.content.length === 0}
        emptyText="No entries match these filters."
        skeleton={<ListSkeleton rows={6} />}
        action={total !== undefined && <span className="text-muted">{total.toLocaleString('en-IN')} found</span>}
      >
        {(data) => (
          <>
            <ul className={`card m-0 flex list-none flex-col px-[18px] py-1 ${query.isPlaceholderData ? 'opacity-60' : ''}`}>
              {data.content.map((log) => <LogRow key={log.id} log={log} />)}
            </ul>
            {data.totalPages > 1 && (
              <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3">
                <button type="button" className="pill" disabled={page === 0} onClick={() => setPage(page - 1)}>← Previous</button>
                <span className="text-muted">Page {data.page + 1} of {data.totalPages}</span>
                <button type="button" className="pill" disabled={data.last || query.isPlaceholderData} onClick={() => setPage(page + 1)}>Next →</button>
              </nav>
            )}
          </>
        )}
      </QueryCard>
    </>
  )
}

function FilterForm({ onSearch }: { onSearch: (filters: AuditFilters) => void }) {
  const [draft, setDraft] = useState(NO_FILTERS)
  const change = (part: Partial<AuditFilters>) => setDraft({ ...draft, ...part })

  function submit(event: FormEvent) {
    event.preventDefault()
    onSearch({ ...draft, user: draft.user.trim() })
  }
  function clear() {
    setDraft(NO_FILTERS)
    onSearch(NO_FILTERS)
  }

  return (
    <form className="glass flex flex-wrap items-end gap-4 p-6" onSubmit={submit}>
      <SelectField label="Action" value={draft.action} onChange={(action) => change({ action })}>
        <option value="">All actions</option>
        {AUDIT_ACTIONS.map((action) => <option key={action} value={action}>{enumLabel(action)}</option>)}
      </SelectField>
      <TextField label="User email" type="search" placeholder="Part of the email" value={draft.user} onChange={(user) => change({ user })} />
      <DateField label="From" required={false} max={draft.to || officeToday()} value={draft.from} onChange={(from) => change({ from })} />
      <DateField label="To" required={false} min={draft.from} max={officeToday()} value={draft.to} onChange={(to) => change({ to })} />
      <span className="flex h-[54px] items-center gap-2.5">
        <button type="submit" className="pill pill-acc">Search</button>
        <button type="button" className="pill" onClick={clear}>Clear</button>
      </span>
    </form>
  )
}

function LogRow({ log }: { log: AuditLog }) {
  const record = log.entityId == null ? '' : `${enumLabel(log.entityType)} #${log.entityId}`
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1.5 border-t border-track py-3.5 first:border-t-0">
      <span className="flex min-w-0 flex-[1_1_320px] flex-col gap-1">
        <span className="text-[17px]">{enumLabel(log.action)}</span>
        <span className="text-sm text-muted wrap-anywhere">
          {log.userEmail}{log.userRole && ` (${log.userRole.split(',').map(roleLabel).join(', ')})`}
        </span>
        {(record || log.details) && <span className="text-sm wrap-anywhere">{[record, log.details].filter(Boolean).join(' · ')}</span>}
      </span>
      <span className="flex flex-col gap-1 text-sm text-muted sm:items-end">
        <span>{officeDateTime(log.createdAt)}</span>
        {log.ipAddress && <span>{log.ipAddress}</span>}
      </span>
    </li>
  )
}

const roleLabel = (role: string) => (role === 'HR' ? 'HR' : enumLabel(role))

const COLUMNS: CsvColumn<AuditLog>[] = [
  { title: 'Time (India)', value: (l) => officeDateTime(l.createdAt) },
  { title: 'Action', value: (l) => l.action },
  { title: 'User', value: (l) => l.userEmail },
  { title: 'Role', value: (l) => l.userRole },
  { title: 'Record type', value: (l) => l.entityType },
  { title: 'Record id', value: (l) => l.entityId },
  { title: 'Details', value: (l) => l.details },
  { title: 'IP address', value: (l) => l.ipAddress },
]

// All pages of the current search, not only the page on screen
async function exportLogs(filters: AuditFilters) {
  const logs = await getAllPages((page, size) => getAuditLogs(filters, page, size))
  downloadCsv(`audit-log-${officeToday()}.csv`, COLUMNS, logs)
}
