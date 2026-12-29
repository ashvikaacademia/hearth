// "Download my data": my day log and money as a CSV file, which Google Sheets, Excel and
// Numbers all open. One row per entry, oldest first, like the Google Sheet Hearth replaced.

import { type Entry, localDateKey } from './entries.ts'
import { LOAN_ACTION_LABELS } from './loans.ts'

export const CSV_HEADER = ['Date', 'Time', 'What', 'Kind', 'Amount', 'Paid by', 'Loan']

/**
 * One cell, safe for a spreadsheet: quoted when it holds a comma, quote or new line, and a
 * text that starts with = + - or @ gets a ' first, so the spreadsheet shows it instead of
 * running it as a formula (someone could otherwise type "=HYPERLINK(…)" as a note).
 */
export function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

function timeOf(entry: Entry): string {
  const moment = new Date(entry.happenedAt ?? entry.createdAt)
  return `${String(moment.getHours()).padStart(2, '0')}:${String(moment.getMinutes()).padStart(2, '0')}`
}

function rowFor(entry: Entry): string[] {
  if (entry.kind === 'activity') return [entry.date, timeOf(entry), entry.text, 'Did something', '', '', '']
  const sign = entry.direction === 'out' ? '-' : ''
  // The amount is written as a plain number (no $ or ,) so the spreadsheet can add it up.
  // It's the only cell allowed to start with "-": csvCell isn't used on it.
  const amount = `${sign}${(entry.amountCents / 100).toFixed(2)}`
  const loan = entry.loan ? LOAN_ACTION_LABELS[entry.loan.action].withPerson(entry.loan.person) : ''
  return [
    entry.date,
    timeOf(entry),
    entry.note,
    entry.direction === 'in' ? 'Money in' : 'Money out',
    amount,
    entry.paymentMode,
    loan,
  ]
}

export function ledgerToCsv(entries: Entry[]): string {
  const sorted = [...entries].sort((a, b) => (a.happenedAt ?? a.createdAt).localeCompare(b.happenedAt ?? b.createdAt))
  const lines = [CSV_HEADER.join(','), ...sorted.map((entry) => rowFor(entry).map((cell, i) => (i === 4 ? cell : csvCell(cell))).join(','))]
  return `${lines.join('\r\n')}\r\n`
}

/** Hands the browser a file to save, e.g. hearth-2026-11-16.csv. */
export function downloadCsv(entries: Entry[], today = new Date()) {
  // The BOM at the start tells Excel the file is UTF-8, so emoji and accents show correctly.
  const file = new Blob(['﻿', ledgerToCsv(entries)], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = `hearth-${localDateKey(today)}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}
