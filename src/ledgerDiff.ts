// Works out what changed between two versions of a ledger, so only those
// documents are written to the database instead of everything every time.

import type { Entry } from './entries.ts'
import type { Ledger } from './ledger.ts'
import type { RecurringRule } from './recurring.ts'

export interface LedgerChanges {
  putEntries: Entry[] // new or changed
  deleteEntryIds: string[]
  putRules: RecurringRule[]
  deleteRuleIds: string[]
}

/** What to write and what to delete to turn `before` into `after`, matching items by id. */
export function diffById<T extends { id: string }>(before: T[], after: T[]): { put: T[]; deleteIds: string[] } {
  const beforeById = new Map(before.map((item) => [item.id, JSON.stringify(item)]))
  const afterIds = new Set(after.map((item) => item.id))
  return {
    put: after.filter((item) => beforeById.get(item.id) !== JSON.stringify(item)), // new, or different
    deleteIds: before.filter((item) => !afterIds.has(item.id)).map((item) => item.id),
  }
}

export function diffLedger(before: Ledger, after: Ledger): LedgerChanges {
  const entries = diffById(before.entries, after.entries)
  const rules = diffById(before.rules, after.rules)
  return { putEntries: entries.put, deleteEntryIds: entries.deleteIds, putRules: rules.put, deleteRuleIds: rules.deleteIds }
}

export function hasChanges(changes: LedgerChanges): boolean {
  return Object.values(changes).some((list) => list.length > 0)
}
