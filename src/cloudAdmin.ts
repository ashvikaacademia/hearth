// The user list in the database (directory/{uid}): each person keeps their own line up to date when
// they open Hearth; only the admin can read the list (see firestore.rules).

import { Timestamp, collection, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import type { DirectoryEntry } from './admin.ts'
import { db } from './firebase.ts'

/** Am I the admin? Asks the database whether my account ID is in its admins list. Only shows or hides the
 * button; the user list itself is locked by the rules. */
export async function checkIsAdmin(uid: string): Promise<boolean> {
  return (await getDoc(doc(db, 'admins', uid))).exists()
}

/** Notes that I opened Hearth: my name, email and how many circles I'm in. */
export async function recordVisit(uid: string, details: { name: string; email: string | null; circleCount: number }) {
  const line = doc(db, 'directory', uid)
  const shared = { name: details.name.slice(0, 60), email: details.email, circleCount: details.circleCount, lastSeenAt: serverTimestamp() }
  // The first visit sets when I joined; later ones leave it alone (the rules insist on both).
  if ((await getDoc(line)).exists()) await updateDoc(line, shared)
  else await setDoc(line, { ...shared, joinedAt: serverTimestamp() })
}

const toDate = (value: unknown) => (value instanceof Timestamp ? value.toDate() : null)

/** Everyone in the list. Refused by the database for anyone but the admin. */
export async function loadDirectory(): Promise<DirectoryEntry[]> {
  const snapshot = await getDocs(collection(db, 'directory'))
  return snapshot.docs.map((line) => {
    const data = line.data()
    return {
      uid: line.id,
      name: typeof data.name === 'string' ? data.name : '',
      email: typeof data.email === 'string' ? data.email : null,
      joinedAt: toDate(data.joinedAt),
      lastSeenAt: toDate(data.lastSeenAt),
      circleCount: typeof data.circleCount === 'number' ? data.circleCount : 0,
    }
  })
}
