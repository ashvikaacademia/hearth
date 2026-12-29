// My chores, kept where only I can read them: signed in, in my private area (users/{uid}/myChores),
// which Firestore's rules let no one else read, not even my circle. The demo keeps examples in memory.

import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { useCallback, useEffect, useState } from 'react'
import { db } from './firebase.ts'
import { type MyChore, parseMyChore, sortMyChores } from './myChores.ts'

export interface MyChores {
  chores: MyChore[] // sorted: to do first, then done
  status: 'loading' | 'ready' | 'error'
  save: (chore: MyChore) => void // add or update
  remove: (id: string) => void
}

const HOUR = 60 * 60 * 1000
function demoChores(): MyChore[] {
  const now = Date.now()
  const evening = new Date()
  evening.setHours(19, 0, 0, 0) // due 7:00 PM today, or tomorrow once it's past
  if (evening.getTime() < now) evening.setDate(evening.getDate() + 1)
  return [
    { id: 'demo-mine-1', title: 'Water the plants', dueAt: evening.toISOString(), done: false, createdAt: new Date(now - HOUR).toISOString() },
    { id: 'demo-mine-2', title: 'Fold laundry', done: false, createdAt: new Date(now - 2 * HOUR).toISOString() },
    { id: 'demo-mine-3', title: 'Make my bed', done: true, doneAt: new Date(now - 5 * HOUR).toISOString(), createdAt: new Date(now - 9 * HOUR).toISOString() },
  ]
}

export function useMyChores(uid: string | undefined): MyChores {
  const live = uid !== undefined
  const [chores, setChores] = useState<MyChore[]>(() => (live ? [] : demoChores()))
  const [status, setStatus] = useState<MyChores['status']>(live ? 'loading' : 'ready')

  // Signed in: follow my list, so a change on my phone shows on my laptop too.
  useEffect(() => {
    if (uid === undefined) return
    return onSnapshot(
      collection(db, 'users', uid, 'myChores'),
      (snapshot) => {
        setChores(snapshot.docs.flatMap((saved) => parseMyChore(saved.id, saved.data()) ?? []))
        setStatus('ready')
      },
      () => setStatus('error'),
    )
  }, [uid])

  const save = useCallback(
    (chore: MyChore) => {
      if (uid === undefined) {
        setChores((current) => [...current.filter((other) => other.id !== chore.id), chore])
        return
      }
      const { id, ...data } = chore
      setDoc(doc(db, 'users', uid, 'myChores', id), data).catch(() => setStatus('error'))
    },
    [uid],
  )

  const remove = useCallback(
    (id: string) => {
      if (uid === undefined) {
        setChores((current) => current.filter((other) => other.id !== id))
        return
      }
      deleteDoc(doc(db, 'users', uid, 'myChores', id)).catch(() => setStatus('error'))
    },
    [uid],
  )

  return { chores: sortMyChores(chores), status, save, remove }
}
