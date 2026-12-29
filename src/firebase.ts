// Connects Hearth to its Firebase project. The settings come from .env.local
// (kept out of git); see .env.example for the names.

import { initializeApp } from 'firebase/app'
import { getAuth, signOut } from 'firebase/auth'
import {
  clearIndexedDbPersistence,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  waitForPendingWrites,
} from 'firebase/firestore'
import { makeRoomForTabNotes } from './storageRoom.ts'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

/** False when .env.local is missing, so the app can say so instead of crashing. */
export const firebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)

export const firebaseApp = initializeApp(firebaseConfig)
export const auth = getAuth(firebaseApp)

// The database. A local cache keeps Hearth fast and lets it work offline;
// changes sync when the connection is back. It needs a little room in localStorage first.
try {
  makeRoomForTabNotes(localStorage)
} catch {
  // storage blocked altogether: the database copes without it
}
export const db = initializeFirestore(firebaseApp, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  ignoreUndefinedProperties: true, // optional fields that are missing are simply left out
})

const SAVE_WAIT_MS = 5000

/**
 * Signing out on a shared computer: first let unsaved changes reach the cloud (or ask before losing
 * them), then sign out, clear this tab's Google keys, and wipe the database's offline copy from this
 * browser, so the next person can't read it from the developer tools. The page reloads fresh.
 */
export async function signOutAndForget(
  confirmLoss: (question: string) => boolean = (question) => window.confirm(question),
): Promise<void> {
  const timedOut = new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), SAVE_WAIT_MS))
  const saved = await Promise.race([waitForPendingWrites(db).then(() => true), timedOut])
  if (!saved && !confirmLoss('Some changes haven’t reached the cloud yet (no connection?). Sign out anyway and lose them?')) return
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith('hearth.google')) sessionStorage.removeItem(key)
  } catch {
    // storage blocked: nothing was kept there
  }
  await signOut(auth)
  try {
    await terminate(db)
    await clearIndexedDbPersistence(db) // fails if another Hearth tab is still open; that tab is signed out too
  } catch {
    // keep going: signed out either way
  }
  window.location.reload()
}
