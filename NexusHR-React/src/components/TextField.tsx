import type { InputHTMLAttributes } from 'react'

// A labelled text input. Extra props (type, required, maxLength...) go straight to the <input>.
export function TextField({ label, value, onChange, ...rest }: {
  label: string
  value: string
  onChange: (value: string) => void
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <label className="flex min-w-[180px] flex-1 flex-col gap-1.5 text-sm text-muted">
      {label}
      <input {...rest} className="field" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}
