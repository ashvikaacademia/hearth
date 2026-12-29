// Fair share, on Chores: each kid's chores done this week against the circle's target
// ("Sam: 2 of 3"). Whoever made the circle sets the target; everyone sees the progress.

import { type FormEvent, useState } from 'react'
import type { Chore } from '../chores.ts'
import { MAX_CHORES_PER_WEEK, fairShareLines, parseChoresPerWeek } from '../fairShare.ts'
import type { Member } from '../members.ts'

interface FairShareCardProps {
  me: Member
  members: Member[]
  chores: Chore[]
  todayKey: string
  perWeek: number | null
  canSet: boolean // whoever made the circle
  onSet: (perWeek: number | null) => Promise<void>
}

export function FairShareCard({ me, members, chores, todayKey, perWeek, canSet, onSet }: FairShareCardProps) {
  const [typed, setTyped] = useState(perWeek === null ? '' : String(perWeek))
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const lines = perWeek === null ? [] : fairShareLines(members, chores, todayKey, perWeek)

  // Nothing to show someone who can't set it, until there is a target.
  if (perWeek === null && !canSet) return null

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const next = parseChoresPerWeek(typed)
    if (next === 'bad') return setError(`Type a number from 1 to ${MAX_CHORES_PER_WEEK}, or leave it empty for no target.`)
    setError('')
    onSet(next).then(
      () => setMessage(next === null ? 'No weekly target.' : `Each kid: at least ${next} a week.`),
      () => setError('Couldn’t save that. Check your connection and try again.'),
    )
  }

  return (
    <section data-tour="fair-share" className="card" aria-labelledby="fair-share-heading">
      <h2 id="fair-share-heading">Fair share</h2>
      {perWeek !== null && (
        <>
          <p className="card-subtitle">Each kid does at least {perWeek} a week (Sunday to Saturday).</p>
          {lines.length === 0 ? (
            <p className="empty-state">No kids in this circle yet.</p>
          ) : (
            <ul className="timeline" aria-label="Fair share this week">
              {lines.map((line) => (
                <li key={line.member.id} className="timeline-item">
                  <div className="timeline-body">
                    <span className="timeline-text">
                      {line.member.id === me.id ? 'You' : line.member.name}: {Math.min(line.done, line.target)} of {line.target}
                      {line.done >= line.target && ' ✓'}
                    </span>
                  </div>
                  {/* A small bar that fills as chores get done. */}
                  <span className="fair-share-bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, (line.done / line.target) * 100)}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {canSet && (
        <form aria-label="Fair share target" onSubmit={handleSubmit} noValidate>
          <label htmlFor="fair-share-target">Chores each kid does a week (optional)</label>
          <div className="entry-row">
            <input
              id="fair-share-target"
              type="text"
              inputMode="numeric"
              value={typed}
              placeholder="3"
              onChange={(event) => setTyped(event.target.value)}
            />
            <button type="submit" className="secondary-button">
              Save
            </button>
          </div>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="hint" role="status">
              {message}
            </p>
          )}
        </form>
      )}
    </section>
  )
}
