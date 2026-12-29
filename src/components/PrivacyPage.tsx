// The privacy policy, reachable from every page's footer at #privacy, signed in or not.

import { useEffect } from 'react'
import { BackToHearth } from './BackToHearth.tsx'
import { SiteFooter } from './SiteFooter.tsx'

export function PrivacyPage() {
  useEffect(() => {
    document.title = 'Privacy · Hearth' // what the browser tab and screen readers say
  }, [])
  return (
    <div className="app-shell">
      <header className="topbar">
        <img className="wordmark-icon" src="/favicon.svg" alt="" />
        <div className="topbar-title">
          <h1>Hearth</h1>
          <p className="tagline">your day, kept</p>
        </div>
      </header>
      <main>
        <BackToHearth />
        <article className="card policy" aria-labelledby="privacy-heading">
          <h2 id="privacy-heading">Privacy policy</h2>
          <p className="card-subtitle">Last updated October 27, 2026</p>

          <p>
            Hearth is a personal project. This page says plainly what
            it keeps and why. It has not been reviewed by a lawyer.
          </p>

          <h3>What Hearth stores</h3>
          <ul>
            <li>Your account: your name and email address, from Google or the email you sign up with.</li>
            <li>
              What you log: things you did, money in and out, payment modes, notes, loans, repeating entries, and
              chores.
            </li>
            <li>Your circle: the people in it and their roles.</li>
          </ul>

          <h3>Where it is kept</h3>
          <p>
            Sign-in is handled by Google Firebase. Your entries are kept in this browser on this device, and will move
            to Firebase&rsquo;s database in the United States so they follow you between devices. Passwords are handled
            by Firebase and are never visible to Hearth.
          </p>

          <h3>Who can see it</h3>
          <p>
            You. People in your circle see only shared chores and whatever you choose to share with them. Hearth
            records money; it never moves money and never connects to your bank.
          </p>

          <h3>What Hearth does not do</h3>
          <ul>
            <li>No ads, and no analytics or tracking.</li>
            <li>No selling or sharing your data with anyone.</li>
          </ul>

          <h3>Deleting your data</h3>
          <p>
            You can remove any entry yourself. To delete your account and everything in it, contact the person who
            runs your copy of Hearth.
          </p>

          <BackToHearth />
        </article>
      </main>
      <footer>
        <SiteFooter />
      </footer>
    </div>
  )
}
