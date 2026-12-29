// My payment handles in the database: users/{uid}/sharing/pay. Only I can write it; people in my
// circles can read it (firestore.rules), so their Pay button can open my app.

import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from './firebase.ts'
import { type PayHandles, parsePayHandles } from './payApps.ts'

const payDoc = (uid: string) => doc(db, 'users', uid, 'sharing', 'pay')

export async function loadPayHandles(uid: string): Promise<PayHandles> {
  return parsePayHandles((await getDoc(payDoc(uid))).data())
}

/** Saves mine; with none left, the record is removed so nothing is shared. */
export function savePayHandles(uid: string, handles: PayHandles): Promise<void> {
  return Object.keys(handles).length === 0 ? deleteDoc(payDoc(uid)) : setDoc(payDoc(uid), handles)
}
