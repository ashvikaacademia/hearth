// "Install Hearth", on Profile: a one-tap install where the browser offers it, the steps on an
// iPhone, and nothing at all once Hearth is already opened from the home screen.

import { useState } from 'react'
import { install, isIPhoneOrIPad, isInstalled, useCanInstall } from '../install.ts'

export function InstallCard() {
  const canInstall = useCanInstall()
  const [done, setDone] = useState(false)
  if (isInstalled() || done) return null
  const iPhone = isIPhoneOrIPad()
  if (!canInstall && !iPhone) return null // this browser can't install apps: say nothing

  return (
    <section className="card" aria-labelledby="install-heading">
      <h2 id="install-heading">Install Hearth</h2>
      <p className="card-subtitle">Put Hearth on your home screen, so it opens like an app, full screen.</p>
      {canInstall ? (
        <button type="button" className="secondary-button" onClick={() => void install().then((yes) => setDone(yes))}>
          Install Hearth
        </button>
      ) : (
        <p className="hint">
          In Safari, tap <strong>Share</strong> (the square with an arrow), then <strong>Add to Home Screen</strong>.
        </p>
      )}
    </section>
  )
}
