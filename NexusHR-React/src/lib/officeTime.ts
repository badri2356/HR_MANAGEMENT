// The backend counts days in India time, so we do the same,
// even if this computer is set to another time zone.

// The day in India for a moment in time, e.g. "2026-12-26"
export function officeDay(date: Date) {
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
}

export function officeToday() {
  return officeDay(new Date())
}

// "2026-12"
export function officeMonth() {
  return officeToday().slice(0, 7)
}

// "2026-12-31T09:30:05Z" -> "31 Dec 2026, 03:00:05 pm" (India time)
export function officeDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
}

// "2026-11" -> "November 2026"
export function monthText(month: string | null | undefined) {
  if (!month) return '—'
  return new Date(month + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
}

// Move a month: ("2026-12", 1) -> "2027-01"
export function addMonths(month: string, count: number) {
  const [year, m] = month.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(year, m - 1 + count, 1)).toISOString().slice(0, 7)
}

// "09:30:00" -> "09:30"
export function shortTime(time: string | null | undefined) {
  return time?.slice(0, 5) ?? '—'
}

// 545 -> "9h 5m"
export function hoursText(minutes: number) {
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}
