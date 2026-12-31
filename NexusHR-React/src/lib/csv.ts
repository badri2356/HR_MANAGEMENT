import type { PageResponse } from '../types/api'

// Makes CSV files in the browser, from the same API answers the pages use.
// So everyone can export only what the backend lets them see.

// One column of the file: its title, and how to read its value from a row
export interface CsvColumn<T> {
  title: string
  value: (row: T) => string | number | null | undefined
}

export function downloadCsv<T>(fileName: string, columns: CsvColumn<T>[], rows: T[]) {
  const lines = [columns.map((c) => cell(c.title)), ...rows.map((row) => columns.map((c) => cell(c.value(row))))]
  // \uFEFF tells Excel that the file is UTF-8, otherwise names like "Zoë" look broken
  const file = new Blob(['\uFEFF' + lines.map((line) => line.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })

  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000) // free the memory after the download has started
}

function cell(value: string | number | null | undefined) {
  if (value == null) return ''
  if (typeof value === 'number') return String(value)
  // Excel runs a text that starts with = + - or @ as a formula. Someone could put one in a name.
  // A ' in front makes it normal text (also keeps the + of phone numbers).
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replaceAll('"', '""')}"`
}

const MAX_ROWS = 10_000

// Loads every page of a list, 100 rows at a time (the most the backend allows)
export async function getAllPages<T extends { id: number }>(getPage: (page: number, size: number) => Promise<PageResponse<T> | null>) {
  const rows = new Map<number, T>() // by id: a row that moved to the next page meanwhile is not counted twice
  for (let page = 0; ; page++) {
    const answer = await getPage(page, 100)
    if (!answer) break
    if (answer.totalElements > MAX_ROWS) {
      throw new ExportError(`That is more than ${MAX_ROWS.toLocaleString('en-IN')} rows. Please choose fewer with the filters.`)
    }
    for (const row of answer.content) rows.set(row.id, row)
    if (answer.last) {
      // Better no file than one that silently misses people
      if (rows.size < answer.totalElements) throw new ExportError('The list changed during the export. Please try again.')
      break
    }
  }
  return [...rows.values()]
}

// An error with a message we wrote ourselves, so it can be shown on screen
export class ExportError extends Error {}
