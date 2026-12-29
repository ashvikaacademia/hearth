// Allowance: a repeating amount from a grown-up to someone in the circle (usually a kid), e.g.
// "$5 every week from Mom". Kept in the circle; each person's own Hearth adds its own side to
// its own money book: money out for the one who gives it, money in for the one who gets it.
// Each payday's entry has an id made from the allowance and the date, so running this twice,
// on two devices, or in two tabs can never add a payday twice.

import { MAX_AMOUNT_CENTS, type MoneyEntry, type PaymentMode, PAYMENT_MODES } from './entries.ts'
import { REPEAT_UNITS, type RepeatUnit, isValidDateKey, occurrenceDate, parseDateKey } from './recurring.ts'

export interface Allowance {
  id: string
  from: string // member id of who gives it
  to: string // member id of who gets it
  amountCents: number
  every: number
  unit: RepeatUnit
  startDate: string // YYYY-MM-DD, the first payday
  paymentMode: PaymentMode
  createdAt: string
}

const MAX_CATCH_UP = 400 // never add more than this many paydays at once

export const allowanceEntryId = (allowance: Allowance, date: string) => `allow_${allowance.id}_${date}`

/** Paydays from the start up to and including today. */
export function paydaysThrough(allowance: Allowance, todayKey: string): string[] {
  const days: string[] = []
  for (let n = 0; n < MAX_CATCH_UP; n++) {
    const date = occurrenceDate(allowance, n)
    if (date > todayKey) break
    days.push(date)
  }
  return days
}

/**
 * The entries my own book is missing for the allowances I give or get: one per payday so far.
 * `nameOf` turns a member id into a name for the note ("Allowance to Sam").
 */
export function missingAllowanceEntries(
  allowances: Allowance[],
  me: string,
  existingIds: Set<string>,
  todayKey: string,
  nameOf: (id: string) => string,
): MoneyEntry[] {
  const missing: MoneyEntry[] = []
  for (const allowance of allowances) {
    const giving = allowance.from === me
    if (!giving && allowance.to !== me) continue
    for (const date of paydaysThrough(allowance, todayKey)) {
      const id = allowanceEntryId(allowance, date)
      if (existingIds.has(id)) continue
      missing.push({
        id,
        kind: 'money',
        date,
        createdAt: parseDateKey(date).toISOString(), // start of that day, like other repeating entries
        amountCents: allowance.amountCents,
        direction: giving ? 'out' : 'in',
        paymentMode: allowance.paymentMode,
        note: giving ? `Allowance to ${nameOf(allowance.to)}` : `Allowance from ${nameOf(allowance.from)}`,
      })
    }
  }
  return missing
}

/** An allowance read back from the database, or null if it isn't one. */
export function parseAllowance(value: unknown): Allowance | null {
  if (typeof value !== 'object' || value === null) return null
  const a = value as Record<string, unknown>
  if (
    typeof a.id !== 'string' ||
    typeof a.from !== 'string' ||
    typeof a.to !== 'string' ||
    !Number.isInteger(a.amountCents) ||
    (a.amountCents as number) <= 0 ||
    (a.amountCents as number) > MAX_AMOUNT_CENTS ||
    !Number.isInteger(a.every) ||
    (a.every as number) < 1 ||
    !REPEAT_UNITS.includes(a.unit as RepeatUnit) ||
    typeof a.startDate !== 'string' ||
    !isValidDateKey(a.startDate) ||
    !PAYMENT_MODES.includes(a.paymentMode as PaymentMode) ||
    typeof a.createdAt !== 'string'
  ) {
    return null
  }
  return a as unknown as Allowance
}
