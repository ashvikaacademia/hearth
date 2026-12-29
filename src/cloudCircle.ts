// Circles in the Firebase database:
//   circles/{circleId}                      name, who made it, whether others may invite
//   circles/{circleId}/members/{uid}        name and role of each person in it
//   circles/{circleId}/chores/{choreId}     and   .../choreRepeats/{repeatId}
//   users/{uid}                             which circles I'm in, which one I'm looking at, and past (removed) ones
// The database rules (firestore.rules) only let members read and write their circle.

import {
  type DocumentData,
  type FirestoreError,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { parseAvatar } from './avatars.ts'
import {
  type Chore,
  type RepeatingChore,
  acceptRequest,
  claimChore,
  declineRequest,
  parseSavedChore,
  parseSavedRepeatingChore,
} from './chores.ts'
import { addToInbox } from './cloudInbox.ts'
import { CLEAR_AFTER_CHOICES, type ClearAfterDays, DEFAULT_CLEAR_AFTER } from './inbox.ts'
import { db } from './firebase.ts'
import type { CircleSummary } from './hearth.ts'
import { diffById } from './ledgerDiff.ts'
import { type Member, type MemberRole, MAX_NAME_LENGTH, isValidBirthYear, parseSavedMember } from './members.ts'
import { type MemberChanges, type ProfileBasics, profileChangesFor } from './profile.ts'
import { type Privacy, parsePrivacy } from './privacy.ts'
import { type SharedEntry, parseSharedEntry } from './sharedBook.ts'
import { type Allowance, parseAllowance } from './allowance.ts'

export interface Profile extends ProfileBasics {
  circles: CircleSummary[] // every circle I'm in
  pastCircles: CircleSummary[] // removed circles, kept so I can look back at their chores
  currentCircleId: string | null // the one I'm looking at
  inboxClearAfterDays: ClearAfterDays // how long read Inbox messages stay
  hasCircleIds: boolean // false = an account from before the privacy rules (see startCircleIds)
  privacy: Privacy // what a kid hides from grown-ups in their circles (if their age allows)
  balanceCents: number | null // my total balance as last saved on my account (see saveBalance)
}

export function subscribeToProfile(uid: string, onChange: (profile: Profile) => void, onError: () => void) {
  return onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => {
      const data = snapshot.data() ?? {}
      const circles = Array.isArray(data.circles) ? (data.circles as CircleSummary[]) : []
      const clearAfter = CLEAR_AFTER_CHOICES.find((days) => days === data.inboxClearAfterDays)
      onChange({
        circles,
        pastCircles: Array.isArray(data.pastCircles) ? (data.pastCircles as CircleSummary[]) : [],
        currentCircleId: typeof data.currentCircleId === 'string' ? data.currentCircleId : null,
        // Saved as null for "Never"; missing means it was never picked, so the default.
        inboxClearAfterDays: clearAfter !== undefined ? clearAfter : DEFAULT_CLEAR_AFTER,
        hasCircleIds: Array.isArray(data.circleIds),
        privacy: parsePrivacy(data.privacy),
        balanceCents: Number.isInteger(data.balanceCents) ? data.balanceCents : null,
        name: typeof data.name === 'string' && data.name.trim() !== '' ? data.name : null,
        birthYear: readBirthYear(data),
        avatar: parseAvatar(data.avatar),
      })
    },
    onError,
  )
}

// Missing = never set; null = I cleared it; otherwise a birth year.
function readBirthYear(data: DocumentData): number | null | undefined {
  if (!('birthYear' in data)) return undefined
  return isValidBirthYear(data.birthYear) ? data.birthYear : null
}

/** My birth year from my Profile, to fill in the age box when I join a circle. */
export async function loadMyBirthYear(uid: string): Promise<number | null> {
  const snapshot = await getDoc(doc(db, 'users', uid))
  return readBirthYear(snapshot.data() ?? {}) ?? null
}

/** Saves name, age and avatar on my Profile. Only the parts passed in change. */
export function saveProfileBasics(uid: string, changes: Partial<ProfileBasics>): Promise<void> {
  const clean = { ...changes }
  if (typeof clean.name === 'string') clean.name = clean.name.trim().slice(0, MAX_NAME_LENGTH) || null
  return setDoc(doc(db, 'users', uid), clean, { merge: true })
}

/** Changes my own entry in one circle (name, age or avatar). */
export function updateMyMember(circleId: string, uid: string, changes: MemberChanges): Promise<void> {
  return updateDoc(doc(db, 'circles', circleId, 'members', uid), changes)
}

/** Copies my Profile into every circle I'm in, so everyone sees my new name, age and avatar. */
export async function syncProfileToCircles(uid: string, profile: ProfileBasics, circles: CircleSummary[]) {
  await Promise.all(
    circles.map(async (circle) => {
      const snapshot = await getDoc(doc(db, 'circles', circle.id, 'members', uid))
      const member = parseSavedMember({ ...snapshot.data(), id: uid })
      const changes = member && profileChangesFor(member, profile)
      if (changes) await updateMyMember(circle.id, uid, changes)
    }),
  )
}

/**
 * Makes a new circle with me as its first member, then switches to it.
 * The switch waits until the database has saved my membership; switching first meant
 * Hearth asked for the circle before the database knew I was in it, and was refused.
 */
export async function createCircle(
  uid: string,
  myName: string,
  myRole: MemberRole,
  circleName: string,
  myRoleName: string | null = null, // only with Other, e.g. "Aunt"
) {
  const circle = doc(collection(db, 'circles')) // a new, empty spot with a random id
  const batch = writeBatch(db)
  batch.set(circle, { name: circleName, createdBy: uid, createdAt: serverTimestamp() })
  batch.set(doc(db, 'circles', circle.id, 'members', uid), {
    name: myName,
    role: myRole,
    roleName: myRole === 'other' ? myRoleName : null,
    joinedAt: serverTimestamp(),
  })
  await batch.commit() // resolves once the database has saved it
  await setDoc(
    doc(db, 'users', uid),
    {
      circles: arrayUnion({ id: circle.id, name: circleName }),
      // The protected list the privacy rules use: a circle can join it only once I'm really in it.
      circleIds: arrayUnion(circle.id),
      circleIdsChange: circle.id,
      currentCircleId: circle.id,
    },
    { merge: true },
  )
}

export function switchCircle(uid: string, circleId: string): Promise<void> {
  return setDoc(doc(db, 'users', uid), { currentCircleId: circleId }, { merge: true })
}

export interface CircleData {
  circleId: string
  createdBy: string // the person who made the circle
  othersCanInvite: boolean // false = only the person who made it can invite people
  /** Set once whoever made it removes the circle: it stays, read-only, as history. */
  ended: { at: Date; byName: string } | null
  sharedBook: boolean // the circle's shared money book is turned on
  choresPerWeek: number | null // fair share: chores each kid does a week (null = no target)
  shared: SharedEntry[] // its entries (empty when it's off)
  allowances: Allowance[] // repeating amounts from grown-ups to people in the circle
  members: Member[]
  chores: Chore[]
  repeats: RepeatingChore[]
}

const RETRY_DELAY_MS = 1500
const MAX_RETRIES = 3

/**
 * Calls onChange with the circle's people and chores whenever anything in it changes, on any device.
 * If the database refuses at first (say, a membership still saving), it tries again a few times
 * before calling onError.
 */
export function subscribeToCircle(
  circleId: string,
  onChange: (data: CircleData) => void,
  onError: (notAllowed: boolean) => void, // true = the database says I'm not in it (say, I was removed)
) {
  let stop = () => {}
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let attempts = 0
  const start = () => {
    stop = listenToCircle(circleId, onChange, (error) => {
      stop()
      attempts += 1
      if (attempts > MAX_RETRIES) onError(error.code === 'permission-denied')
      else retryTimer = setTimeout(start, RETRY_DELAY_MS)
    })
  }
  start()
  return () => {
    clearTimeout(retryTimer)
    stop()
  }
}

function listenToCircle(circleId: string, onChange: (data: CircleData) => void, onError: (error: FirestoreError) => void) {
  let settings: Pick<CircleData, 'createdBy' | 'othersCanInvite' | 'ended' | 'sharedBook' | 'choresPerWeek'> | null = null
  let shared: SharedEntry[] | null = null
  let allowances: Allowance[] | null = null
  let members: Member[] | null = null
  let chores: Chore[] | null = null
  let repeats: RepeatingChore[] | null = null
  const report = () => {
    if (settings && members && chores && repeats && shared && allowances) {
      onChange({ circleId, ...settings, members, chores, repeats, shared, allowances })
    }
  }
  const listen = <T,>(name: string, parse: (d: DocumentData, id: string) => T | null, store: (items: T[]) => void) =>
    onSnapshot(
      collection(db, 'circles', circleId, name),
      (snapshot) => {
        store(snapshot.docs.map((d) => parse(d.data(), d.id)).filter((item) => item !== null))
        report()
      },
      onError,
    )
  const stops = [
    // The circle itself: who made it, and whether others may invite (on unless they turned it off).
    onSnapshot(
      doc(db, 'circles', circleId),
      (snapshot) => {
        const data = snapshot.data() ?? {}
        settings = {
          createdBy: String(data.createdBy ?? ''),
          othersCanInvite: data.othersCanInvite !== false,
          sharedBook: data.sharedBook === true,
          choresPerWeek: Number.isInteger(data.choresPerWeek) && data.choresPerWeek > 0 ? data.choresPerWeek : null,
          // endedAt is a database timestamp; it reads as null for a moment while the save is on its way.
          ended:
            'endedAt' in data
              ? { at: data.endedAt?.toDate?.() ?? new Date(), byName: String(data.endedByName ?? 'Someone') }
              : null,
        }
        report()
      },
      onError,
    ),
    listen('members', (d, id) => parseSavedMember({ ...d, id }), (items) => (members = items)),
    listen('chores', (d) => parseSavedChore(d), (items) => (chores = items)),
    listen('choreRepeats', (d) => parseSavedRepeatingChore(d), (items) => (repeats = items)),
    listen('sharedEntries', (d) => parseSharedEntry(d), (items) => (shared = items)),
    listen('allowances', (d) => parseAllowance(d), (items) => (allowances = items)),
  ]
  return () => stops.forEach((stop) => stop())
}

/** Writes only the chores (or repeating chores) that changed. */
export async function saveCircleList<T extends { id: string }>(
  circleId: string,
  name: 'chores' | 'choreRepeats',
  before: T[],
  after: T[],
): Promise<void> {
  const { put, deleteIds } = diffById(before, after)
  if (put.length === 0 && deleteIds.length === 0) return
  const batch = writeBatch(db)
  put.forEach((item) => batch.set(doc(db, 'circles', circleId, name, item.id), item))
  deleteIds.forEach((id) => batch.delete(doc(db, 'circles', circleId, name, id)))
  await batch.commit()
}

/**
 * Claim, accept or decline a chore from the Inbox, even in a circle I'm not looking at.
 * Reads it fresh first: if someone already claimed it, nothing changes and it says so.
 */
export async function actOnChore(
  circleId: string,
  choreId: string,
  uid: string,
  action: 'claim' | 'accept' | 'decline',
): Promise<'done' | 'taken' | 'gone'> {
  const ref = doc(db, 'circles', circleId, 'chores', choreId)
  const chore = parseSavedChore((await getDoc(ref)).data())
  if (chore === null) return 'gone'
  const ready = action === 'claim' ? chore.status === 'open' : chore.status === 'requested' && chore.requestedTo === uid
  if (!ready) return 'taken'
  const next = action === 'claim' ? claimChore(chore, uid) : action === 'accept' ? acceptRequest(chore) : declineRequest(chore)
  await setDoc(ref, next)
  return 'done'
}

/** Sets (or clears, with null) how many chores each kid does a week (whoever made the circle only). */
export function setChoresPerWeek(circleId: string, perWeek: number | null): Promise<void> {
  return updateDoc(doc(db, 'circles', circleId), { choresPerWeek: perWeek })
}

/** Turns the circle's shared money book on or off (whoever made the circle only). */
export function setSharedBook(circleId: string, on: boolean): Promise<void> {
  return updateDoc(doc(db, 'circles', circleId), { sharedBook: on })
}

/** Adds an expense or payback to the circle's shared book, or removes one I added. */
export function saveSharedEntry(circleId: string, entry: SharedEntry): Promise<void> {
  return setDoc(doc(db, 'circles', circleId, 'sharedEntries', entry.id), entry)
}
/** Starts an allowance, or stops one I give (it stops adding paydays; past ones stay). */
export function saveAllowance(circleId: string, allowance: Allowance): Promise<void> {
  return setDoc(doc(db, 'circles', circleId, 'allowances', allowance.id), allowance)
}
export function stopAllowance(circleId: string, allowanceId: string): Promise<void> {
  return deleteDoc(doc(db, 'circles', circleId, 'allowances', allowanceId))
}
export function removeSharedEntry(circleId: string, entryId: string): Promise<void> {
  return deleteDoc(doc(db, 'circles', circleId, 'sharedEntries', entryId))
}

/** Only the person who made a circle can change this (see firestore.rules). */
export function setOthersCanInvite(circleId: string, on: boolean): Promise<void> {
  return updateDoc(doc(db, 'circles', circleId), { othersCanInvite: on })
}

/** A grown-up lets a kid under 13 hide their day log (or takes it back). */
export function setPrivacyGranted(circleId: string, memberId: string, granted: boolean): Promise<void> {
  return updateDoc(doc(db, 'circles', circleId, 'members', memberId), { privacyGranted: granted })
}

/** Whoever made the circle fixes someone's role (e.g. a kid who joined as Parent). */
export function setMemberRole(circleId: string, memberId: string, role: MemberRole, roleName: string | null): Promise<void> {
  return updateDoc(doc(db, 'circles', circleId, 'members', memberId), { role, roleName: role === 'other' ? roleName : null })
}

/** Sets (or clears, with null) a birth year: my own unless I'm a Kid, or a Kid's if I'm a grown-up (see firestore.rules). */
export function setMemberBirthYear(circleId: string, memberId: string, birthYear: number | null): Promise<void> {
  return updateDoc(doc(db, 'circles', circleId, 'members', memberId), { birthYear })
}

/**
 * Removes someone else from a circle, and leaves a note in their Inbox saying who did it.
 * Grown-ups only, never the circle's maker (see firestore.rules).
 */
export function removeMember(
  circleId: string,
  circleName: string,
  memberId: string,
  me: { uid: string; name: string },
): Promise<void> {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'circles', circleId, 'members', memberId))
  addToInbox(batch, memberId, { kind: 'removed', circleId, circleName, fromUid: me.uid, fromName: me.name })
  return batch.commit()
}

/**
 * Removes a whole circle (whoever made it only). Nothing is deleted: the circle is marked ended,
 * so its chores stay as read-only history, and nothing new can be added or joined.
 * Everyone else in it gets an Inbox note.
 */
export function endCircle(
  circleId: string,
  circleName: string,
  otherMemberIds: string[],
  me: { uid: string; name: string },
): Promise<void> {
  const batch = writeBatch(db)
  batch.update(doc(db, 'circles', circleId), { endedAt: serverTimestamp(), endedByName: me.name })
  otherMemberIds.forEach((memberId) =>
    addToInbox(batch, memberId, { kind: 'ended', circleId, circleName, fromUid: me.uid, fromName: me.name }),
  )
  return batch.commit()
}

/**
 * Hands a circle to another grown-up in it: they become the one who decides who can invite,
 * and who can remove it. They get an Inbox note. (Whoever made it only; see firestore.rules.)
 */
export function handOverCircle(circleId: string, circleName: string, toId: string, me: { uid: string; name: string }) {
  const batch = writeBatch(db)
  batch.update(doc(db, 'circles', circleId), { createdBy: toId })
  addToInbox(batch, toId, { kind: 'handedOver', circleId, circleName, fromUid: me.uid, fromName: me.name })
  return batch.commit()
}

/**
 * Leaves a circle: my membership goes, then it comes off my list and Hearth shows my next circle.
 * If I made it, "others can invite" turns back on, so the people left can still invite.
 */
export async function leaveCircle(uid: string, circleId: string, myCircles: CircleSummary[], madeByMe: boolean) {
  const batch = writeBatch(db)
  if (madeByMe) batch.update(doc(db, 'circles', circleId), { othersCanInvite: true })
  batch.delete(doc(db, 'circles', circleId, 'members', uid))
  await batch.commit()
  await forgetCircle(uid, circleId, myCircles)
}

/**
 * A removed circle leaves my list of circles and goes to Past circles, so it vanishes from the
 * circle picker but its chore history is still there to look at.
 */
export async function moveToPastCircles(uid: string, circleIds: string[], profile: Pick<Profile, 'circles' | 'pastCircles'>) {
  let circles = profile.circles
  let pastCircles = profile.pastCircles
  // One at a time: the rules check each circle leaving the protected list on its own.
  for (const circle of profile.circles.filter((c) => circleIds.includes(c.id))) {
    circles = circles.filter((c) => c.id !== circle.id)
    pastCircles = [...pastCircles, circle]
    await setDoc(
      doc(db, 'users', uid),
      { circles, pastCircles, circleIds: arrayRemove(circle.id), circleIdsChange: circle.id, currentCircleId: circles[0]?.id ?? null },
      { merge: true },
    )
  }
}

/** Forgets a past circle for good: its history is no longer listed. */
export function forgetPastCircle(uid: string, circleId: string, profile: Pick<Profile, 'circles' | 'pastCircles'>) {
  return setDoc(
    doc(db, 'users', uid),
    { pastCircles: profile.pastCircles.filter((c) => c.id !== circleId), currentCircleId: profile.circles[0]?.id ?? null },
    { merge: true },
  )
}

/**
 * Accounts from before the privacy rules have no protected circle list yet: start it from
 * the circles they're in. (The rules allow this once, while there's no list.)
 */
export function startCircleIds(uid: string, circles: CircleSummary[]): Promise<void> {
  return setDoc(doc(db, 'users', uid), { circleIds: circles.map((c) => c.id) }, { merge: true })
}

/** What I hide from grown-ups in my circles (the rules only let it count as far as my age allows). */
export function savePrivacy(uid: string, privacy: Privacy): Promise<void> {
  return setDoc(doc(db, 'users', uid), { privacy }, { merge: true })
}

/** Takes a circle off my list (after leaving, or after someone removed me). */
export function forgetCircle(uid: string, circleId: string, myCircles: CircleSummary[]): Promise<void> {
  const rest = myCircles.filter((circle) => circle.id !== circleId)
  return setDoc(
    doc(db, 'users', uid),
    { circles: rest, circleIds: arrayRemove(circleId), circleIdsChange: circleId, currentCircleId: rest[0]?.id ?? null },
    { merge: true },
  )
}
