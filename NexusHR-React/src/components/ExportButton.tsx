import { useMutation } from '@tanstack/react-query'
import { errorMessage } from '../lib/api'
import { ExportError } from '../lib/csv'
import { Icon } from './Icon'

// "Export CSV" button. onExport loads the data and starts the download; an error shows under the button.
export function ExportButton({ label = 'Export CSV', small = false, disabled = false, onExport }: {
  label?: string
  small?: boolean // for use inside a card
  disabled?: boolean
  onExport: () => Promise<void>
}) {
  const mutation = useMutation({ mutationFn: onExport })
  return (
    <span className="flex flex-col gap-2">
      <button
        type="button"
        className={`pill ${small ? 'h-10 border-track px-4' : ''}`}
        disabled={disabled || mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        <Icon name="download" size={18} /> {mutation.isPending ? 'Exporting…' : mutation.isError ? 'Try again' : label}
      </button>
      {mutation.error && (
        <span className="max-w-72 text-sm text-danger" role="alert">
          {mutation.error instanceof ExportError ? mutation.error.message : errorMessage(mutation.error)}
        </span>
      )}
    </span>
  )
}
