// Remembers the tour in the person's account (users/{uid}/private/tour, which only they can read), so
// it doesn't show again in a new browser, in Incognito, or after site data is cleared.
// It also remembers when they last opened Hearth: after a long break, the tour shows once more.

import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from './firebase.ts'

const tourDoc = (uid: string) => doc(db, 'users', uid, 'private', 'tour')

export const LONG_BREAK_DAYS = 28 // 4 weeks away, and the tour comes back
const DAY_MS = 24 * 60 * 60 * 1000

/** What the account remembers: when the tour was last seen, and when Hearth was last opened. */
export interface TourRecord {
  seenAt?: string
  lastVisitAt?: string
}

/** Should the tour show now? A new account, or back after a long break; otherwise no. */
export function tourDue(record: TourRecord | null, now: Date): 'new' | 'back' | null {
  if (record === null) return 'new' // never seen it
  const last = Date.parse(record.lastVisitAt ?? record.seenAt ?? '') // older accounts have only seenAt
  if (Number.isNaN(last)) return null
  return now.getTime() - last >= LONG_BREAK_DAYS * DAY_MS ? 'back' : null
}

/** Checks the account, then notes this visit. If the check fails, say no rather than nag. */
export async function checkTourAndNoteVisit(uid: string, now = new Date()): Promise<'new' | 'back' | null> {
  try {
    const saved = await getDoc(tourDoc(uid))
    const due = tourDue(saved.exists() ? (saved.data() as TourRecord) : null, now)
    // merge: keeps seenAt, updates only the visit time
    await setDoc(tourDoc(uid), { lastVisitAt: now.toISOString() }, { merge: true })
    return due
  } catch {
    return null
  }
}

export function saveTourSeen(uid: string) {
  setDoc(tourDoc(uid), { seenAt: new Date().toISOString() }, { merge: true }).catch(() => {
    // offline or blocked: this browser still remembers it (tour.ts)
  })
}

/** Localhost only, for testing: pretend the last visit was 5 weeks ago. */
export function pretendLongBreak(uid: string): Promise<void> {
  const fiveWeeksAgo = new Date(Date.now() - 35 * DAY_MS).toISOString()
  return setDoc(tourDoc(uid), { lastVisitAt: fiveWeeksAgo }, { merge: true })
}
