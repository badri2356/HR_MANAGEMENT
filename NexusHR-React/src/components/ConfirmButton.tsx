import { useState } from 'react'

// A button that asks once more before doing something important, e.g. paying salaries.
export function ConfirmButton({ label, question, confirmLabel, accent = false, disabled = false, onConfirm }: {
  label: string
  question: string
  confirmLabel: string
  accent?: boolean
  disabled?: boolean
  onConfirm: () => void
}) {
  const [asking, setAsking] = useState(false)

  if (!asking) {
    return (
      <button type="button" className={`pill h-10 px-4 ${accent ? 'pill-acc' : 'border-track'}`} disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </button>
    )
  }
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="text-sm">{question}</span>
      <button
        type="button"
        className="pill pill-acc h-10 px-4"
        disabled={disabled}
        onClick={() => {
          setAsking(false)
          onConfirm()
        }}
      >
        {confirmLabel}
      </button>
      <button type="button" className="pill h-10 border-track px-4" onClick={() => setAsking(false)}>Go back</button>
    </span>
  )
}
