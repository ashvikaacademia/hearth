// Privacy, on a kid's Profile: what grown-ups in their circles can see on their page.
// Only the switches their age allows can be turned on; the database rules hold the same line.

import { useState } from 'react'
import { PRIVACY_LABELS, PRIVACY_PARTS, type Privacy, type PrivacyPart, hideableAt } from '../privacy.ts'

interface PrivacyCardProps {
  age: number | null // in the circle being looked at; null = not set
  granted?: boolean // a grown-up let me (under 13) hide my day log
  privacy: Privacy
  onSave: (privacy: Privacy) => Promise<void>
}

const FROM_AGE: Record<PrivacyPart, number> = { dayLog: 13, spending: 16, loans: 16 }

export function PrivacyCard({ age, granted = false, privacy, onSave }: PrivacyCardProps) {
  const [status, setStatus] = useState('')
  const hideable = hideableAt(age, granted)

  function toggle(part: PrivacyPart, hide: boolean) {
    setStatus('Saving…')
    onSave({ ...privacy, [part]: hide }).then(
      () => setStatus('Saved.'),
      () => setStatus('Couldn’t save that. Check your connection and try again.'),
    )
  }

  return (
    <section className="card" aria-labelledby="privacy-heading">
      <h2 id="privacy-heading">Privacy</h2>
      <p className="card-subtitle">
        {hideable.length === 0
          ? 'Grown-ups in your circles can see your page. From 13 you can choose to hide parts of it.'
          : 'Choose what grown-ups in your circles can’t see on your page. They always see your total balance.'}
      </p>
      {PRIVACY_PARTS.map((part) => {
        const allowed = hideable.includes(part)
        return (
          <label key={part} className="checkbox-label">
            <input
              type="checkbox"
              checked={allowed && privacy[part]}
              disabled={!allowed}
              onChange={(event) => toggle(part, event.target.checked)}
            />
            Hide {PRIVACY_LABELS[part].toLowerCase()}
            {!allowed && <span className="hint"> (from {FROM_AGE[part]})</span>}
          </label>
        )
      })}
      {status && (
        <p className="hint" role="status">
          {status}
        </p>
      )}
    </section>
  )
}
