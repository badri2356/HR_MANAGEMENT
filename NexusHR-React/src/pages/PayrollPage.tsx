import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createPayrollRun, deletePayrollRun, getPayrollRun, getPayrollRuns, getSalary, payPayrollRun, processPayrollRun, saveSalary,
} from '../api/adminApi'
import { getEmployees } from '../api/employeeApi'
import { Chip, PageHeader } from '../components/common'
import { ConfirmButton } from '../components/ConfirmButton'
import { ExportButton } from '../components/ExportButton'
import { FileExportButtons } from '../components/FileExportButtons'
import { PayslipDownload } from '../components/PayslipDownload'
import { QueryCard } from '../components/QueryCard'
import { SelectField } from '../components/SelectField'
import { BarsSkeleton, FormSkeleton, ListSkeleton, LoadingArea } from '../components/Skeleton'
import { ShowFor } from '../components/ShowFor'
import { TextField } from '../components/TextField'
import { errorMessage } from '../lib/api'
import { downloadCsv, type CsvColumn } from '../lib/csv'
import { rupees } from '../lib/money'
import { addMonths, monthText, officeMonth } from '../lib/officeTime'
import { enumLabel, fullName } from '../types/employee'
import type { PayrollRun, RunPayslip, Salary } from '../types/admin'

// HR prepares the payroll, ADMIN processes and pays it (separation of duties, checked by the backend).
export function PayrollPage() {
  return (
    <>
      <PageHeader title="Payroll" subtitle="Draft → processed → paid" />
      <div className="flex flex-wrap items-start gap-5">
        <RunsCard />
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-5">
          <NewRunCard />
          <SalaryCard />
        </div>
      </div>
    </>
  )
}

function useRefreshPayroll() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['payroll'] })
}

// ---------- Runs ----------

function RunsCard() {
  const query = useQuery({ queryKey: ['payroll', 'runs'], queryFn: getPayrollRuns })
  return (
    <QueryCard title="Payroll runs" query={query} size="flex-[1.6_1_460px]" isEmpty={(r) => r.length === 0} emptyText="No payroll run yet." skeleton={<ListSkeleton />}>
      {(runs) => runs.map((run) => <RunRow key={run.id} run={run} />)}
    </QueryCard>
  )
}

function RunRow({ run }: { run: PayrollRun }) {
  const refresh = useRefreshPayroll()
  const [open, setOpen] = useState(false)
  const mutation = useMutation({
    mutationFn: (action: 'process' | 'pay' | 'delete') =>
      action === 'process' ? processPayrollRun(run.id) : action === 'pay' ? payPayrollRun(run.id) : deletePayrollRun(run.id),
    onSettled: refresh,
  })

  return (
    <div className="card flex flex-col gap-3.5 p-[18px]">
      <span className="flex items-start justify-between gap-3">
        <span className="flex flex-col gap-1">
          <span className="text-lg">{monthText(run.month)}</span>
          <span className="text-sm text-muted">
            {run.employeeCount} {run.employeeCount === 1 ? 'employee' : 'employees'} · gross {rupees(run.totalGross)} · deductions {rupees(run.totalDeduction)}
          </span>
        </span>
        <Chip tone={run.status === 'PAID' ? 'acc' : run.status === 'PROCESSED' ? 'dark' : 'outline'}>{enumLabel(run.status)}</Chip>
      </span>
      <span className="big text-[32px]">{rupees(run.totalNet)} <span className="text-sm tracking-normal text-muted">net pay</span></span>

      <span className="flex flex-wrap gap-2">
        <button type="button" className="pill h-10 border-track px-4" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Hide payslips' : 'Show payslips'}
        </button>
        <ExportButton small onExport={() => exportRun(run)} />
        <FileExportButtons small url={`/api/payroll/runs/${run.id}/export`} fileName={`payroll-${run.month}`} />
        {run.status === 'DRAFT' && (
          <>
            <ShowFor roles={['ADMIN']}>
              <ConfirmButton
                accent label="Process" question="Process this run? It can’t be changed or deleted afterwards." confirmLabel="Yes, process"
                disabled={mutation.isPending} onConfirm={() => mutation.mutate('process')}
              />
            </ShowFor>
            <ConfirmButton
              label="Delete draft" question="Delete this draft?" confirmLabel="Yes, delete"
              disabled={mutation.isPending} onConfirm={() => mutation.mutate('delete')}
            />
          </>
        )}
        {run.status === 'PROCESSED' && (
          <ShowFor roles={['ADMIN']}>
            <ConfirmButton
              accent label="Mark as paid" question={`Pay ${rupees(run.totalNet)}? Employees get their payslip and a notification.`} confirmLabel="Yes, pay"
              disabled={mutation.isPending} onConfirm={() => mutation.mutate('pay')}
            />
          </ShowFor>
        )}
      </span>
      {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
      {open && <Payslips run={run} />}
    </div>
  )
}

const COLUMNS: CsvColumn<RunPayslip>[] = [
  { title: 'Employee', value: (p) => p.employeeName },
  { title: 'Working days', value: (p) => p.workingDays },
  { title: 'Absent days', value: (p) => p.absentDays },
  { title: 'Half days', value: (p) => p.halfDays },
  { title: 'Gross pay', value: (p) => p.grossPay },
  { title: 'Deductions', value: (p) => p.totalDeduction },
  { title: 'Net pay', value: (p) => p.netPay },
]

// The status is in the file name, so nobody mistakes a draft for the final numbers
async function exportRun(run: PayrollRun) {
  const fresh = (await getPayrollRun(run.id)) ?? run
  downloadCsv(`payroll-${fresh.month}-${fresh.status.toLowerCase()}.csv`, COLUMNS, fresh.payslips ?? [])
}

function Payslips({ run }: { run: PayrollRun }) {
  const { data, isError, error, refetch } = useQuery({ queryKey: ['payroll', 'run', run.id], queryFn: () => getPayrollRun(run.id) })
  if (data !== undefined) {
    const payslips = data?.payslips ?? []
    if (payslips.length === 0) return <span className="text-sm text-muted">No payslips in this run.</span>
    return (
      <ul className="m-0 flex list-none flex-col p-0">
        {payslips.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-track py-3">
            <span className="flex flex-col">
              <span>{p.employeeName}</span>
              <span className="text-sm text-muted">{p.absentDays} of {p.workingDays} days absent{p.halfDays > 0 && ` · ${p.halfDays} half ${p.halfDays === 1 ? 'day' : 'days'}`}</span>
            </span>
            <span className="flex flex-wrap items-center gap-4">
              <span className="flex flex-col items-end">
                <span>{rupees(p.netPay)}</span>
                <span className="text-sm text-muted">{rupees(p.grossPay)} − {rupees(p.totalDeduction)}</span>
              </span>
              {/* No PDF for a draft: it can still change, and the PDF doesn't say "draft" */}
              {run.status !== 'DRAFT' && <PayslipDownload payslip={{ id: p.id, month: run.month }} employeeName={p.employeeName} />}
            </span>
          </li>
        ))}
      </ul>
    )
  }
  if (isError) {
    return (
      <span className="flex flex-wrap items-center gap-3" role="alert">
        {errorMessage(error)}
        <button type="button" className="pill pill-acc h-10" onClick={() => refetch()}>Try again</button>
      </span>
    )
  }
  return <LoadingArea label="Loading payslips" className="flex flex-col gap-4"><BarsSkeleton /></LoadingArea>
}

function NewRunCard() {
  const refresh = useRefreshPayroll()
  const [month, setMonth] = useState(officeMonth())
  const mutation = useMutation({ mutationFn: createPayrollRun, onSuccess: refresh })
  const months = Array.from({ length: 6 }, (_, i) => addMonths(officeMonth(), -i))
  const skipped = mutation.data?.skippedEmployees ?? []

  return (
    <section className="glass flex flex-col gap-4 p-6">
      <h2 className="m-0 text-[22px] font-normal">New payroll run</h2>
      <SelectField label="Month" value={month} onChange={setMonth}>
        {months.map((m) => <option key={m} value={m}>{monthText(m)}</option>)}
      </SelectField>
      {month === officeMonth() && (
        <span className="text-sm text-muted">This month isn’t over yet. Absences from today on aren’t counted.</span>
      )}
      <button type="button" className="pill pill-acc" disabled={mutation.isPending} onClick={() => mutation.mutate(month)}>
        {mutation.isPending ? 'Calculating…' : 'Create draft'}
      </button>
      {mutation.isSuccess && (
        <div role="status" className="flex flex-col gap-1">
          <span>
            Draft created
            {mutation.data?.employeeCount != null && ` for ${mutation.data.employeeCount} ${mutation.data.employeeCount === 1 ? 'employee' : 'employees'}`}.
          </span>
          {skipped.length > 0 && <span className="text-sm text-muted">Skipped: {skipped.join(', ')}</span>}
        </div>
      )}
      {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
    </section>
  )
}

// ---------- Salary ----------

function SalaryCard() {
  const [employeeId, setEmployeeId] = useState('')
  const people = useQuery({ queryKey: ['employees', 'all'], queryFn: () => getEmployees(0, 100) })
  return (
    <QueryCard title="Monthly salary" query={people} size="" isEmpty={(p) => !p.content?.length} emptyText="No employees yet." skeleton={<FormSkeleton />}>
      {(page) => (
        <>
          <SelectField label="Employee" value={employeeId} onChange={setEmployeeId}>
            <option value="">Choose…</option>
            {page.content.filter((e) => e.employeeStatus !== 'EXITED').map((e) => <option key={e.id} value={e.id}>{fullName(e)}</option>)}
          </SelectField>
          {employeeId && <SalaryLoader key={employeeId} employeeId={Number(employeeId)} />}
        </>
      )}
    </QueryCard>
  )
}

function SalaryLoader({ employeeId }: { employeeId: number }) {
  const { data, isError, error, refetch } = useQuery({ queryKey: ['payroll', 'salary', employeeId], queryFn: () => getSalary(employeeId) })
  if (data !== undefined) return <SalaryForm employeeId={employeeId} salary={data} />
  if (isError) {
    return (
      <span className="flex flex-wrap items-center gap-3" role="alert">
        {errorMessage(error)}
        <button type="button" className="pill pill-acc h-10" onClick={() => refetch()}>Try again</button>
      </span>
    )
  }
  return <LoadingArea label="Loading salary" className="flex flex-col gap-3.5"><FormSkeleton fields={3} /></LoadingArea>
}

function SalaryForm({ employeeId, salary }: { employeeId: number; salary: Salary | null }) {
  const refresh = useRefreshPayroll()
  const [basic, setBasic] = useState(String(salary?.basic ?? ''))
  const [hra, setHra] = useState(String(salary?.hra ?? 0))
  const [allowances, setAllowances] = useState(String(salary?.allowances ?? 0))
  const [pfApplicable, setPfApplicable] = useState(salary?.pfApplicable ?? true)
  const mutation = useMutation({
    mutationFn: () => saveSalary(employeeId, { basic: Number(basic), hra: Number(hra), allowances: Number(allowances), pfApplicable }),
    onSuccess: refresh,
  })
  const amount = { type: 'number', min: 0, step: '0.01', required: true }

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault()
        mutation.mutate()
      }}
    >
      {!salary && <span className="text-sm text-muted">No salary set yet. Without it, this person is skipped in payroll.</span>}
      <TextField label="Basic (₹)" value={basic} onChange={setBasic} {...amount} min={1} />
      <TextField label="HRA (₹)" value={hra} onChange={setHra} {...amount} />
      <TextField label="Allowances (₹)" value={allowances} onChange={setAllowances} {...amount} />
      <label className="flex items-center gap-2.5">
        <input type="checkbox" className="h-5 w-5 accent-ink" checked={pfApplicable} onChange={(e) => setPfApplicable(e.target.checked)} />
        Deduct provident fund (PF)
      </label>
      <span>Gross per month: {rupees(Number(basic) + Number(hra) + Number(allowances))}</span>
      <button type="submit" className="pill pill-acc" disabled={mutation.isPending}>
        {mutation.isPending ? 'Saving…' : 'Save salary'}
      </button>
      {mutation.isSuccess && <p className="m-0" role="status">Salary saved. It’s used for new payroll runs.</p>}
      {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
    </form>
  )
}
