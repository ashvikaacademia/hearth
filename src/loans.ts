// Loans: who owes whom. Every loan event is a money entry with `loan` set,
// so the Balance and History include it automatically. This file adds them up per person.

import { type Entry, type LoanAction } from './entries.ts'

// How each action reads on screen, e.g. "Lent to Jake".
export const LOAN_ACTION_LABELS: Record<LoanAction, { choice: string; withPerson: (person: string) => string }> = {
  lent: { choice: 'I lent them', withPerson: (person) => `Lent to ${person}` },
  borrowed: { choice: 'I borrowed from them', withPerson: (person) => `Borrowed from ${person}` },
  gotBack: { choice: 'They paid me back', withPerson: (person) => `${person} paid me back` },
  paidBack: { choice: 'I paid them back', withPerson: (person) => `Paid back ${person}` },
}

export interface PersonBalance {
  person: string // as first typed
  gaveCents: number // everything I handed them: lent + paid back
  gotCents: number // everything they handed me: borrowed + got back
  netCents: number // gave − got; positive = they owe me, negative = I owe them
}

// Names match without caring about case or extra spaces: "jake " is "Jake".
export function personKey(person: string): string {
  return person.trim().toLowerCase()
}

/** One row per person, biggest amount owed (either way) first. */
export function balancesByPerson(entries: Entry[]): PersonBalance[] {
  const byPerson = new Map<string, PersonBalance>()
  for (const entry of entries) {
    if (entry.kind !== 'money' || entry.loan === undefined) continue
    const key = personKey(entry.loan.person)
    const row = byPerson.get(key) ?? { person: entry.loan.person.trim(), gaveCents: 0, gotCents: 0, netCents: 0 }
    if (entry.direction === 'out') row.gaveCents += entry.amountCents
    else row.gotCents += entry.amountCents
    row.netCents = row.gaveCents - row.gotCents
    byPerson.set(key, row)
  }
  return [...byPerson.values()].sort((a, b) => Math.abs(b.netCents) - Math.abs(a.netCents))
}

// The action that would settle what's left: if they owe me, they pay me back, and vice versa.
export function settlingAction(netCents: number): LoanAction {
  return netCents > 0 ? 'gotBack' : 'paidBack'
}
