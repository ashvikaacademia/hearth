// "Share with my circles", on a grown-up's Profile: nothing is shared until you tick it. People
// in your circles then see those parts on your page (Circle → View page). The rules enforce it.

import { useState } from 'react'
import { PRIVACY_LABELS, PRIVACY_PARTS, type Sharing } from '../privacy.ts'

export function SharingCard({ sharing, onSave }: { sharing: Sharing; onSave: (sharing: Sharing) => Promise<void> }) {
  const [status, setStatus] = useState('')
  const parts = [...PRIVACY_PARTS, 'balance'] as const
  const label = (part: (typeof parts)[number]) => (part === 'balance' ? 'My total balance' : PRIVACY_LABELS[part])

  function toggle(part: (typeof parts)[number], on: boolean) {
    setStatus('Saving…')
    onSave({ ...sharing, [part]: on }).then(
      () => setStatus('Saved.'),
      () => setStatus('Couldn’t save that. Check your connection and try again.'),
    )
  }

  return (
    <section className="card" aria-labelledby="sharing-heading">
      <h2 id="sharing-heading">Share with my circles</h2>
      <p className="card-subtitle">Nothing is shared unless you tick it. People in your circles see it on your page.</p>
      {parts.map((part) => (
        <label key={part} className="checkbox-label">
          <input type="checkbox" checked={sharing[part]} onChange={(event) => toggle(part, event.target.checked)} />
          {label(part)}
        </label>
      ))}
      {status && (
        <p className="hint" role="status">
          {status}
        </p>
      )}
    </section>
  )
}
