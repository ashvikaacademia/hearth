// "Try Hearth without an account" (the #demo link): the full app on made-up data, kept only in
// memory. Limited on purpose: nothing is saved, and the Inbox, Profile, real circles and invites
// need an account.

import { useState } from 'react'
import App from '../App.tsx'
import { seedDemo } from '../demoData.ts'
import { keepDemoInMemory } from '../storage.ts'
import { SkipLink } from './SkipLink.tsx'

export function DemoApp() {
  // Switch storage to memory and fill in the sample week, before the demo reads anything.
  useState(() => {
    keepDemoInMemory()
    seedDemo()
    return true
  })
  return (
    <>
      <SkipLink />
      {/* A labelled area, so screen readers can find and skip it. */}
      <aside className="demo-banner" aria-label="About this demo">
        <span>
          You&rsquo;re trying Hearth. <strong>Nothing is saved</strong>: it&rsquo;s gone when you reload or close this tab.
        </span>
        {/* A full reload leaves the demo's memory behind before anyone signs in. */}
        <a className="demo-banner-link" href="/">
          Create an account to keep it
        </a>
      </aside>
      <App startTour />
    </>
  )
}
