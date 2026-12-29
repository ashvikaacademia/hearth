// A circle's shared money book (optional, turned on by whoever made the circle): group money
// such as rent and groceries. Splitting is something you tick, never the default, because
// "sometimes people don't want to ask for money". Nothing here touches the screen.

import { MAX_AMOUNT_CENTS, MAX_TEXT_LENGTH, localDateKey } from './entries.ts'
import { isValidDateKey } from './recurring.ts'

export interface SharedEntry {
  id: string
  kind: 'expense' | 'payback'
  amountCents: number
  note: string
  paidBy: string // member id: who paid (an expense), or who paid someone back (a payback)
  /** An expense: who it's split between (the payer included). Empty = not split, just noted. */
  splitWith: string[]
  /** A payback: who was paid back. */
  to: string | null
  date: string // YYYY-MM-DD
  createdAt: string
}

export function createSharedExpense(amountCents: number, note: string, paidBy: string, splitWith: string[], now: Date): SharedEntry {
  return {
    id: crypto.randomUUID(),
    kind: 'expense',
    amountCents,
    note: note.trim().slice(0, MAX_TEXT_LENGTH),
    paidBy,
    splitWith: splitWith.length > 1 ? splitWith : [], // splitting with only yourself isn't a split
    to: null,
    date: localDateKey(now),
    createdAt: now.toISOString(),
  }
}

export function createPayback(amountCents: number, from: string, to: string, now = new Date()): SharedEntry {
  return {
    id: crypto.randomUUID(),
    kind: 'payback',
    amountCents,
    note: '',
    paidBy: from,
    splitWith: [],
    to,
    date: localDateKey(now),
    createdAt: now.toISOString(),
  }
}

/**
 * Each person's share of a split expense, in whole cents. Shares are equal; any leftover cent
 * stays with whoever paid ($10 between 3: the others owe $3.33 each).
 */
export function sharesOf(entry: SharedEntry): Map<string, number> {
  const shares = new Map<string, number>()
  if (entry.kind !== 'expense' || entry.splitWith.length < 2) return shares
  const share = Math.floor(entry.amountCents / entry.splitWith.length)
  for (const person of entry.splitWith) if (person !== entry.paidBy) shares.set(person, share)
  return shares
}

export interface SharedDebt {
  from: string // owes
  to: string // is owed
  cents: number
}

/** Who owes whom in the circle, after splits and paybacks: one line per pair, netted out. */
export function sharedDebts(entries: SharedEntry[]): SharedDebt[] {
  const net = new Map<string, number>() // "a→b" = how much a owes b (can go negative)
  const add = (from: string, to: string, cents: number) => {
    const [a, b, sign] = from < to ? [from, to, 1] : [to, from, -1]
    net.set(`${a}→${b}`, (net.get(`${a}→${b}`) ?? 0) + sign * cents)
  }
  for (const entry of entries) {
    if (entry.kind === 'payback' && entry.to !== null) add(entry.to, entry.paidBy, entry.amountCents)
    for (const [person, cents] of sharesOf(entry)) add(person, entry.paidBy, cents)
  }
  const debts: SharedDebt[] = []
  for (const [pair, cents] of net) {
    const [a, b] = pair.split('→')
    if (cents > 0) debts.push({ from: a, to: b, cents })
    if (cents < 0) debts.push({ from: b, to: a, cents: -cents })
  }
  return debts
}

/** A shared entry read back from the database, or null if it isn't one. */
export function parseSharedEntry(value: unknown): SharedEntry | null {
  if (typeof value !== 'object' || value === null) return null
  const e = value as Record<string, unknown>
  if (
    typeof e.id !== 'string' ||
    (e.kind !== 'expense' && e.kind !== 'payback') ||
    !Number.isInteger(e.amountCents) ||
    (e.amountCents as number) <= 0 ||
    (e.amountCents as number) > MAX_AMOUNT_CENTS ||
    typeof e.note !== 'string' ||
    typeof e.paidBy !== 'string' ||
    !Array.isArray(e.splitWith) ||
    !e.splitWith.every((person) => typeof person === 'string') ||
    !(e.to === null || typeof e.to === 'string') ||
    typeof e.date !== 'string' ||
    !isValidDateKey(e.date) ||
    typeof e.createdAt !== 'string'
  ) {
    return null
  }
  return e as unknown as SharedEntry
}
