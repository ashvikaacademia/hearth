// The Pay button: a small window to pick Venmo, Cash App or PayPal, which then opens that app with
// the person and amount filled in. You pay in the app; Hearth never moves money.
// (Plain class names, nothing like "popup" or "ad", so ad blockers don't hide it.)

import { useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatCents } from '../entries.ts'
import { PAY_APPS, type PayHandles, payLink } from '../payApps.ts'
import { DEMO_PAY_HANDLES, PayHandlesContext } from '../payContext.ts'
import { useFocusTrap } from '../useFocusTrap.ts'

interface PayButtonProps {
  personId: string // whose handles to look up
  name: string
  amountCents: number
  note: string // e.g. "groceries" or "Dishes, Laundry"
}

export function PayButton(props: PayButtonProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="remove-button" onClick={() => setOpen(true)}>
        Pay
      </button>
      {open && <PayChooser {...props} onClose={() => setOpen(false)} />}
    </>
  )
}

function PayChooser({ personId, name, amountCents, note, onClose }: PayButtonProps & { onClose: () => void }) {
  const loadHandles = useContext(PayHandlesContext)
  const [handles, setHandles] = useState<PayHandles | 'loading' | 'failed'>('loading')
  const [copied, setCopied] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const onKeyDown = useFocusTrap(box, onClose) // keyboard stays in the window; Escape closes it

  useEffect(() => {
    let current = true
    loadHandles(personId).then(
      (found) => current && setHandles(found),
      () => current && setHandles('failed'),
    )
    return () => {
      current = false
    }
  }, [loadHandles, personId])

  const apps = typeof handles === 'object' ? PAY_APPS.filter((app) => handles[app.id]) : []

  function copy(link: string, appName: string) {
    navigator.clipboard.writeText(link).then(
      () => setCopied(`${appName} link copied. Paste it in a new tab.`),
      () => setCopied('Couldn’t copy. Press and hold (or right-click) the app’s name to copy its link.'),
    )
  }

  return createPortal(
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        ref={box}
        className="dialog-box pay-chooser"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pay-chooser-title"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <p id="pay-chooser-title" className="dialog-question">
          Pay {name} {formatCents(amountCents)}
        </p>
        {handles === 'loading' ? (
          <p className="hint" role="status">
            Looking up {name}&rsquo;s apps…
          </p>
        ) : handles === 'failed' ? (
          <p className="field-error" role="alert">
            Couldn&rsquo;t look up {name}&rsquo;s apps. Check your connection and try again.
          </p>
        ) : apps.length === 0 ? (
          <p className="hint">
            {name} hasn&rsquo;t added a payment app yet. Pay them your usual way, like your banking app or Zelle, then
            mark it paid here.
          </p>
        ) : (
          <>
            <p className="hint">Opens the app with {name} and the amount filled in. You confirm the payment there.</p>
            {/* The demo's made-up names (the same object from payContext.ts): the app won't find them. */}
            {handles === DEMO_PAY_HANDLES && (
              <p className="hint" role="note">
                These are example names, so Venmo and Cash App won&rsquo;t find them. With a real account, it opens the
                real person.
              </p>
            )}
            <ul className="pay-apps">
              {apps.map((app) => {
                const handle = handles[app.id] as string
                const link = payLink(app.id, handle, amountCents, note)
                return (
                  <li key={app.id}>
                    <a className="secondary-button" href={link} target="_blank" rel="noopener noreferrer">
                      {app.name} · {app.prefix}
                      {handle}
                    </a>
                    <button type="button" className="remove-button" aria-label={`Copy the ${app.name} link`} onClick={() => copy(link, app.name)}>
                      Copy link
                    </button>
                  </li>
                )
              })}
            </ul>
            <p className="hint">
              Didn&rsquo;t open? Your browser or ad blocker may be stopping new tabs: allow them for Hearth, or use Copy
              link. Check the name is right before you pay.
            </p>
            {copied && (
              <p className="hint" role="status">
                {copied}
              </p>
            )}
          </>
        )}
        <div className="dialog-actions">
          <button type="button" className="primary-button" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
