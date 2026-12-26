import type { ReactNode } from 'react'

// A labelled dropdown. The <option> colours are set because the browser draws that list itself.
export function SelectField({ label, value, onChange, required = false, children }: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  children: ReactNode
}) {
  return (
    <label className="flex min-w-[180px] flex-1 flex-col gap-1.5 text-sm text-muted">
      {label}
      <select
        className="field [&>option]:bg-solid [&>option]:text-ink"
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
    </label>
  )
}
