// "Confirm it's you by email": before something big (removing or leaving a circle), Hearth emails
// a one-time sign-in link. Clicking it opens Hearth again, which then asks one last time.
// Sending the email changes nothing by itself.

import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { authErrorMessage } from '../authErrors.ts'
import { useFocusTrap } from '../useFocusTrap.ts'

interface EmailLinkDialogProps {
  onSend: () => Promise<string> // sends the link; returns the address it went to
  onClose: () => void
}

export function EmailLinkDialog({ onSend, onClose }: EmailLinkDialogProps) {
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const onKeyDown = useFocusTrap(box, onClose) // keyboard stays in the pop-up; Escape closes it

  async function send() {
    setBusy(true)
    setError('')
    try {
      setSentTo(await onSend())
    } catch (caught) {
      setError(authErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        ref={box}
        className="dialog-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="email-link-question"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <p id="email-link-question" className="dialog-question">
          {sentTo === null ? 'Confirm it’s you by email' : 'Check your email'}
        </p>
        <p className="hint">
          {sentTo === null
            ? 'Hearth will email you a one-time link, so nobody else using your phone or laptop can do this. Nothing changes until you click it.'
            : `We sent a link to ${sentTo}. Open it on this phone or laptop: Hearth will open and ask you one last time. It works once, for an hour.`}
        </p>
        <div className="dialog-actions">
          {sentTo === null ? (
            <>
              <button type="button" className="primary-button" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="secondary-button" disabled={busy} autoFocus onClick={() => void send()}>
                {busy ? 'Sending…' : 'Email me the link'}
              </button>
            </>
          ) : (
            <button type="button" className="primary-button" autoFocus onClick={onClose}>
              OK
            </button>
          )}
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>,
    document.body,
  )
}
