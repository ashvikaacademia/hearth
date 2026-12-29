// The Inbox in the Firebase database, at users/{uid}/inbox/{itemId}.
// I read and tidy my own; other people can only drop in the kinds of news the rules allow.

import {
  Timestamp,
  type WriteBatch,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from './firebase.ts'
import type { Chore } from './chores.ts'
import type { PaymentMode } from './entries.ts'
import { INBOX_KINDS, type InboxItem, type InboxKind, type MoneyAnswer, isPaymentMode } from './inbox.ts'

/** My inbox, newest first, kept up to date. Returns a function that stops listening. */
export function subscribeToInbox(uid: string, onChange: (items: InboxItem[]) => void, onError: () => void) {
  return onSnapshot(
    query(collection(db, 'users', uid, 'inbox'), orderBy('createdAt', 'desc')),
    (snapshot) => {
      const items = snapshot.docs.flatMap((each) => {
        const data = each.data()
        if (!INBOX_KINDS.includes(data.kind)) return [] // a kind this version doesn't know: skip it
        return [
          {
            id: each.id,
            kind: data.kind as InboxKind,
            circleId: String(data.circleId ?? ''),
            circleName: String(data.circleName ?? 'a circle'),
            fromName: String(data.fromName ?? 'Someone'),
            // Just written on this device, the server time isn't back yet: treat it as now.
            createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(),
            read: data.read === true,
            readAt: data.readAt instanceof Timestamp ? data.readAt.toDate() : null,
            fromUid: typeof data.fromUid === 'string' ? data.fromUid : undefined,
            amountCents: typeof data.amountCents === 'number' ? data.amountCents : undefined,
            note: typeof data.note === 'string' ? data.note : undefined,
            answer: data.answer === 'fulfilled' || data.answer === 'denied' ? (data.answer as MoneyAnswer) : null,
            paymentMode: isPaymentMode(data.paymentMode) ? data.paymentMode : undefined,
            recorded: data.recorded === true,
            choreId: typeof data.choreId === 'string' ? data.choreId : undefined,
          },
        ]
      })
      onChange(items)
    },
    onError,
  )
}

/** Adds a message to someone's inbox as part of a bigger save (the rules check it's allowed). */
export function addToInbox(
  batch: WriteBatch,
  toUid: string,
  item: {
    kind: InboxKind
    circleId: string
    circleName: string
    fromUid: string
    fromName: string
    amountCents?: number
    note?: string
    answer?: MoneyAnswer
    paymentMode?: PaymentMode
    choreId?: string
  },
  fixedId?: string, // a set id, so the same note can only ever arrive once (see sendChorePay)
) {
  const place = fixedId ? doc(db, 'users', toUid, 'inbox', fixedId) : doc(collection(db, 'users', toUid, 'inbox'))
  batch.set(place, { ...item, read: false, createdAt: serverTimestamp() })
}

/** Marks everything read (when the Inbox is opened). */
export async function markAllRead(uid: string, items: InboxItem[]): Promise<void> {
  const unread = items.filter((item) => !item.read)
  if (unread.length === 0) return
  const batch = writeBatch(db)
  unread.forEach((item) => batch.update(doc(db, 'users', uid, 'inbox', item.id), { read: true, readAt: serverTimestamp() }))
  await batch.commit()
}

/** "OK": the message is done with, so it goes. */
export function dismissInboxItem(uid: string, itemId: string): Promise<void> {
  return deleteDoc(doc(db, 'users', uid, 'inbox', itemId))
}

/** Clears old read messages in one save (see itemsToClear). */
export async function clearInboxItems(uid: string, items: InboxItem[]): Promise<void> {
  if (items.length === 0) return
  const batch = writeBatch(db)
  items.forEach((item) => batch.delete(doc(db, 'users', uid, 'inbox', item.id)))
  await batch.commit()
}

/** Saves my "Clear read messages after" choice (null = never). */
export function saveClearAfter(uid: string, days: number | null): Promise<void> {
  return setDoc(doc(db, 'users', uid), { inboxClearAfterDays: days }, { merge: true })
}

/** A casual money ask: lands in their Inbox. Nothing moves; Hearth only records money. */
export function askForMoney(
  to: string,
  me: { uid: string; name: string },
  circle: { id: string; name: string },
  amountCents: number,
  note: string,
): Promise<void> {
  const batch = writeBatch(db)
  addToInbox(batch, to, { kind: 'moneyAsk', circleId: circle.id, circleName: circle.name, fromUid: me.uid, fromName: me.name, amountCents, note })
  return batch.commit()
}

/**
 * Answering an ask: my copy remembers the answer, and theirs gets a reply in their Inbox.
 * The reply carries my name as it is in that circle, which the rules check.
 */
export async function answerMoneyAsk(
  uid: string,
  ask: InboxItem,
  answer: MoneyAnswer,
  paymentMode: PaymentMode = 'Other',
): Promise<void> {
  const mine = await getDoc(doc(db, 'circles', ask.circleId, 'members', uid))
  const myName = String(mine.data()?.name ?? 'Someone')
  const batch = writeBatch(db)
  batch.update(doc(db, 'users', uid, 'inbox', ask.id), { answer })
  addToInbox(batch, ask.fromUid ?? '', {
    kind: 'moneyAnswer',
    circleId: ask.circleId,
    circleName: ask.circleName,
    fromUid: uid,
    fromName: myName,
    amountCents: ask.amountCents ?? 0,
    note: ask.note ?? '', // so their money note says what it was for
    answer,
    ...(answer === 'fulfilled' ? { paymentMode } : {}),
  })
  return batch.commit()
}

/** A fulfilled answer is now in my money, so it isn't added again. */
export function markRecorded(uid: string, itemId: string): Promise<void> {
  return setDoc(doc(db, 'users', uid, 'inbox', itemId), { recorded: true }, { merge: true })
}

/** Chore pay: tells the person who did the chores, and their Hearth adds it to their money. */
export function sendChorePay(
  to: string,
  me: { uid: string; name: string },
  circle: { id: string; name: string },
  amountCents: number,
  titles: string,
  paymentMode: PaymentMode,
  paymentId: string, // the same for the same chores, so two tabs paying at once send one note
): Promise<void> {
  const batch = writeBatch(db)
  addToInbox(
    batch,
    to,
    {
      kind: 'chorePaid',
      circleId: circle.id,
      circleName: circle.name,
      fromUid: me.uid,
      fromName: me.name,
      amountCents,
      note: titles.slice(0, 80),
      paymentMode,
    },
    paymentId,
  )
  return batch.commit()
}

/**
 * New chores I just added, as Inbox notes: an open chore goes to everyone else in the circle
 * (so they can claim it from their Inbox), a request only to the person asked.
 */
export function announceChores(
  chores: Chore[],
  others: string[],
  me: { uid: string; name: string },
  circle: { id: string; name: string },
): Promise<void> {
  const batch = writeBatch(db)
  let notes = 0
  for (const chore of chores) {
    const about = { circleId: circle.id, circleName: circle.name, fromUid: me.uid, fromName: me.name, note: chore.title.slice(0, 80), choreId: chore.id }
    if (chore.status === 'requested' && chore.requestedTo) {
      // A set name, so the asker can take it back out later (withdrawRequests).
      addToInbox(batch, chore.requestedTo, { kind: 'choreRequest', ...about }, `request_${chore.id}`)
      notes++
    } else if (chore.status === 'open') {
      for (const person of others) {
        addToInbox(batch, person, { kind: 'choreAdded', ...about, amountCents: chore.incentiveCents })
        notes++
      }
    }
  }
  return notes === 0 ? Promise.resolve() : batch.commit()
}

/** Requests I took back (or am doing myself): their notes leave the other person's Inbox. */
export function withdrawRequests(chores: Chore[]): Promise<void> {
  // One at a time, ignoring failures: a note they already cleared (or one sent before notes had set names)
  // is simply not there.
  return Promise.all(
    chores.flatMap((chore) =>
      chore.requestedTo ? [deleteDoc(doc(db, 'users', chore.requestedTo, 'inbox', `request_${chore.id}`)).catch(() => {})] : [],
    ),
  ).then(() => {})
}
