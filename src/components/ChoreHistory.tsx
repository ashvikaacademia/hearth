// The Chores page for a removed circle: every chore it had, newest first, read-only.

import { CHORE_STATUS_LABELS } from '../calendarItems.ts'
import type { Chore } from '../chores.ts'
import { type Member, memberName } from '../members.ts'

interface ChoreHistoryProps {
  circleName: string
  members: Member[]
  chores: Chore[]
}

export function ChoreHistory({ circleName, members, chores }: ChoreHistoryProps) {
  const newestFirst = [...chores].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <section className="card" aria-labelledby="chore-history-heading">
      <h2 id="chore-history-heading">{circleName}: chore history</h2>
      <p className="card-subtitle">This circle was removed, so its chores are kept here to look back on.</p>
      {newestFirst.length === 0 ? (
        <p className="empty-state">This circle had no chores.</p>
      ) : (
        <ul className="timeline" aria-label="Chore history">
          {newestFirst.map((chore) => (
            <li key={chore.id} className="timeline-item">
              <div className="timeline-body">
                <span className="timeline-text">{chore.title}</span>
                <span className="timeline-time">
                  {CHORE_STATUS_LABELS[chore.status]}
                  {chore.claimedBy && ` · by ${memberName(members, chore.claimedBy)}`}
                  {' · added '}
                  {new Date(chore.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
