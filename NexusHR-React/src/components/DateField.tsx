// A labelled date input. color-scheme makes the browser's calendar icon and popup dark in dark mode.
export function DateField({ label, value, min, max, required = true, onChange }: {
  label: string
  value: string
  min?: string
  max?: string
  required?: boolean
  onChange: (v: string) => void
}) {
  return (
    <label className="flex min-w-[180px] flex-1 flex-col gap-1.5 text-sm text-muted">
      {label}
      <input
        type="date"
        required={required}
        className="field dark:[color-scheme:dark]"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
