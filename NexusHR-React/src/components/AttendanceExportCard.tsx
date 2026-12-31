import { useState } from 'react'
import { officeMonth } from '../lib/officeTime'
import { FileExportButtons } from './FileExportButtons'
import { TextField } from './TextField'

// HR and ADMIN: everyone's attendance of one month as a file
export function AttendanceExportCard() {
  const [month, setMonth] = useState(officeMonth())
  return (
    <section className="glass flex flex-wrap items-end gap-4 p-6 dark:[color-scheme:dark]">
      <div className="flex flex-[2_1_260px] flex-col gap-1">
        <h2 className="m-0 text-[22px] font-normal">Export company attendance</h2>
        <p className="m-0 text-sm text-muted">Every check-in and check-out of the month. Days without a check-in are not in the file.</p>
      </div>
      <TextField label="Month" type="month" value={month} max={officeMonth()} onChange={setMonth} />
      {/* An empty month field would give an error from the backend, so the buttons wait for a month */}
      {/* key: another month gets new buttons, so an old error message disappears */}
      {month && <FileExportButtons key={month} url="/api/attendance/export" month={month} fileName={`attendance-${month}`} />}
    </section>
  )
}
