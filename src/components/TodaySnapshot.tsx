// "Today's snapshot": the list of today's entries, newest first.

import type { Entry } from '../entries.ts'
import { EntryRow } from './EntryRow.tsx'
import { Twin } from './Twin.tsx'

interface TodaySnapshotProps {
  entries: Entry[]
  dateLabel: string
  onRemove?: (entryId: string) => void // left out on view-only pages
}

export function TodaySnapshot({ entries, dateLabel, onRemove }: TodaySnapshotProps) {
  return (
    <section data-tour="snapshot" className="card" aria-labelledby="snapshot-heading">
      <div className="card-head-with-twin">
        <div>
          <h2 id="snapshot-heading">Today&rsquo;s snapshot</h2>
          <p className="card-subtitle">{dateLabel}</p>
        </div>
        {/* The twin stays; only what it says changes. Only on your own page. */}
        {onRemove && (
          <Twin
            holding="cookie"
            caption={
              entries.length === 0
                ? 'Twin, you logged today?'
                : `Twin, ${entries.length} ${entries.length === 1 ? 'thing' : 'things'} today!`
            }
          />
        )}
      </div>
      {entries.length === 0 ? (
        <p className="empty-state">
          {onRemove ? 'Nothing logged yet today. Add the first thing you did above.' : 'Nothing logged yet today.'}
        </p>
      ) : (
        <ul className="timeline" aria-label="Today's entries">
          {/* One row per entry. `key` lets React track each row between redraws. */}
          {entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} onRemove={onRemove} />
          ))}
        </ul>
      )}
    </section>
  )
}
