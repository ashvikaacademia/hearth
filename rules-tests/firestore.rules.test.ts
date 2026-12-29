// Attacks on the database rules, run against Firebase's local test database (never the real one).
// Run with: npm run test:rules   (needs Java; see README)

import { readFileSync } from 'node:fs'
import {
  type RulesTestEnvironment,
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest'

let env: RulesTestEnvironment
const now = () => Math.floor(Date.now() / 1000)
const kidYear = new Date().getFullYear() - 10

// Who's who: Mom made the circle; Dad is another grown-up; Sam is a 10-year-old Kid; Eve is not in it.
const db = (uid: string, signedInSecondsAgo = 0) =>
  env.authenticatedContext(uid, { auth_time: now() - signedInSecondsAgo }).firestore()
// Someone signed in with an email, verified (proved they own it) or not.
const dbWithEmail = (uid: string, email: string, emailVerified: boolean) =>
  env.authenticatedContext(uid, { email, email_verified: emailVerified }).firestore()
const chorePath = (id: string) => `circles/c1/chores/${id}`
const baseChore = { title: 'Dishes', incentiveCents: 200, needsCheck: true, createdBy: 'mom', claimedBy: null, createdAt: '2026-11-16T10:00:00Z' }

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-hearth',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(() => env.cleanup())

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (context) => {
    const admin = context.firestore()
    await setDoc(doc(admin, 'circles/c1'), { name: 'Jain family', createdBy: 'mom' })
    await setDoc(doc(admin, 'circles/c1/members/mom'), { name: 'Mom', role: 'parent' })
    await setDoc(doc(admin, 'circles/c1/members/dad'), { name: 'Dad', role: 'partner' })
    await setDoc(doc(admin, 'circles/c1/members/sam'), { name: 'Sam', role: 'kid', birthYear: kidYear })
    await setDoc(doc(admin, chorePath('open')), { ...baseChore, id: 'open', status: 'open' })
    await setDoc(doc(admin, chorePath('samClaimed')), { ...baseChore, id: 'samClaimed', status: 'claimed', claimedBy: 'sam' })
    await setDoc(doc(admin, chorePath('samWaiting')), { ...baseChore, id: 'samWaiting', status: 'waiting', claimedBy: 'sam' })
    await setDoc(doc(admin, chorePath('owed')), { ...baseChore, id: 'owed', status: 'owed', claimedBy: 'sam' })
    await setDoc(doc(admin, chorePath('askDad')), {
      ...baseChore, id: 'askDad', incentiveCents: 0, needsCheck: false, createdBy: 'sam', status: 'requested', requestedTo: 'dad',
    })
    await setDoc(doc(admin, 'invites/AB34KQ'), { circleId: 'c1', createdBy: 'mom', usedBy: null, expiresAt: new Date(Date.now() + 86_400_000) })
    await setDoc(doc(admin, 'circles/c1/choreRepeats/rep'), {
      id: 'rep', title: 'Trash', incentiveCents: 0, needsCheck: false, createdBy: 'mom', every: 1, unit: 'day',
      startDate: '2026-11-01', filledThrough: '2026-11-15',
    })
  })
})

describe('chores: each step only by the right person', () => {
  test('a grown-up adds an open chore; a kid cannot', async () => {
    await assertSucceeds(setDoc(doc(db('dad'), chorePath('new')), { ...baseChore, id: 'new', createdBy: 'dad', status: 'open' }))
    await assertFails(setDoc(doc(db('sam'), chorePath('new2')), { ...baseChore, id: 'new2', createdBy: 'sam', status: 'open' }))
  })
  test('a kid can ask someone, but not pretend the ask is from someone else or attach pay', async () => {
    const ask = { ...baseChore, id: 'a', incentiveCents: 0, needsCheck: false, createdBy: 'sam', status: 'requested', requestedTo: 'mom' }
    await assertSucceeds(setDoc(doc(db('sam'), chorePath('a')), ask))
    await assertFails(setDoc(doc(db('sam'), chorePath('b')), { ...ask, id: 'b', createdBy: 'dad' }))
    await assertFails(setDoc(doc(db('sam'), chorePath('c')), { ...ask, id: 'c', incentiveCents: 500 }))
  })
  test('you claim only for yourself', async () => {
    await assertSucceeds(
      updateDoc(doc(db('sam'), chorePath('open')), { status: 'claimed', claimedBy: 'sam', claimedAt: '2026-11-16T15:10:00Z' }),
    )
  })
  test('nobody claims a chore for someone else', async () => {
    await assertFails(updateDoc(doc(db('sam'), chorePath('open')), { status: 'claimed', claimedBy: 'dad' }))
  })
  test('only the kid doing it marks it done, and it then waits for a check', async () => {
    await assertFails(updateDoc(doc(db('sam'), chorePath('samClaimed')), { status: 'owed' })) // skipping the check
    await assertFails(updateDoc(doc(db('dad'), chorePath('samClaimed')), { status: 'waiting' }))
    await assertSucceeds(updateDoc(doc(db('sam'), chorePath('samClaimed')), { status: 'waiting', doneAt: '2026-11-16T17:20:00Z' }))
  })
  test('whoever added a chore and did it themself skips the check; others still wait', async () => {
    await env.withSecurityRulesDisabled((context) =>
      setDoc(doc(context.firestore(), chorePath('momOwn')), { ...baseChore, id: 'momOwn', incentiveCents: 0, status: 'claimed', claimedBy: 'mom' }),
    )
    await assertFails(updateDoc(doc(db('sam'), chorePath('samClaimed')), { status: 'owed' })) // sam didn't add it
    await assertSucceeds(updateDoc(doc(db('mom'), chorePath('momOwn')), { status: 'done', doneAt: '2026-12-07T23:02:00Z' }))
  })
  test('a kid cannot approve, and cannot change the pay; a grown-up who didn’t do it can approve', async () => {
    await assertFails(updateDoc(doc(db('sam'), chorePath('samWaiting')), { status: 'owed' }))
    await assertFails(updateDoc(doc(db('dad'), chorePath('samWaiting')), { status: 'owed', incentiveCents: 99999 }))
    await assertSucceeds(updateDoc(doc(db('dad'), chorePath('samWaiting')), { status: 'owed' }))
  })
  test('only whoever added it records paying', async () => {
    await assertFails(updateDoc(doc(db('sam'), chorePath('owed')), { status: 'done' }))
    await assertSucceeds(updateDoc(doc(db('mom'), chorePath('owed')), { status: 'done' }))
  })
  test('only the person asked accepts or declines a request', async () => {
    await assertFails(updateDoc(doc(db('mom'), chorePath('askDad')), { status: 'declined' }))
    await assertSucceeds(updateDoc(doc(db('dad'), chorePath('askDad')), { status: 'claimed', claimedBy: 'dad' }))
  })
  test('you delete only your own chores, and nobody outside the circle touches them', async () => {
    await assertFails(deleteDoc(doc(db('sam'), chorePath('open'))))
    await assertFails(updateDoc(doc(db('eve'), chorePath('open')), { status: 'claimed', claimedBy: 'eve' }))
    await assertSucceeds(deleteDoc(doc(db('mom'), chorePath('open'))))
  })
  test('today’s copy of a repeating chore can be added by anyone in the circle, but must match it', async () => {
    const copy = { ...baseChore, id: 'rep_2026-11-16', title: 'Trash', incentiveCents: 0, needsCheck: false, status: 'open', repeatId: 'rep' }
    await assertSucceeds(setDoc(doc(db('sam'), chorePath('rep_2026-11-16')), copy))
    await assertFails(setDoc(doc(db('sam'), chorePath('rep_2026-11-17')), { ...copy, id: 'rep_2026-11-17', incentiveCents: 5000 }))
  })
  test('"filled through" only moves forward (the two-tab save loop can’t come back)', async () => {
    await assertFails(updateDoc(doc(db('sam'), 'circles/c1/choreRepeats/rep'), { filledThrough: '2026-11-14' }))
    await assertSucceeds(updateDoc(doc(db('sam'), 'circles/c1/choreRepeats/rep'), { filledThrough: '2026-11-16' }))
  })
})

describe('My chores: only mine', () => {
  test('a kid adds and reads their own chores; nobody else can, not even a grown-up in their circle', async () => {
    const chore = { title: 'Tidy my desk', done: false, createdAt: '2026-11-29T10:00:00.000Z' }
    await assertSucceeds(setDoc(doc(db('sam'), 'users/sam/myChores/a'), chore))
    await assertSucceeds(getDocs(collection(db('sam'), 'users/sam/myChores')))
    await assertFails(getDocs(collection(db('mom'), 'users/sam/myChores')))
    await assertFails(getDoc(doc(db('mom'), 'users/sam/myChores/a')))
    await assertFails(setDoc(doc(db('mom'), 'users/sam/myChores/b'), chore))
  })
})

describe('Payment app names: my circles read them, only I write them', () => {
  test('Mom reads Dad’s Venmo name; Eve (not in the circle) can’t; nobody else can change it', async () => {
    await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'users/dad'), { circleIds: ['c1'] }))
    await assertSucceeds(setDoc(doc(db('dad'), 'users/dad/sharing/pay'), { venmo: 'dad-jain' }))
    await assertSucceeds(getDoc(doc(db('mom'), 'users/dad/sharing/pay')))
    await assertFails(getDoc(doc(db('eve'), 'users/dad/sharing/pay')))
    await assertFails(setDoc(doc(db('mom'), 'users/dad/sharing/pay'), { venmo: 'moms-account' })) // can't redirect Dad's pay
  })
})

describe('Inbox: senders are who they say', () => {
  const ask = (fromName: string, amountCents = 2000) => ({
    kind: 'moneyAsk', circleId: 'c1', circleName: 'Jain family', fromUid: 'dad', fromName, amountCents, note: 'groceries',
    read: false, createdAt: serverTimestamp(),
  })
  test('Dad can ask Mom for money as Dad, but not as "Mom", and not for a silly amount', async () => {
    await assertSucceeds(setDoc(doc(db('dad'), 'users/mom/inbox/x0'), ask('Dad')))
    await assertFails(setDoc(doc(db('dad'), 'users/mom/inbox/x1'), ask('Mom')))
    await assertFails(setDoc(doc(db('dad'), 'users/mom/inbox/x2'), ask('Dad', 999_999_999)))
  })
})

describe('removing and leaving need a fresh sign-in', () => {
  test('Mom can’t remove the circle with an old sign-in, but can right after the emailed link', async () => {
    const end = { endedAt: serverTimestamp(), endedByName: 'Mom' }
    await assertFails(updateDoc(doc(db('mom', 3600), 'circles/c1'), end))
    await assertFails(updateDoc(doc(db('dad'), 'circles/c1'), end)) // not the maker
    await assertSucceeds(updateDoc(doc(db('mom'), 'circles/c1'), end))
  })
  test('Dad can’t leave with an old sign-in, but can with a fresh one; a kid can’t leave', async () => {
    await assertFails(deleteDoc(doc(db('dad', 3600), 'circles/c1/members/dad')))
    await assertFails(deleteDoc(doc(db('sam'), 'circles/c1/members/sam')))
    await assertSucceeds(deleteDoc(doc(db('dad'), 'circles/c1/members/dad')))
  })
})

describe('everyday things still work', () => {
  test('your Profile can update your name and avatar in a circle, but not your role', async () => {
    const me = doc(db('dad'), 'circles/c1/members/dad')
    await assertSucceeds(updateDoc(me, { name: 'Papa', avatar: { color: 'sage', extra: 'beanie' } }))
    await assertFails(updateDoc(me, { role: 'kid' }))
  })
  test('a grown-up removes someone and leaves them an Inbox note in the same save', async () => {
    const dad = db('dad')
    const batch = writeBatch(dad)
    batch.delete(doc(dad, 'circles/c1/members/sam'))
    batch.set(doc(dad, 'users/sam/inbox/n1'), {
      kind: 'removed', circleId: 'c1', circleName: 'Jain family', fromUid: 'dad', fromName: 'Dad', read: false, createdAt: serverTimestamp(),
    })
    await assertSucceeds(batch.commit())
  })
  test('Mom answers a money ask with her own name', async () => {
    await assertSucceeds(
      setDoc(doc(db('mom'), 'users/dad/inbox/r1'), {
        kind: 'moneyAnswer', circleId: 'c1', circleName: 'Jain family', fromUid: 'mom', fromName: 'Mom', amountCents: 2000,
        answer: 'fulfilled', paymentMode: 'Venmo', note: 'groceries', read: false, createdAt: serverTimestamp(),
      }),
    )
    await assertFails(
      setDoc(doc(db('mom'), 'users/dad/inbox/r2'), {
        kind: 'moneyAnswer', circleId: 'c1', circleName: 'Jain family', fromUid: 'mom', fromName: 'Mom', amountCents: 2000,
        answer: 'fulfilled', paymentMode: 'Bitcoin', read: false, createdAt: serverTimestamp(),
      }),
    )
  })
  test('you can mark your own Inbox reply as added to your money', async () => {
    await env.withSecurityRulesDisabled((context) =>
      setDoc(doc(context.firestore(), 'users/dad/inbox/r3'), { kind: 'moneyAnswer', answer: 'fulfilled', read: false }),
    )
    await assertSucceeds(setDoc(doc(db('dad'), 'users/dad/inbox/r3'), { recorded: true }, { merge: true }))
    await assertFails(setDoc(doc(db('mom'), 'users/dad/inbox/r3'), { recorded: true }, { merge: true }))
  })
})

describe('invites sent to an email', () => {
  const emailInvite = (extra: Record<string, unknown> = {}) => ({
    toEmail: 'priya@example.com', code: 'AB34KQ', circleId: 'c1', circleName: 'Jain family', fromUid: 'mom', fromName: 'Mom',
    createdAt: serverTimestamp(), ...extra,
  })
  test('Mom can send her own invite under her real name; not someone else’s invite, not as "Dad", and a kid can’t', async () => {
    await assertSucceeds(setDoc(doc(db('mom'), 'emailInvites/e1'), emailInvite()))
    await assertFails(setDoc(doc(db('mom'), 'emailInvites/e2'), emailInvite({ fromName: 'Dad' })))
    await assertFails(setDoc(doc(db('dad'), 'emailInvites/e3'), emailInvite({ fromUid: 'dad', fromName: 'Dad' }))) // Mom's code
    await assertFails(setDoc(doc(db('sam'), 'emailInvites/e4'), emailInvite({ fromUid: 'sam', fromName: 'Sam' })))
  })
  test('only the verified owner of that email (or the sender) can read it', async () => {
    await env.withSecurityRulesDisabled((context) =>
      setDoc(doc(context.firestore(), 'emailInvites/e1'), { ...emailInvite(), createdAt: new Date() }),
    )
    await assertSucceeds(getDoc(doc(dbWithEmail('priya', 'Priya@Example.com', true), 'emailInvites/e1')))
    await assertFails(getDoc(doc(dbWithEmail('faker', 'priya@example.com', false), 'emailInvites/e1'))) // signed up with her email, unverified
    await assertFails(getDoc(doc(dbWithEmail('eve', 'eve@example.com', true), 'emailInvites/e1')))
    await assertSucceeds(getDoc(doc(db('mom'), 'emailInvites/e1')))
  })
  test('the Inbox can list the invites sent to my email, the way the app asks', async () => {
    const priya = dbWithEmail('priya', 'Priya@Example.com', true)
    await assertSucceeds(getDocs(query(collection(priya, 'emailInvites'), where('toEmail', '==', 'priya@example.com'))))
    await assertFails(getDocs(query(collection(priya, 'emailInvites'), where('toEmail', '==', 'someone@else.com'))))
  })
})

describe('chore pay', () => {
  // (Sam can write anything into his own Inbox, but that only adds money to his own book,
  // which he could type in himself anyway. It can't touch anyone else's.)
  test('Mom can tell Sam she paid him, as herself; Dad can’t send pay that claims to be from Mom', async () => {
    const pay = (from: string, fromName: string) => ({
      kind: 'chorePaid', circleId: 'c1', circleName: 'Jain family', fromUid: from, fromName, amountCents: 200,
      note: 'Dishes', paymentMode: 'Cash', read: false, createdAt: serverTimestamp(),
    })
    await assertSucceeds(setDoc(doc(db('mom'), 'users/sam/inbox/p1'), pay('mom', 'Mom')))
    await assertFails(setDoc(doc(db('dad'), 'users/sam/inbox/p3'), pay('dad', 'Mom')))
  })
})

describe('handing a circle over', () => {
  test('Mom can hand it to Dad with an Inbox note; not to a kid, not to someone outside; Dad can’t take it', async () => {
    await assertFails(updateDoc(doc(db('mom'), 'circles/c1'), { createdBy: 'sam' })) // a kid
    await assertFails(updateDoc(doc(db('mom'), 'circles/c1'), { createdBy: 'eve' })) // not in the circle
    await assertFails(updateDoc(doc(db('dad'), 'circles/c1'), { createdBy: 'dad' })) // grabbing it
    const mom = db('mom')
    const batch = writeBatch(mom)
    batch.update(doc(mom, 'circles/c1'), { createdBy: 'dad' })
    batch.set(doc(mom, 'users/dad/inbox/h1'), {
      kind: 'handedOver', circleId: 'c1', circleName: 'Jain family', fromUid: 'mom', fromName: 'Mom', read: false, createdAt: serverTimestamp(),
    })
    await assertSucceeds(batch.commit())
    await assertFails(updateDoc(doc(db('mom'), 'circles/c1'), { createdBy: 'mom' })) // only Dad can hand it back now
  })
})

describe('the shared money book', () => {
  const expense = (paidBy: string, extra: Record<string, unknown> = {}) => ({
    id: 'x1', kind: 'expense', amountCents: 4000, note: 'Groceries', paidBy, splitWith: ['mom', 'dad'], to: null,
    date: '2026-11-16', createdAt: '2026-11-16T10:00:00Z', ...extra,
  })
  test('nothing goes in until whoever made the circle turns it on (only they can)', async () => {
    await assertFails(setDoc(doc(db('dad'), 'circles/c1/sharedEntries/x1'), expense('dad')))
    await assertFails(updateDoc(doc(db('dad'), 'circles/c1'), { sharedBook: true }))
    await assertSucceeds(updateDoc(doc(db('mom'), 'circles/c1'), { sharedBook: true }))
    await assertSucceeds(setDoc(doc(db('dad'), 'circles/c1/sharedEntries/x1'), expense('dad')))
  })
  test('you record only what you paid, remove only your own, and nobody outside sees it', async () => {
    await env.withSecurityRulesDisabled((context) => updateDoc(doc(context.firestore(), 'circles/c1'), { sharedBook: true }))
    await assertFails(setDoc(doc(db('dad'), 'circles/c1/sharedEntries/x1'), expense('mom'))) // "Mom paid" from Dad
    await assertSucceeds(setDoc(doc(db('mom'), 'circles/c1/sharedEntries/x1'), expense('mom')))
    await assertFails(deleteDoc(doc(db('dad'), 'circles/c1/sharedEntries/x1')))
    await assertFails(getDoc(doc(db('eve'), 'circles/c1/sharedEntries/x1')))
    await assertFails(updateDoc(doc(db('mom'), 'circles/c1/sharedEntries/x1'), { amountCents: 1 })) // never edited
    await assertSucceeds(deleteDoc(doc(db('mom'), 'circles/c1/sharedEntries/x1')))
  })
})

describe('allowances', () => {
  const allowance = (from: string, to: string, extra: Record<string, unknown> = {}) => ({
    id: 'al1', from, to, amountCents: 500, every: 1, unit: 'week', startDate: '2026-11-02', paymentMode: 'Cash',
    createdAt: '2026-11-02T00:00:00Z', ...extra,
  })
  test('a grown-up gives one to someone in the circle; a kid can’t give one, nor give themselves one', async () => {
    await assertFails(setDoc(doc(db('sam'), 'circles/c1/allowances/al1'), allowance('sam', 'mom')))
    await assertFails(setDoc(doc(db('dad'), 'circles/c1/allowances/al1'), allowance('mom', 'sam'))) // as Mom
    await assertFails(setDoc(doc(db('mom'), 'circles/c1/allowances/al1'), allowance('mom', 'eve'))) // not in the circle
    await assertSucceeds(setDoc(doc(db('mom'), 'circles/c1/allowances/al1'), allowance('mom', 'sam')))
  })
  test('only the giver stops it, and nobody edits it', async () => {
    await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'circles/c1/allowances/al1'), allowance('mom', 'sam')))
    await assertFails(updateDoc(doc(db('sam'), 'circles/c1/allowances/al1'), { amountCents: 99999 }))
    await assertFails(deleteDoc(doc(db('sam'), 'circles/c1/allowances/al1')))
    await assertSucceeds(deleteDoc(doc(db('mom'), 'circles/c1/allowances/al1')))
  })
})

describe('fair share', () => {
  test('only whoever made the circle sets the weekly target, within 1 to 50', async () => {
    await assertFails(updateDoc(doc(db('dad'), 'circles/c1'), { choresPerWeek: 3 }))
    await assertFails(updateDoc(doc(db('mom'), 'circles/c1'), { choresPerWeek: 500 }))
    await assertSucceeds(updateDoc(doc(db('mom'), 'circles/c1'), { choresPerWeek: 3 }))
    await assertSucceeds(updateDoc(doc(db('mom'), 'circles/c1'), { choresPerWeek: null }))
  })
})

describe('privacy: grown-ups see a kid’s page, within what the kid may hide at their age', () => {
  const year = new Date().getFullYear()
  const entry = (id: string, privacyCategory: string) => ({ id, privacyCategory, kind: privacyCategory === 'dayLog' ? 'activity' : 'money' })
  const hideEverything = { dayLog: true, spending: true, loans: true }

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      const admin = context.firestore()
      // Sam is 10 (set up above), Tia is 14, Olly is 17. All three try to hide everything.
      await setDoc(doc(admin, 'circles/c1/members/tia'), { name: 'Tia', role: 'sibling', birthYear: year - 14 })
      await setDoc(doc(admin, 'circles/c1/members/olly'), { name: 'Olly', role: 'kid', birthYear: year - 17 })
      for (const kid of ['sam', 'tia', 'olly']) {
        await setDoc(doc(admin, `users/${kid}`), { circleIds: ['c1'], privacy: hideEverything, balanceCents: 1234 })
        await setDoc(doc(admin, `users/${kid}/entries/d1`), entry('d1', 'dayLog'))
        await setDoc(doc(admin, `users/${kid}/entries/s1`), entry('s1', 'spending'))
      }
      await setDoc(doc(admin, 'users/mom'), { circleIds: ['c1'] })
      await setDoc(doc(admin, 'users/mom/entries/d1'), entry('d1', 'dayLog'))
    })
  })

  test('under 13, nothing can be hidden: Mom and Dad see Sam’s day log and spending', async () => {
    await assertSucceeds(getDoc(doc(db('mom'), 'users/sam/entries/d1')))
    await assertSucceeds(getDoc(doc(db('dad'), 'users/sam/entries/s1')))
  })
  test('at 14, Tia can hide her day log but not her spending', async () => {
    await assertFails(getDoc(doc(db('mom'), 'users/tia/entries/d1')))
    await assertSucceeds(getDoc(doc(db('mom'), 'users/tia/entries/s1')))
  })
  test('at 17, Olly can hide spending too, but Mom still sees his total balance', async () => {
    await assertFails(getDoc(doc(db('mom'), 'users/olly/entries/s1')))
    await assertSucceeds(getDoc(doc(db('mom'), 'users/olly')))
  })
  test('nobody outside the circle, no kid, and nobody looking at a grown-up gets in', async () => {
    await assertFails(getDoc(doc(db('eve'), 'users/sam/entries/d1')))
    await assertFails(getDoc(doc(db('tia'), 'users/sam/entries/d1'))) // a kid looking at another kid
    await assertFails(getDoc(doc(db('sam'), 'users/mom/entries/d1'))) // a kid looking at a grown-up
    await assertFails(getDoc(doc(db('dad'), 'users/mom/entries/d1'))) // grown-ups don't see each other
  })
  test('the page loads the way the app asks: one part at a time; asking for a hidden part is refused', async () => {
    const mom = db('mom')
    await assertSucceeds(getDocs(query(collection(mom, 'users/tia/entries'), where('privacyCategory', '==', 'spending'))))
    await assertFails(getDocs(query(collection(mom, 'users/tia/entries'), where('privacyCategory', '==', 'dayLog'))))
    await assertFails(getDocs(collection(mom, 'users/tia/entries'))) // everything at once includes the hidden day log
  })
  test('a kid can’t hide by taking a circle off their protected list while still in it, or adding one they’re not in', async () => {
    const sam = db('sam')
    await assertFails(setDoc(doc(sam, 'users/sam'), { circleIds: [], circleIdsChange: 'c1' }, { merge: true }))
    await assertFails(setDoc(doc(sam, 'users/sam'), { circleIds: ['c1', 'c9'], circleIdsChange: 'c9' }, { merge: true }))
    await assertSucceeds(setDoc(doc(sam, 'users/sam'), { privacy: { dayLog: false, spending: false, loans: false } }, { merge: true }))
  })
  test('a circle leaves the list once you’re out of it, or once it was removed', async () => {
    await env.withSecurityRulesDisabled((context) => deleteDoc(doc(context.firestore(), 'circles/c1/members/tia')))
    await assertSucceeds(setDoc(doc(db('tia'), 'users/tia'), { circleIds: [], circleIdsChange: 'c1' }, { merge: true }))
    await env.withSecurityRulesDisabled((context) => updateDoc(doc(context.firestore(), 'circles/c1'), { endedAt: new Date() }))
    await assertSucceeds(setDoc(doc(db('sam'), 'users/sam'), { circleIds: [], circleIdsChange: 'c1' }, { merge: true }))
  })
  test('making a circle or joining one adds it to the list, the way the app saves it', async () => {
    const { arrayUnion } = await import('firebase/firestore')
    // A brand-new account makes its first circle (its account document doesn't exist yet).
    await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'circles/c2/members/zed'), { name: 'Zed', role: 'parent' }))
    await assertSucceeds(
      setDoc(doc(db('zed'), 'users/zed'), { circles: arrayUnion({ id: 'c2', name: 'Zed home' }), circleIds: arrayUnion('c2'), circleIdsChange: 'c2' }, { merge: true }),
    )
    // Mom joins it too, on top of her existing list.
    await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'circles/c2/members/mom'), { name: 'Mom', role: 'friend' }))
    await assertSucceeds(setDoc(doc(db('mom'), 'users/mom'), { circleIds: arrayUnion('c2'), circleIdsChange: 'c2' }, { merge: true }))
  })
  test('an account from before the list can start it once', async () => {
    await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'users/dad'), { name: 'Dad' }))
    await assertSucceeds(setDoc(doc(db('dad'), 'users/dad'), { circleIds: ['c1'] }, { merge: true }))
  })
})

describe('chore notes in the Inbox', () => {
  const note = (fromUid: string, fromName: string, kind = 'choreAdded') => ({
    kind, circleId: 'c1', circleName: 'Jain family', fromUid, fromName, note: 'Dishes', choreId: 'open', amountCents: 200,
    read: false, createdAt: serverTimestamp(),
  })
  test('someone in the circle tells the others about a chore, as themselves; outsiders can’t', async () => {
    await assertSucceeds(setDoc(doc(db('mom'), 'users/sam/inbox/c1'), note('mom', 'Mom')))
    await assertSucceeds(setDoc(doc(db('sam'), 'users/dad/inbox/c2'), note('sam', 'Sam', 'choreRequest')))
    await assertFails(setDoc(doc(db('dad'), 'users/sam/inbox/c3'), note('dad', 'Mom')))
    await assertFails(setDoc(doc(db('eve'), 'users/sam/inbox/c4'), note('eve', 'Eve')))
  })
  test('whoever asked can take their request note back out (only theirs, by its set name), and do it themself', async () => {
    const req = { ...note('sam', 'Sam', 'choreRequest'), choreId: 'askDad' }
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users/dad/inbox/request_askDad'), req)
      await setDoc(doc(context.firestore(), 'users/dad/inbox/other'), req)
      await setDoc(doc(context.firestore(), 'users/dad/inbox/request_open'), { ...note('mom', 'Mom'), choreId: 'open' })
    })
    await assertFails(getDoc(doc(db('sam'), 'users/dad/inbox/request_askDad'))) // can't see whether it was read
    await assertFails(deleteDoc(doc(db('mom'), 'users/dad/inbox/request_askDad'))) // not hers
    await assertFails(deleteDoc(doc(db('sam'), 'users/dad/inbox/other'))) // not its set name
    await assertFails(deleteDoc(doc(db('mom'), 'users/dad/inbox/request_open'))) // not a request
    await assertSucceeds(deleteDoc(doc(db('sam'), 'users/dad/inbox/request_askDad')))
    await assertFails(updateDoc(doc(db('mom'), chorePath('askDad')), { status: 'claimed', claimedBy: 'mom' }))
    await assertSucceeds(updateDoc(doc(db('sam'), chorePath('askDad')), { status: 'claimed', claimedBy: 'sam', claimedAt: '2026-12-07T10:00:00Z' }))
  })
  test('claiming from the Inbox follows the chore rules: only for yourself', async () => {
    const { claimChore } = await import('../src/chores.ts')
    await assertSucceeds(
      setDoc(doc(db('sam'), chorePath('open')), claimChore({ ...baseChore, id: 'open', status: 'open' } as never, 'sam')),
    )
  })
})

describe('switching "needs a check"', () => {
  test('a grown-up can switch it while a chore is open or being done; a kid can’t, and nothing else changes with it', async () => {
    await assertSucceeds(updateDoc(doc(db('dad'), chorePath('samClaimed')), { needsCheck: false }))
    await assertFails(updateDoc(doc(db('sam'), chorePath('samClaimed')), { needsCheck: false }))
    await assertFails(updateDoc(doc(db('dad'), chorePath('samWaiting')), { needsCheck: false })) // already waiting
    await assertFails(updateDoc(doc(db('dad'), chorePath('open')), { needsCheck: false, incentiveCents: 9999 }))
  })
})

describe('fixing someone’s role', () => {
  test('only whoever made the circle can change someone else’s role, and only that', async () => {
    await assertSucceeds(updateDoc(doc(db('mom'), 'circles/c1/members/dad'), { role: 'kid', roleName: null }))
    await assertFails(updateDoc(doc(db('dad'), 'circles/c1/members/sam'), { role: 'parent' })) // not the maker
    await assertFails(updateDoc(doc(db('mom'), 'circles/c1/members/sam'), { role: 'boss' }))
    await assertFails(updateDoc(doc(db('mom'), 'circles/c1/members/sam'), { role: 'parent', name: 'Samuel' }))
  })
})

describe('sharing your own page, and a parent letting a younger kid hide their day log', () => {
  const entry = (id: string, privacyCategory: string) => ({ id, privacyCategory })
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      const admin = context.firestore()
      await setDoc(doc(admin, 'users/dad'), { circleIds: ['c1'] })
      await setDoc(doc(admin, 'users/dad/entries/d1'), entry('d1', 'dayLog'))
      await setDoc(doc(admin, 'users/dad/entries/s1'), entry('s1', 'spending'))
      await setDoc(doc(admin, 'users/sam'), { circleIds: ['c1'], privacy: { dayLog: true } })
      await setDoc(doc(admin, 'users/sam/entries/d1'), entry('d1', 'dayLog'))
    })
  })
  test('nothing of a grown-up’s page is shared until they choose; then only what they chose, only with their circles', async () => {
    await assertFails(getDoc(doc(db('mom'), 'users/dad/entries/d1')))
    await assertSucceeds(setDoc(doc(db('dad'), 'users/dad/sharing/page'), { dayLog: true, spending: false, loans: false, balance: false }))
    await assertSucceeds(getDoc(doc(db('mom'), 'users/dad/entries/d1')))
    await assertSucceeds(getDoc(doc(db('sam'), 'users/dad/entries/d1'))) // a kid in the family too
    await assertFails(getDoc(doc(db('mom'), 'users/dad/entries/s1')))
    await assertFails(getDoc(doc(db('eve'), 'users/dad/entries/d1'))) // not in his circles
    await assertFails(getDoc(doc(db('eve'), 'users/dad/sharing/page')))
    await assertFails(setDoc(doc(db('mom'), 'users/dad/sharing/page'), { spending: true })) // only Dad decides
  })
  test('a 10-year-old can hide their day log only once a grown-up allows it; a kid can’t allow it themselves', async () => {
    await assertSucceeds(getDoc(doc(db('mom'), 'users/sam/entries/d1'))) // 10: hiding doesn't count yet
    await assertFails(updateDoc(doc(db('sam'), 'circles/c1/members/sam'), { privacyGranted: true }))
    await assertSucceeds(updateDoc(doc(db('dad'), 'circles/c1/members/sam'), { privacyGranted: true }))
    await assertFails(getDoc(doc(db('mom'), 'users/sam/entries/d1')))
  })
})

describe('nobody under 18 can make themselves a grown-up', () => {
  test('a 14-year-old sibling can’t change their own age; a grown-up can', async () => {
    const year = new Date().getFullYear()
    await env.withSecurityRulesDisabled((context) =>
      setDoc(doc(context.firestore(), 'circles/c1/members/tia'), { name: 'Tia', role: 'sibling', birthYear: year - 14 }),
    )
    await assertFails(updateDoc(doc(db('tia'), 'circles/c1/members/tia'), { birthYear: year - 30 }))
    await assertSucceeds(updateDoc(doc(db('tia'), 'circles/c1/members/tia'), { name: 'Tia J' })) // her name is still hers
    await assertSucceeds(updateDoc(doc(db('mom'), 'circles/c1/members/tia'), { birthYear: year - 15 }))
  })
})

describe('the admin page: only Ashvika’s verified account reads the user list', () => {
  const line = (name: string, email: string | null) => ({ name, email, circleCount: 1, lastSeenAt: serverTimestamp(), joinedAt: serverTimestamp() })
  const ashvika = () => dbWithEmail('ash', 'admin@x.com', true)
  // The admins list is filled in from the Firebase console, never by the app.
  beforeEach(() => env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'admins/ash'), { note: 'me' })))

  test('each person writes their own line; only the admin can read the whole list', async () => {
    await assertSucceeds(setDoc(doc(dbWithEmail('eve', 'eve@x.com', true), 'directory/eve'), line('Eve', 'eve@x.com')))
    await assertSucceeds(getDocs(collection(ashvika(), 'directory')))
    await assertSucceeds(getDoc(doc(ashvika(), 'directory/eve')))
    await assertFails(getDocs(collection(dbWithEmail('eve', 'eve@x.com', true), 'directory')))
    await assertFails(getDocs(collection(db('mom'), 'directory')))
    await assertFails(getDoc(doc(db('mom'), 'directory/eve'))) // not someone else's line either
  })

  test('the admin account without a verified email gets nothing; nor does another account with the same email', async () => {
    await assertFails(getDocs(collection(dbWithEmail('ash', 'admin@x.com', false), 'directory')))
    await assertFails(getDocs(collection(dbWithEmail('fake', 'admin@x.com', true), 'directory')))
  })

  test('the admins list: I can ask only about myself, and nobody can add, change or remove anyone', async () => {
    const eve = dbWithEmail('eve', 'eve@x.com', true)
    await assertSucceeds(getDoc(doc(ashvika(), 'admins/ash')))
    await assertSucceeds(getDoc(doc(eve, 'admins/eve'))) // allowed to ask; the answer is no
    await assertFails(getDoc(doc(eve, 'admins/ash')))
    await assertFails(getDocs(collection(eve, 'admins')))
    await assertFails(setDoc(doc(eve, 'admins/eve'), { note: 'me too' }))
    await assertFails(setDoc(doc(ashvika(), 'admins/eve'), { note: 'even the admin adds people only in the console' }))
    await assertFails(deleteDoc(doc(ashvika(), 'admins/ash')))
  })

  test('nobody can make themselves admin, or write another person’s line, or fake their email or dates', async () => {
    const eve = dbWithEmail('eve', 'eve@x.com', true)
    await assertFails(setDoc(doc(eve, 'directory/eve'), { ...line('Eve', 'eve@x.com'), admin: true }))
    await assertFails(setDoc(doc(eve, 'directory/eve'), { ...line('Eve', 'eve@x.com'), role: 'admin' }))
    await assertFails(setDoc(doc(eve, 'directory/mom'), line('Mom', 'eve@x.com')))
    await assertFails(setDoc(doc(eve, 'directory/eve'), line('Eve', 'admin@x.com')))
    await assertFails(setDoc(doc(eve, 'directory/eve'), { ...line('Eve', 'eve@x.com'), joinedAt: new Date('2020-01-01') }))
    await assertSucceeds(setDoc(doc(eve, 'directory/eve'), line('Eve', 'eve@x.com')))
    await assertFails(deleteDoc(doc(eve, 'directory/eve')))
  })

  test('changing the address bar can’t open someone else’s data: every read is checked against who is signed in', async () => {
    await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'users/mom/entries/e1'), { text: 'private', privacyCategory: 'dayLog' }))
    await assertFails(getDoc(doc(db('eve'), 'users/mom/entries/e1')))
    await assertFails(getDoc(doc(db('eve'), 'users/mom')))
    await assertFails(setDoc(doc(db('eve'), 'users/mom/entries/e2'), { text: 'written by Eve' }))
    await assertFails(getDocs(collection(db('eve'), 'invites'))) // invite codes can't be listed, only looked up one at a time
  })
})

describe('safety check (Dec 10): gaps someone could use from the developer tools', () => {
  const joining = { name: 'Eve', role: 'friend', inviteCode: 'AB34KQ' }
  const usedUp = { usedBy: 'eve', usedByName: 'Eve', answer: 'accepted', usedAt: serverTimestamp() }
  beforeEach(() =>
    env.withSecurityRulesDisabled((context) =>
      setDoc(doc(context.firestore(), 'invites/AB34KQ'), { suggestedRole: 'friend' }, { merge: true }), // as real invites have
    ),
  )
  test('joining with an invite marks it used in the same save, so the code can’t be passed on', async () => {
    const eve = db('eve')
    await assertFails(setDoc(doc(eve, 'circles/c1/members/eve'), joining)) // joining without using it up
    const batch = writeBatch(eve)
    batch.set(doc(eve, 'circles/c1/members/eve'), joining)
    batch.update(doc(eve, 'invites/AB34KQ'), usedUp)
    await assertSucceeds(batch.commit())
  })
  test('nobody joins already allowed to hide their day log', async () => {
    const eve = db('eve')
    const batch = writeBatch(eve)
    batch.set(doc(eve, 'circles/c1/members/eve'), { ...joining, privacyGranted: true })
    batch.update(doc(eve, 'invites/AB34KQ'), usedUp)
    await assertFails(batch.commit())
  })
  test('an Inbox note can’t carry a made-up long circle name or answer', async () => {
    const note = {
      kind: 'moneyAsk', circleId: 'c1', circleName: 'Jain family', fromUid: 'dad', fromName: 'Dad', amountCents: 2000,
      note: 'groceries', read: false, createdAt: serverTimestamp(),
    }
    await assertSucceeds(setDoc(doc(db('dad'), 'users/mom/inbox/s1'), note))
    await assertFails(setDoc(doc(db('dad'), 'users/mom/inbox/s2'), { ...note, circleName: 'x'.repeat(61) }))
    await assertFails(setDoc(doc(db('dad'), 'users/mom/inbox/s3'), { ...note, answer: 'Click here to verify your bank' }))
  })
  test('a new circle needs a name of 1 to 40 characters', async () => {
    await assertSucceeds(setDoc(doc(db('eve'), 'circles/e1'), { name: 'Roommates', createdBy: 'eve' }))
    await assertFails(setDoc(doc(db('eve'), 'circles/e2'), { name: 'x'.repeat(41), createdBy: 'eve' }))
    await assertFails(setDoc(doc(db('eve'), 'circles/e3'), { createdBy: 'eve' }))
  })
})
