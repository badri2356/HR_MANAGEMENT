import { downloadFile } from '../lib/api'
import { ExportButton } from './ExportButton'

// "Excel" and "PDF" buttons. The backend makes the file.
// url: the export endpoint. fileName: used only if the backend sends no name.
export function FileExportButtons({ url, month, fileName, small = false }: {
  url: string
  month?: string // "2026-12", only for exports of one month
  fileName: string
  small?: boolean
}) {
  const monthPart = month ? `&month=${month}` : ''
  return (
    <>
      <ExportButton label="Excel" small={small} onExport={() => downloadFile(`${url}?format=XLSX${monthPart}`, `${fileName}.xlsx`)} />
      <ExportButton label="PDF" small={small} onExport={() => downloadFile(`${url}?format=PDF${monthPart}`, `${fileName}.pdf`)} />
    </>
  )
}
