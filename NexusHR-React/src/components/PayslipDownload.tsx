import { useMutation } from '@tanstack/react-query'
import { downloadPayslip } from '../api/selfServiceApi'
import { errorMessage } from '../lib/api'
import { monthText } from '../lib/officeTime'
import type { Payslip } from '../types/selfService'
import { Icon } from './Icon'

// "Download PDF" button for one payslip. An error (403, 404, server down) shows under the button.
export function PayslipDownload({ payslip, employeeName, dark = false }: {
  payslip: Pick<Payslip, 'id' | 'month'>
  employeeName?: string // for screen readers, when the list shows several people
  dark?: boolean
}) {
  const download = useMutation({ mutationFn: downloadPayslip })
  const label = download.isPending ? 'Downloading…' : download.isError ? 'Try again' : 'Download PDF'
  return (
    <div className={`flex flex-col gap-2 ${dark ? 'mt-auto' : ''}`}>
      <button
        type="button"
        className={`pill ${dark ? 'pill-acc' : 'h-10 border-track px-4'}`}
        aria-label={`${label}, payslip ${employeeName ? `${employeeName}, ` : ''}${monthText(payslip.month)}`}
        disabled={download.isPending}
        onClick={() => download.mutate(payslip)}
      >
        <Icon name="download" size={18} /> {label}
      </button>
      {download.error && (
        <p className={`m-0 text-sm ${dark ? 'text-dark-muted' : 'text-danger'}`} role="alert">{errorMessage(download.error)}</p>
      )}
    </div>
  )
}
