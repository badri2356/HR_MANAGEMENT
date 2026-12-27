import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createEmployee, getDepartments, getEmployees } from '../api/employeeApi'
import { errorMessage } from '../lib/api'
import { fullName } from '../types/employee'
import { DateField } from './DateField'
import { SelectField } from './SelectField'
import { TextField } from './TextField'

const EMPTY = {
  firstName: '', lastName: '', email: '', phone: '', designation: '',
  joiningDate: '', employmentType: 'FULL_TIME', departmentId: '', managerId: '',
}

// HR and ADMIN only. The backend creates the employee AND the login, then emails an invitation.
export function AddEmployeeForm({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(EMPTY)
  const set = (field: keyof typeof EMPTY) => (value: string) => setForm((old) => ({ ...old, [field]: value }))

  const departments = useQuery({ queryKey: ['departments'], queryFn: getDepartments })
  const people = useQuery({ queryKey: ['employees', 'all'], queryFn: () => getEmployees(0, 100) })
  const managers = people.data?.content?.filter((e) => e.employeeStatus === 'ACTIVE') ?? []
  const listError = departments.error ?? people.error

  const mutation = useMutation({
    mutationFn: () =>
      createEmployee({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null, // the backend refuses an empty text, but accepts null
        designation: form.designation.trim() || null,
        joiningDate: form.joiningDate,
        employmentType: form.employmentType,
        departmentId: Number(form.departmentId),
        managerId: form.managerId ? Number(form.managerId) : null,
      }),
    onSuccess: () => {
      setForm(EMPTY)
      return queryClient.invalidateQueries({ queryKey: ['employees'] })
    },
  })

  return (
    <section className="glass flex flex-col gap-4 p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[22px] font-normal">Add employee</h2>
        <button type="button" className="pill h-10 px-4" onClick={onClose}>Close</button>
      </div>
      {listError && (
        <div className="flex flex-wrap items-center gap-3" role="alert">
          <span>Couldn’t load departments or managers. {errorMessage(listError)}</span>
          <button type="button" className="pill pill-acc" onClick={() => { departments.refetch(); people.refetch() }}>Try again</button>
        </div>
      )}
      <form
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault()
          mutation.mutate()
        }}
      >
        <div className="flex flex-wrap gap-3">
          <TextField label="First name" value={form.firstName} onChange={set('firstName')} required maxLength={100} />
          <TextField label="Last name" value={form.lastName} onChange={set('lastName')} required maxLength={100} />
          <TextField label="Email" type="email" value={form.email} onChange={set('email')} required />
        </div>
        <div className="flex flex-wrap gap-3">
          <TextField
            label="Phone (optional)" type="tel" value={form.phone} onChange={set('phone')}
            pattern="\+?[0-9 ]{10,15}" title="10 to 15 digits, for example +91 98765 43210"
          />
          <TextField label="Designation (optional)" value={form.designation} onChange={set('designation')} maxLength={100} />
          <DateField label="Joining date" value={form.joiningDate} onChange={set('joiningDate')} />
        </div>
        <div className="flex flex-wrap gap-3">
          <SelectField label="Employment type" value={form.employmentType} onChange={set('employmentType')} required>
            <option value="FULL_TIME">Full time</option>
            <option value="CONTRACTOR">Contractor</option>
            <option value="INTERN">Intern</option>
          </SelectField>
          <SelectField label="Department" value={form.departmentId} onChange={set('departmentId')} required>
            <option value="">Choose…</option>
            {departments.data?.map((d) => <option key={d.id} value={d.id}>{d.departmentName}</option>)}
          </SelectField>
          <SelectField label="Manager (optional)" value={form.managerId} onChange={set('managerId')}>
            <option value="">No manager</option>
            {managers.map((m) => <option key={m.id} value={m.id}>{fullName(m)}</option>)}
          </SelectField>
        </div>
        <button type="submit" className="pill pill-acc self-start" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : 'Create employee'}
        </button>
        {mutation.isSuccess && (
          <p className="m-0" role="status">Employee created with status “Onboarding”. Approve them when their onboarding is complete.</p>
        )}
        {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
      </form>
    </section>
  )
}
