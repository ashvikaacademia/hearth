// Picks the top-level page: the privacy policy, the accessibility guide and the #demo are open to everyone;
// everything else needs a sign-in.
// An invite link (#join=CODE) asks you to sign in or make an account first, then shows the invite.

import App from './App.tsx'
import { AuthGate } from './components/AuthGate.tsx'
import { DemoApp } from './components/DemoApp.tsx'
import { JoinCircleScreen } from './components/JoinCircleScreen.tsx'
import { AccessibilityPage } from './components/AccessibilityPage.tsx'
import { PrivacyPage } from './components/PrivacyPage.tsx'
import { codeFromHash } from './invites.ts'
import { demoInMemory } from './storage.ts'
import { useHash } from './useHash.ts'

// Leaves the invite (or any #page) and goes back into Hearth.
function clearHash() {
  window.history.replaceState(null, '', window.location.pathname)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

export function Root() {
  const hash = useHash()
  if (hash === '#privacy') return <PrivacyPage />
  if (hash === '#accessibility') return <AccessibilityPage />
  if (hash === '#demo') return <DemoApp /> // try it without an account
  // Left the demo without reloading (the Back button): reload, so its made-up data is gone
  // before anyone signs in and nothing from it is copied into a real account.
  if (demoInMemory()) {
    window.location.reload()
    return null
  }
  const inviteCode = codeFromHash(hash)
  return (
    <AuthGate>
      {(account) =>
        inviteCode ? (
          <JoinCircleScreen code={inviteCode} account={account} onDone={clearHash} />
        ) : (
          <App account={account} />
        )
      }
    </AuthGate>
  )
}
