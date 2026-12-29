// Reads and writes one person's ledger in the Firebase database:
//   users/{uid}/entries/{entryId}   and   users/{uid}/rules/{ruleId}
// The database rules (firestore.rules) let a signed-in person reach their own, and a grown-up in a
// kid's circle read the parts of the kid's page the kid didn't hide (as far as their age allows).

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import type { Entry } from './entries.ts'
import { parseSavedEntry } from './entries.ts'
import { db } from './firebase.ts'
import type { Ledger } from './ledger.ts'
import { type LedgerChanges, diffLedger, hasChanges } from './ledgerDiff.ts'
import { OWNER_ID } from './members.ts'
import {
  NOTHING_SHARED,
  PRIVACY_PARTS,
  type PrivacyPart,
  type Sharing,
  parsePrivacy,
  parseSharing,
  visibleParts,
} from './privacy.ts'
import { parseSavedRule } from './recurring.ts'
import { loadEntries, loadRules } from './storage.ts'

/** Which privacy category an entry falls in. Saved with it, so later rules can share by category. */
export function privacyCategory(entry: Entry): 'dayLog' | 'spending' | 'loans' {
  if (entry.kind === 'activity') return 'dayLog'
  return entry.loan ? 'loans' : 'spending'
}

const MAX_WRITES_PER_BATCH = 450 // the database allows 500; this leaves room

/** Writes only what changed, in batches, so a big change is still all-or-nothing per batch. */
export async function writeLedgerChanges(uid: string, changes: LedgerChanges): Promise<void> {
  const writes: ((batch: ReturnType<typeof writeBatch>) => void)[] = [
    ...changes.putEntries.map((entry) => (batch: ReturnType<typeof writeBatch>) =>
      batch.set(doc(db, 'users', uid, 'entries', entry.id), { ...entry, privacyCategory: privacyCategory(entry) }),
    ),
    ...changes.deleteEntryIds.map((id) => (batch: ReturnType<typeof writeBatch>) =>
      batch.delete(doc(db, 'users', uid, 'entries', id)),
    ),
    ...changes.putRules.map((rule) => (batch: ReturnType<typeof writeBatch>) =>
      batch.set(doc(db, 'users', uid, 'rules', rule.id), rule),
    ),
    ...changes.deleteRuleIds.map((id) => (batch: ReturnType<typeof writeBatch>) =>
      batch.delete(doc(db, 'users', uid, 'rules', id)),
    ),
  ]
  for (let start = 0; start < writes.length; start += MAX_WRITES_PER_BATCH) {
    const batch = writeBatch(db)
    writes.slice(start, start + MAX_WRITES_PER_BATCH).forEach((write) => write(batch))
    await batch.commit()
  }
}

export function saveLedgerToCloud(uid: string, before: Ledger, after: Ledger): Promise<void> {
  const changes = diffLedger(before, after)
  return hasChanges(changes) ? writeLedgerChanges(uid, changes) : Promise.resolve()
}

// Remembers which account this browser's old data was copied into, so a second person
// signing in on the same computer doesn't get it too.
const COPIED_TO_KEY = 'hearth.localDataCopiedTo.v1'

/**
 * The first time anyone signs in on this browser, copies the entries saved here before
 * accounts existed into their account. Runs once per browser.
 */
export async function copyLocalLedgerOnce(uid: string): Promise<void> {
  let alreadyCopied = false
  try {
    alreadyCopied = localStorage.getItem(COPIED_TO_KEY) !== null
  } catch {
    return // storage blocked: nothing local to copy
  }
  if (alreadyCopied) return

  const localLedger: Ledger = { entries: loadEntries(OWNER_ID), rules: loadRules(OWNER_ID) }
  const profile = doc(db, 'users', uid)
  const hasCloudData = (await getDoc(profile)).exists()
  if (!hasCloudData && (localLedger.entries.length > 0 || localLedger.rules.length > 0)) {
    await writeLedgerChanges(uid, diffLedger({ entries: [], rules: [] }, localLedger))
  }
  await setDoc(profile, { createdAt: serverTimestamp() }, { merge: true })
  localStorage.setItem(COPIED_TO_KEY, uid)
}

/** Calls onChange with the latest ledger whenever entries or rules change, on any device. */
export function subscribeToLedger(
  uid: string,
  onChange: (ledger: Ledger) => void,
  onError: () => void,
): () => void {
  let entries: Entry[] | null = null
  let rules: Ledger['rules'] | null = null
  const report = () => {
    if (entries !== null && rules !== null) onChange({ entries, rules })
  }
  const stopEntries = onSnapshot(
    collection(db, 'users', uid, 'entries'),
    (snapshot) => {
      entries = snapshot.docs.map((d) => parseSavedEntry(d.data())).filter((e) => e !== null)
      report()
    },
    onError,
  )
  const stopRules = onSnapshot(
    collection(db, 'users', uid, 'rules'),
    (snapshot) => {
      rules = snapshot.docs.map((d) => parseSavedRule(d.data())).filter((r) => r !== null)
      report()
    },
    onError,
  )
  return () => {
    stopEntries()
    stopRules()
  }
}

/** What a grown-up sees on a kid's page: the parts the kid didn't hide (as far as their age allows). */
export type MemberPageData =
  | { state: 'loading' }
  | { state: 'failed' }
  | { state: 'ready'; ledger: Ledger; hidden: PrivacyPart[]; balanceCents: number | null }

// Listens to just these parts of someone's entries (one query per part, as the rules expect),
// plus their repeating money if spending is visible. Returns a function that stops listening.
function watchParts(
  uid: string,
  visible: PrivacyPart[],
  onReady: (ledger: Ledger) => void,
  onFail: () => void,
): () => void {
  const byPart = new Map<string, Entry[]>()
  let rules: Ledger['rules'] = []
  let waiting = visible.length + (visible.includes('spending') ? 1 : 0)
  const report = () => {
    if (waiting === 0) onReady({ entries: [...byPart.values()].flat(), rules })
  }
  if (waiting === 0) report()
  const stops = visible.map((part) => {
    let first = true
    return onSnapshot(
      query(collection(db, 'users', uid, 'entries'), where('privacyCategory', '==', part)),
      (snapshot) => {
        byPart.set(part, snapshot.docs.map((d) => parseSavedEntry(d.data())).filter((e) => e !== null))
        if (first) waiting--
        first = false
        report()
      },
      onFail,
    )
  })
  if (visible.includes('spending')) {
    let first = true
    stops.push(
      onSnapshot(
        collection(db, 'users', uid, 'rules'),
        (snapshot) => {
          rules = snapshot.docs.map((d) => parseSavedRule(d.data())).filter((r) => r !== null)
          if (first) waiting--
          first = false
          report()
        },
        onFail,
      ),
    )
  }
  return () => stops.forEach((stop) => stop())
}

/**
 * Watches someone's page: a kid's (what they didn't hide, as far as their age allows) or anyone
 * else's (only what they chose to share). Reads their choices first, then asks only for those
 * parts. A plain function, so it stays the same between renders. Returns a function that stops.
 */
export function watchPage(
  uid: string,
  kid: boolean,
  age: number | null,
  granted: boolean,
  onChange: (page: MemberPageData) => void,
): () => void {
  onChange({ state: 'loading' })
  let stopParts = () => {}
  const failed = () => onChange({ state: 'failed' })
  // A kid's choices live on their account; anyone else's on users/{uid}/sharing/page.
  const source = kid ? doc(db, 'users', uid) : doc(db, 'users', uid, 'sharing', 'page')
  const stopSource = onSnapshot(
    source,
    (snapshot) => {
      const data = snapshot.data() ?? {}
      let visible: PrivacyPart[]
      let balanceCents: number | null
      if (kid) {
        visible = visibleParts(parsePrivacy(data.privacy), age, granted)
        balanceCents = Number.isInteger(data.balanceCents) ? (data.balanceCents as number) : null
      } else {
        const sharing = parseSharing(data)
        visible = PRIVACY_PARTS.filter((part) => sharing[part])
        balanceCents = sharing.balance && Number.isInteger(data.balanceCents) ? (data.balanceCents as number) : null
      }
      const hidden = PRIVACY_PARTS.filter((part) => !visible.includes(part))
      stopParts()
      stopParts = watchParts(uid, visible, (ledger) => onChange({ state: 'ready', ledger, hidden, balanceCents }), failed)
    },
    failed,
  )
  return () => {
    stopSource()
    stopParts()
  }
}

/** What I share with my circles; my balance goes with it only if I share it. */
export function saveSharing(uid: string, sharing: Sharing, balanceCents: number | null): Promise<void> {
  return setDoc(doc(db, 'users', uid, 'sharing', 'page'), {
    ...sharing,
    balanceCents: sharing.balance ? balanceCents : null,
  })
}

/** My shared page settings, live (to show and keep my shared balance up to date). */
export function subscribeToSharing(uid: string, onChange: (sharing: Sharing, balanceCents: number | null) => void) {
  return onSnapshot(
    doc(db, 'users', uid, 'sharing', 'page'),
    (snapshot) => {
      const data = snapshot.data() ?? {}
      onChange(parseSharing(data), Number.isInteger(data.balanceCents) ? (data.balanceCents as number) : null)
    },
    () => onChange(NOTHING_SHARED, null),
  )
}

/** Keeps my total balance on my account, so a grown-up still sees it if I hide my spending. */
export function saveBalance(uid: string, balanceCents: number): Promise<void> {
  return setDoc(doc(db, 'users', uid), { balanceCents }, { merge: true })
}
