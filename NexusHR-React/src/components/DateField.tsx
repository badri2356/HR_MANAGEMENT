// A labelled date input. color-scheme makes the browser's calendar icon and popup dark in dark mode.
export function DateField({ label, value, min, onChange }: { label: string; value: string; min?: string; onChange: (v: string) => void }) {
  return (
    <label className="flex min-w-[180px] flex-1 flex-col gap-1.5 text-sm text-muted">
      {label}
      <input
        type="date"
        required
        className="field dark:[color-scheme:dark]"
        value={value}
        min={min}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
