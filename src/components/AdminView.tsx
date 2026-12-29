// The admin page: who uses Hearth. Only Ashvika's verified account sees the button, and only that
// account can read the list (the database refuses everyone else). Read-only: nothing to change here.

import { useEffect, useState } from 'react'
import { type DirectoryEntry, byLastSeen, directoryTotals } from '../admin.ts'

interface AdminViewProps {
  load: () => Promise<DirectoryEntry[]>
}

const when = (date: Date | null) =>
  date ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—'

export function AdminView({ load }: AdminViewProps) {
  const [people, setPeople] = useState<DirectoryEntry[] | null>(null) // null = still loading
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    load().then(
      (loaded) => setPeople(byLastSeen(loaded)),
      () => setError('Couldn’t load the user list. Only the admin account can see it; check you’re signed in with it.'),
    )
  }, [load])

  if (error)
    return (
      <section className="card">
        <p className="field-error" role="alert">
          {error}
        </p>
      </section>
    )
  if (people === null)
    return (
      <section className="card">
        <p className="hint" role="status">
          Loading users…
        </p>
      </section>
    )

  const totals = directoryTotals(people)
  const term = search.trim().toLowerCase()
  const shown = term
    ? people.filter((person) => person.name.toLowerCase().includes(term) || (person.email ?? '').toLowerCase().includes(term))
    : people

  return (
    <>
      <section className="card" aria-labelledby="admin-heading">
        <h2 id="admin-heading">Admin</h2>
        <p className="card-subtitle">Only you can see this page. People appear here once they open Hearth.</p>
        <div className="admin-totals">
          <Total label="People" value={totals.people} />
          <Total label="New this week" value={totals.newThisWeek} />
          <Total label="Active this week" value={totals.activeThisWeek} />
          <Total label="In a circle" value={totals.inACircle} />
        </div>
      </section>
      <section className="card" aria-labelledby="users-heading">
        <h2 id="users-heading">Users</h2>
        <div className="field">
          <label htmlFor="admin-search">Search by name or email</label>
          <input id="admin-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        {shown.length === 0 ? (
          <p className="empty-state">{people.length === 0 ? 'Nobody yet.' : 'No one matches that.'}</p>
        ) : (
          <ul className="timeline" aria-label="Users">
            {shown.map((person) => (
              <li key={person.uid} className="timeline-item">
                <div className="timeline-body">
                  {/* React shows names as plain text, so a name can't run as code (no XSS). */}
                  <span className="timeline-text">{person.name || 'No name'}</span>
                  <span className="timeline-time">{person.email ?? 'no email'}</span>
                  <span className="timeline-time">
                    joined {when(person.joinedAt)} · last seen {when(person.lastSeenAt)} · {person.circleCount}{' '}
                    {person.circleCount === 1 ? 'circle' : 'circles'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

function Total({ label, value }: { label: string; value: number }) {
  return (
    <div className="admin-total">
      <span className="admin-total-value">{value}</span>
      <span className="admin-total-label">{label}</span>
    </div>
  )
}
