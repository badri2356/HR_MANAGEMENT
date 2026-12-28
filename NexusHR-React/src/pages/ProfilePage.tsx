import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { getMyPayslips } from '../api/selfServiceApi'
import { Avatar, Chip, NoProfilePanel, PageHeader } from '../components/common'
import { PayslipDownload } from '../components/PayslipDownload'
import { QueryCard } from '../components/QueryCard'
import { ListSkeleton, ProfileSkeleton } from '../components/Skeleton'
import { errorMessage, isNotFound } from '../lib/api'
import { rupees } from '../lib/money'
import { monthText } from '../lib/officeTime'
import { useMyProfile } from '../lib/useMyProfile'
import { employeeInitials, enumLabel, formatDate, fullName, statusLabel, type Employee } from '../types/employee'

// "My profile": every role sees their own data here.
// There is no id in the URL. The backend finds the person from the JWT, so nobody can open someone else's profile.
export function ProfilePage() {
  const { data, isPending, isError, error, refetch } = useMyProfile()

  return (
    <>
      <PageHeader title="My profile" subtitle="Your details as HR has them" />

      {/* 1. Loading */}
      {isPending && <ProfileSkeleton />}

      {/* 2. Empty: a login without an employee record */}
      {(data === null || (isError && isNotFound(error))) && <NoProfilePanel />}

      {/* 3. Error (server down, 500...) */}
      {isError && !isNotFound(error) && (
        <section className="glass flex flex-col items-start gap-3 p-8" role="alert">
          <h2 className="m-0 text-2xl font-normal">Couldn’t load your profile</h2>
          <p className="m-0 text-muted">{errorMessage(error)}</p>
          <button type="button" className="pill pill-acc" onClick={() => refetch()}>Try again</button>
        </section>
      )}

      {/* 4. Data */}
      {data && <ProfileDetails employee={data} />}
    </>
  )
}

function ProfileDetails({ employee: e }: { employee: Employee }) {
  const skills = e.skills ?? []

  return (
    <>
      <section className="glass flex flex-wrap items-center gap-5 p-6">
        <Avatar text={employeeInitials(e)} size={96} accent />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 className="big m-0 text-[36px]">{fullName(e)}</h2>
          <span className="text-lg text-muted">{e.designation ?? '—'}</span>
        </div>
        <Chip tone={e.employeeStatus === 'ACTIVE' ? 'acc' : e.employeeStatus === 'EXITED' ? 'outline' : 'dark'}>
          {statusLabel(e.employeeStatus)}
        </Chip>
      </section>

      <div className="flex flex-wrap items-stretch gap-5">
        <section className="glass flex flex-[2_1_420px] flex-col gap-4 p-6">
          <h2 className="m-0 text-[22px] font-normal">Work</h2>
          <dl className="card m-0 grid flex-1 grid-cols-1 content-start gap-5 p-5 sm:grid-cols-2">
            <Detail label="Employee code" value={e.employeeCode} />
            <Detail label="Department" value={e.departmentName} />
            <Detail label="Manager" value={e.managerName} />
            <Detail label="Joining date" value={formatDate(e.joiningDate)} />
            <Detail label="Employment type" value={e.employmentType && enumLabel(e.employmentType)} />
          </dl>
        </section>

        <section className="glass flex flex-[1_1_300px] flex-col gap-4 p-6">
          <h2 className="m-0 text-[22px] font-normal">Contact</h2>
          <dl className="card m-0 flex flex-1 flex-col gap-5 p-5">
            <Detail label="Email" value={e.email} />
            <Detail label="Phone" value={e.phone} />
          </dl>
        </section>
      </div>

      <section className="glass flex flex-col gap-4 p-6">
        <h2 className="m-0 text-[22px] font-normal">Skills</h2>
        {skills.length === 0 ? (
          <p className="m-0 text-muted">No skills added yet. HR can add them for you.</p>
        ) : (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {skills.map((skill) => (
              <li key={skill}>
                <Chip tone="dark">{skill}</Chip>
              </li>
            ))}
          </ul>
        )}
      </section>

      <MyPayslipsCard />
    </>
  )
}

// All my paid months, newest first, each with a PDF download
function MyPayslipsCard() {
  const query = useQuery({ queryKey: ['payslips', 'me'], queryFn: getMyPayslips })
  const box = useRef<HTMLDivElement>(null)
  const { hash, key } = useLocation() // key changes on every click, so a second click scrolls again

  // Opened from the "Payslip ready" notification (/profile#payslips): scroll here.
  // Again when loading ends, because the card is taller then.
  useEffect(() => {
    if (hash === '#payslips') box.current?.scrollIntoView()
  }, [hash, key, query.isPending])

  return (
    <div ref={box} id="payslips" className="scroll-mt-4">
      <QueryCard title="My payslips" query={query} size="" isEmpty={(p) => p.length === 0} emptyText="Your first payslip appears here after payroll is paid." skeleton={<ListSkeleton />}>
        {(payslips) => (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {payslips.map((p) => (
              <li key={p.id} className="card flex flex-wrap items-center justify-between gap-3 p-[18px]">
                <span className="flex flex-col gap-1">
                  <span className="text-lg">{monthText(p.month)}</span>
                  <span className="text-sm text-muted">
                    Net pay {rupees(p.netPay)} · gross {rupees(p.grossPay)} · deductions {rupees(p.totalDeduction)}
                  </span>
                </span>
                <PayslipDownload payslip={p} />
              </li>
            ))}
          </ul>
        )}
      </QueryCard>
    </div>
  )
}

// One label + value. An empty value shows as "—".
function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="m-0 text-[17px] wrap-anywhere">{value || '—'}</dd>
    </div>
  )
}
