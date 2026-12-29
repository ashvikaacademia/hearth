// The first time someone signs in on a device (a new account too), offer the chime and pop-ups once.
// Browsers only show their "Allow notifications?" box after a button press, so we ask with a card first.

import { useState } from 'react'
import { playChime, popupsSupported, saveAlertSettings, useAlertSettings } from '../alerts.ts'

const ASKED_KEY = 'hearth.notificationsAsked' // per device, like the browser's own answer

function askedOnThisDevice(): boolean {
  try {
    return localStorage.getItem(ASKED_KEY) === 'yes'
  } catch {
    return true // storage blocked: don't keep asking
  }
}

function rememberAsked() {
  try {
    localStorage.setItem(ASKED_KEY, 'yes')
  } catch {
    // storage blocked: it may ask again next time
  }
}

export function NotificationPrompt() {
  const settings = useAlertSettings()
  // Show it only if this device hasn't been asked and the browser hasn't been answered yet.
  const [open, setOpen] = useState(() => popupsSupported() && Notification.permission === 'default' && !askedOnThisDevice())
  const [blocked, setBlocked] = useState(false)
  if (!open) return null

  async function turnOn() {
    rememberAsked()
    const answer = await Notification.requestPermission() // the browser's own box
    if (answer === 'granted') {
      saveAlertSettings({ popups: true, sound: true })
      playChime(settings.chime, settings.volume) // a sample of what it sounds like
      setOpen(false)
    } else {
      setBlocked(true)
    }
  }

  function notNow() {
    rememberAsked()
    setOpen(false)
  }

  return (
    <section className="card notification-prompt" aria-labelledby="notification-prompt-heading">
      <h2 id="notification-prompt-heading">Get notified?</h2>
      {blocked ? (
        <>
          <p className="card-subtitle">
            Pop-ups are off: they were blocked, or this is a private (Incognito) window, which never allows them.
            The chime still plays while Hearth is open. To turn pop-ups on later, use a normal window and Profile →
            Settings.
          </p>
          <div className="form-actions">
            <button type="button" className="secondary-button" onClick={() => setOpen(false)}>
              OK
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="card-subtitle">
            A chime, and a pop-up on this device, when someone asks you something or sends you money. You can mute
            it or pick another chime in Profile → Settings.
          </p>
          <div className="form-actions">
            <button type="button" className="primary-button" onClick={() => void turnOn()}>
              Turn on
            </button>
            <button type="button" className="secondary-button" onClick={notNow}>
              Not now
            </button>
          </div>
        </>
      )}
    </section>
  )
}
