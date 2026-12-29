// "My chores": my own chore list, at the top of the Chores page. Only I see it; anyone can add to it.
// Tick a chore when it's done. Grown-ups in a circle can also move one to the circle's shared list.

import { type FormEvent, useState } from 'react'
import { formatDue } from '../chores.ts'
import { MAX_TEXT_LENGTH } from '../entries.ts'
import { type MyChore, createMyChore, toggleMyChore } from '../myChores.ts'
import type { MyChores } from '../useMyChores.ts'
import { useFirstWordCapitals } from '../useFirstWordCapitals.ts'
import { ChoreLineForm } from './ChoreLineForm.tsx'

interface MyChoresCardProps {
  mine: MyChores
  canMove: boolean // a grown-up in a circle: "Move to circle" shows
  onMoveToCircle: (chore: MyChore) => void
  notice?: string // e.g. "Added “Laundry” from Google Calendar"
}

export function MyChoresCard({ mine, canMove, onMoveToCircle, notice }: MyChoresCardProps) {
  const [title, setTitle] = useState('')
  const [dueAt, setDueAt] = useState('') // the date-and-time box: "2026-11-29T19:00", or empty
  const [problem, setProblem] = useState('')
  const [showMore, setShowMore] = useState(false) // the To do and Due boxes, under More options
  const capitals = useFirstWordCapitals()
  const now = new Date()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const chore = createMyChore(title, dueAt ? new Date(dueAt).toISOString() : undefined)
    if (chore === null) {
      setProblem('Name the chore first.')
      return
    }
    mine.save(chore)
    setTitle('')
    setDueAt('')
  }

  return (
    <section className="card" data-tour="my-chores" aria-labelledby="my-chores-heading">
      <h2 id="my-chores-heading">My chores</h2>
      <p className="card-subtitle">Your own list. Only you see it{canMove ? '; move one to the circle to share it' : ''}.</p>
      {notice && (
        <p className="hint" role="status">
          {notice}
        </p>
      )}
      {/* One line first: "water plants friday 7pm, fold laundry tomorrow". */}
      <ChoreLineForm
        idPrefix="my-chore-line"
        placeholder="e.g. water plants friday, fold laundry"
        tip="Add a day or time if you like. Commas add several."
        personal
        titleFix={capitals.fix}
        onAdd={(parsed, added) =>
          parsed.forEach((item) => {
            const chore = createMyChore(capitals.fix(item.title), item.dueAt, added)
            if (chore) mine.save(chore)
          })
        }
      />
      <button
        type="button"
        className="link-button small-link more-options-toggle"
        aria-expanded={showMore}
        onClick={() => setShowMore(!showMore)}
      >
        {showMore ? 'Fewer options' : 'More options'}
      </button>
      {showMore && (
        <form aria-label="New chore for me" onSubmit={handleSubmit} noValidate>
          <div className="field-row">
            <div className="field">
              <label htmlFor="my-chore-title">To do</label>
              <input
                id="my-chore-title"
                type="text"
                value={title}
                maxLength={MAX_TEXT_LENGTH}
                placeholder="e.g. water the plants"
                autoComplete="off"
                aria-invalid={problem !== ''}
                onChange={(event) => {
                  setTitle(event.target.value)
                  setProblem('')
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="my-chore-due">Due (optional)</label>
              <input id="my-chore-due" type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} />
            </div>
          </div>
          {problem && (
            <p className="field-error" role="alert">
              {problem}
            </p>
          )}
          <div className="form-actions">
            <button type="submit" className="primary-button">
              Add to my chores
            </button>
          </div>
        </form>
      )}

      {mine.status === 'loading' ? (
        <p className="hint" role="status">
          Loading…
        </p>
      ) : mine.status === 'error' ? (
        <p className="field-error" role="alert">
          Couldn&rsquo;t load or save your chores. Check your connection and try again.
        </p>
      ) : mine.chores.length === 0 ? (
        <p className="empty-state">Nothing on your list yet.</p>
      ) : (
        <ul className="timeline my-chores" aria-label="My chores">
          {mine.chores.map((chore) => {
            const overdue = !chore.done && chore.dueAt !== undefined && new Date(chore.dueAt) < now
            return (
              <li key={chore.id} className={`timeline-item${chore.done ? ' is-done' : ''}`}>
                <label className="checkbox-label my-chore-tick">
                  <input type="checkbox" checked={chore.done} onChange={() => mine.save(toggleMyChore(chore))} />
                  <span className="timeline-body">
                    <span className="timeline-text">{chore.title}</span>
                    {chore.dueAt && !chore.done && (
                      <span className={`timeline-time${overdue ? ' chore-overdue' : ''}`}>
                        {overdue ? 'overdue · ' : ''}due {formatDue(chore.dueAt, now)}
                      </span>
                    )}
                    {/* Sent from Ask someone: still mine, but someone's been asked. */}
                    {chore.askedTo && !chore.done && <span className="timeline-time">asked {chore.askedTo}</span>}
                  </span>
                </label>
                {canMove && !chore.done && (
                  <button type="button" className="remove-button" aria-label={`Move "${chore.title}" to the circle`} onClick={() => onMoveToCircle(chore)}>
                    Move to circle
                  </button>
                )}
                <button type="button" className="remove-button" aria-label={`Delete "${chore.title}"`} onClick={() => mine.remove(chore.id)}>
                  Delete
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
