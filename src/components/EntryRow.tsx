// One entry as a row in a list, used by both Today and History.

import { useState } from 'react'
import { type Entry, entryLabel, formatCents } from '../entries.ts'
import { LOAN_ACTION_LABELS } from '../loans.ts'
import { ConfirmDialog } from './ConfirmDialog.tsx'

interface EntryRowProps {
  entry: Entry
  onRemove?: (entryId: string) => void // left out on view-only pages, which hides the button
}

// The main line of a row: what was done, or the money's note, or a fallback.
function rowTitle(entry: Entry): string {
  if (entry.kind === 'activity') return entry.text
  if (entry.loan) {
    const loanText = LOAN_ACTION_LABELS[entry.loan.action].withPerson(entry.loan.person)
    return entry.note ? `${loanText} · ${entry.note}` : loanText // e.g. "Lent to Jake · first installment"
  }
  return entry.note || (entry.direction === 'in' ? 'Money in' : 'Money out')
}

function formatTime(isoTimestamp: string): string {
  return new Date(isoTimestamp).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

// "done 8:00 PM · added 10:15 PM" when a time was picked; otherwise "added 10:15 PM".
function timeText(entry: Entry): string {
  const added = `added ${formatTime(entry.createdAt)}`
  return entry.happenedAt === undefined ? added : `done ${formatTime(entry.happenedAt)} · ${added}`
}

export function EntryRow({ entry, onRemove }: EntryRowProps) {
  const [asking, setAsking] = useState(false) // true while the "Remove?" popup is open
  return (
    <li className="timeline-item">
      <div className="timeline-body">
        <span className="timeline-text">{rowTitle(entry)}</span>
        <span className="timeline-time">
          {entry.kind === 'money' && `${entry.paymentMode} · `}
          {/* Repeating entries have no real time of day, so they're labelled instead. */}
          {entry.kind === 'money' && entry.ruleId ? 'Repeating' : timeText(entry)}
        </span>
      </div>
      {entry.kind === 'money' && (
        <span className={entry.direction === 'in' ? 'timeline-amount amount-in' : 'timeline-amount'}>
          {entry.direction === 'in' ? '+' : '−'}
          {formatCents(entry.amountCents)}
        </span>
      )}
      {onRemove && (
        <button
          type="button"
          className="remove-button"
          aria-label={`Remove "${entryLabel(entry)}"`}
          onClick={() => setAsking(true)}
        >
          Remove
        </button>
      )}
      {onRemove && asking && (
        <ConfirmDialog
          question={`Remove "${entryLabel(entry)}"?`}
          detail="This can’t be undone."
          confirmLabel="Yes, remove"
          onConfirm={() => {
            setAsking(false)
            onRemove(entry.id)
          }}
          onCancel={() => setAsking(false)}
        />
      )}
    </li>
  )
}
