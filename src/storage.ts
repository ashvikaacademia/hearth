// The saving layer: keeps everything in the browser's localStorage, a small
// key-value store that survives reloads but stays on this one browser.
// Each person in the circle has their own entries and repeating rules; chores are shared.

import { type Chore, type RepeatingChore, parseSavedChore, parseSavedRepeatingChore } from './chores.ts'
import { type Entry, parseSavedEntry } from './entries.ts'
import { DEFAULT_MEMBERS, type Member, OWNER_ID, parseSavedMember } from './members.ts'
import { type RecurringRule, parseSavedRule } from './recurring.ts'

// Where things are kept: the browser's localStorage, or, in the "Try it" demo, a plain list in
// memory that is gone on reload, so the demo never saves anything or leaks into a real account.
type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>
let memoryStore: KeyValueStore | null = null
const store = (): KeyValueStore => memoryStore ?? localStorage

export const demoInMemory = (): boolean => memoryStore !== null

/** For the demo: keep everything in memory from now until the page reloads. */
export function keepDemoInMemory() {
  if (memoryStore !== null) return
  const items = new Map<string, string>()
  memoryStore = { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value) }
}

const MEMBERS_KEY = 'hearth.members.v1'
const CHORES_KEY = 'hearth.chores.v1'
const CHORE_REPEATS_KEY = 'hearth.choreRepeats.v1'
const SIGNED_IN_KEY = 'hearth.signedInAs.v1'

// The owner keeps the original keys, so data saved before the circle existed is still theirs.
function personalKey(base: string, memberId: string): string {
  return memberId === OWNER_ID ? base : `${base}.${memberId}`
}

/** Reads a saved list, keeping only the items `parse` accepts. */
function loadList<T>(key: string, parse: (value: unknown) => T | null): T[] {
  try {
    const saved = store().getItem(key)
    if (saved === null) return [] // first visit: nothing saved yet
    const parsed: unknown = JSON.parse(saved) // text → JavaScript objects
    if (!Array.isArray(parsed)) return []
    return parsed.map(parse).filter((item) => item !== null)
  } catch {
    return [] // storage blocked or data unreadable: start empty instead of crashing
  }
}

/** Returns false when the browser refuses to save (private window, full storage). */
function saveValue(key: string, value: unknown): boolean {
  try {
    store().setItem(key, JSON.stringify(value)) // objects → text
    return true
  } catch {
    return false
  }
}

export const loadEntries = (memberId: string): Entry[] =>
  loadList(personalKey('hearth.entries.v1', memberId), parseSavedEntry)
export const saveEntries = (memberId: string, entries: Entry[]): boolean =>
  saveValue(personalKey('hearth.entries.v1', memberId), entries)
export const loadRules = (memberId: string): RecurringRule[] =>
  loadList(personalKey('hearth.rules.v1', memberId), parseSavedRule)
export const saveRules = (memberId: string, rules: RecurringRule[]): boolean =>
  saveValue(personalKey('hearth.rules.v1', memberId), rules)

export function loadMembers(): Member[] {
  const members = loadList(MEMBERS_KEY, parseSavedMember)
  return members.some((member) => member.id === OWNER_ID) ? members : [...DEFAULT_MEMBERS, ...members]
}
export const saveMembers = (members: Member[]): boolean => saveValue(MEMBERS_KEY, members)
export const loadChores = (): Chore[] => loadList(CHORES_KEY, parseSavedChore)
export const saveChores = (chores: Chore[]): boolean => saveValue(CHORES_KEY, chores)
export const loadChoreRepeats = (): RepeatingChore[] => loadList(CHORE_REPEATS_KEY, parseSavedRepeatingChore)
export const saveChoreRepeats = (repeats: RepeatingChore[]): boolean => saveValue(CHORE_REPEATS_KEY, repeats)

export function loadSignedInAs(): string {
  try {
    return store().getItem(SIGNED_IN_KEY) ?? OWNER_ID
  } catch {
    return OWNER_ID
  }
}
export const saveSignedInAs = (memberId: string): boolean => {
  try {
    store().setItem(SIGNED_IN_KEY, memberId)
    return true
  } catch {
    return false
  }
}
