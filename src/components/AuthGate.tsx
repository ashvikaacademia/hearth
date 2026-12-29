// Shows the sign-in screen until someone is signed in, then the app.
// Firebase remembers the sign-in, so reopening Hearth skips straight to the app.

import { type User, onAuthStateChanged } from 'firebase/auth'
import { type ReactNode, useEffect, useState } from 'react'
import { auth, firebaseConfigured, signOutAndForget } from '../firebase.ts'
import { SignInScreen } from './SignInScreen.tsx'

interface AuthGateProps {
  // Draws the app for the signed-in person, with a way to sign out.
  children: (account: { user: User; signOut: () => void }) => ReactNode
}

export function AuthGate({ children }: AuthGateProps) {
  // undefined = still checking; null = nobody signed in.
  const [user, setUser] = useState<User | null | undefined>(undefined)

  // Firebase calls this whenever someone signs in or out; the returned function stops listening.
  useEffect(() => onAuthStateChanged(auth, setUser), [])

  if (!firebaseConfigured) {
    return (
      <p className="app-shell field-error" role="alert">
        Hearth isn’t connected to Firebase. Copy .env.example to .env.local and fill it in (see README).
      </p>
    )
  }
  if (user === undefined) {
    return (
      <p className="app-shell app-loading" role="status">
        Loading…
      </p>
    )
  }
  if (user === null) return <SignInScreen />
  return <>{children({ user, signOut: () => void signOutAndForget() })}</>
}
