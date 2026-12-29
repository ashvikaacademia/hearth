// The data layer: what an entry is, and the rules for creating, checking and adding them up.
// Nothing here touches the screen.

export const MAX_TEXT_LENGTH = 200
/** The largest single amount Hearth accepts, in cents ($1,000,000). */
export const MAX_AMOUNT_CENTS = 100_000_000

// `as const` makes this a fixed list, so TypeScript knows the only allowed values.
export const PAYMENT_MODES = ['Card', 'Zelle', 'Venmo', 'Cash', 'Other'] as const
export type PaymentMode = (typeof PAYMENT_MODES)[number]

export type MoneyDirection = 'in' | 'out'

export const MAX_PERSON_LENGTH = 60

// The four things that can happen with a loan, and which way the money moves for each.
export const LOAN_ACTIONS = {
  lent: 'out', // I lent them money
  borrowed: 'in', // I borrowed from them
  gotBack: 'in', // they paid me back
  paidBack: 'out', // I paid them back
} as const satisfies Record<string, MoneyDirection>
export type LoanAction = keyof typeof LOAN_ACTIONS

export interface LoanInfo {
  person: string
  action: LoanAction
}

// Fields every entry has, whatever its kind.
interface EntryBase {
  id: string
  /** Local calendar day the entry belongs to, as YYYY-MM-DD. */
  date: string
  /** When the entry was added, as an ISO timestamp. */
  createdAt: string
  /** When it actually happened, if the user picked a time ("met with Jake at 8 PM"). */
  happenedAt?: string
}

/** Something the user did, such as "met with Jake". */
export interface ActivityEntry extends EntryBase {
  kind: 'activity'
  text: string
}

/**
 * Money that came in or went out. Amounts are whole cents, because
 * decimal fractions in floating point do not add up exactly (0.1 + 0.2).
 */
export interface MoneyEntry extends EntryBase {
  kind: 'money'
  amountCents: number
  direction: MoneyDirection
  paymentMode: PaymentMode
  note: string
  /** Set when a repeating rule added this entry, so the screen can label it. */
  ruleId?: string
  /** Set when this money is part of a loan with someone. */
  loan?: LoanInfo
}

// An entry is one or the other; `kind` tells them apart.
export type Entry = ActivityEntry | MoneyEntry

export interface MoneyTotals {
  inCents: number
  outCents: number
}

/**
 * The calendar day in the user's own time zone. `toISOString()` would give the
 * UTC day, which is already "tomorrow" on a US evening.
 */
export function localDateKey(moment: Date): string {
  const year = moment.getFullYear()
  const month = String(moment.getMonth() + 1).padStart(2, '0') // months count from 0
  const day = String(moment.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Today at the time the user picked ("20:00" → today, 8:00 PM), or undefined if they left it empty.
 * Lets someone log "met with Jake" at 10 PM and still say it happened at 8 PM.
 */
export function pickedTime(time: string, now: Date): Date | undefined {
  const match = /^(\d{2}):(\d{2})$/.exec(time)
  if (match === null) return undefined
  const moment = new Date(now)
  moment.setHours(Number(match[1]), Number(match[2]), 0, 0)
  return moment
}

/** When an entry happened: the picked time if there is one, otherwise when it was added. */
export function entryTime(entry: Entry): string {
  return entry.happenedAt ?? entry.createdAt
}

function entryBase(addedAt: Date, happenedAt?: Date, onDate?: string): EntryBase {
  const base: EntryBase = {
    id: crypto.randomUUID(), // a random unique id, so two entries never clash
    // The day it belongs to: when it happened, a day picked on the calendar, or today.
    date: happenedAt ? localDateKey(happenedAt) : (onDate ?? localDateKey(addedAt)),
    createdAt: addedAt.toISOString(),
  }
  if (happenedAt) base.happenedAt = happenedAt.toISOString() // only stored when picked
  return base
}

// Trims spaces and caps the length.
function cleanText(text: string): string {
  return text.trim().slice(0, MAX_TEXT_LENGTH)
}

export function createActivityEntry(text: string, addedAt: Date, happenedAt?: Date, onDate?: string): ActivityEntry {
  return { ...entryBase(addedAt, happenedAt, onDate), kind: 'activity', text: cleanText(text) }
}

export function createMoneyEntry(
  details: Pick<MoneyEntry, 'amountCents' | 'direction' | 'paymentMode' | 'note' | 'loan'>,
  addedAt: Date,
  happenedAt?: Date,
  onDate?: string,
): MoneyEntry {
  const entry: MoneyEntry = {
    ...entryBase(addedAt, happenedAt, onDate),
    kind: 'money',
    ...details,
    note: cleanText(details.note),
  }
  if (details.loan === undefined) delete entry.loan // keep saved entries free of empty fields
  return entry
}

/**
 * Turns what the user typed ("12", "12.5", "$1,250.00") into whole cents.
 * Returns null for anything that is not a positive amount up to the maximum.
 */
export function parseAmountToCents(input: string): number | null {
  const trimmed = input.trim().replace(/^\$/, '')
  // Commas only as thousands separators ("1,250"), so "4,50" isn't read as $450.
  if (trimmed.includes(',') && !/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(trimmed)) return null
  const cleaned = trimmed.replace(/,/g, '')
  // Digits, optionally followed by a dot and one or two digits.
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const [dollars, fraction = ''] = cleaned.split('.')
  const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, '0'))
  return cents > 0 && cents <= MAX_AMOUNT_CENTS ? cents : null
}

// 1250 → "$12.50"
export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

// One day's entries, newest first.
export function entriesForDate(entries: Entry[], date: string): Entry[] {
  return entries
    .filter((entry) => entry.date === date)
    .sort((a, b) => entryTime(b).localeCompare(entryTime(a))) // by when it happened, newest first
}

// Moves a YYYY-MM-DD date by some days: shiftDateKey('2026-10-19', -30) → '2026-09-19'.
export function shiftDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  return localDateKey(new Date(year, month - 1, day + days)) // Date rolls over months and years itself
}

// Splits entries into days, newest day first, each day's entries newest first.
export function groupByDate(entries: Entry[]): { date: string; entries: Entry[] }[] {
  const dates = [...new Set(entries.map((entry) => entry.date))].sort().reverse()
  return dates.map((date) => ({ date, entries: entriesForDate(entries, date) }))
}

// Adds up money in and money out separately; there is no single net figure.
export function moneyTotals(entries: Entry[]): MoneyTotals {
  const totals: MoneyTotals = { inCents: 0, outCents: 0 }
  for (const entry of entries) {
    if (entry.kind !== 'money') continue
    if (entry.direction === 'in') totals.inCents += entry.amountCents
    else totals.outCents += entry.amountCents
  }
  return totals
}

// In minus out. Negative means more went out than came in.
export function netCents(totals: MoneyTotals): number {
  return totals.inCents - totals.outCents
}

// 800 → "+$8.00", -400 → "−$4.00", 0 → "$0.00"
export function formatSignedCents(cents: number): string {
  if (cents === 0) return formatCents(0)
  return `${cents > 0 ? '+' : '−'}${formatCents(Math.abs(cents))}`
}

/** How an entry is named on screen, for example in its Remove button. */
export function entryLabel(entry: Entry): string {
  if (entry.kind === 'activity') return entry.text
  const amount = formatCents(entry.amountCents)
  return entry.note === '' ? amount : `${amount} ${entry.note}`
}

function parseLoanInfo(value: unknown): LoanInfo | null {
  if (!isRecord(value) || typeof value.person !== 'string' || value.person.trim() === '') return null
  if (typeof value.action !== 'string' || !(value.action in LOAN_ACTIONS)) return null
  return { person: value.person, action: value.action as LoanAction }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function hasEntryBase(value: Record<string, unknown>): boolean {
  return (
    typeof value.id === 'string' &&
    typeof value.date === 'string' &&
    typeof value.createdAt === 'string'
  )
}

/**
 * Checks one saved entry and returns it in the current shape, or null if it is
 * malformed. Entries saved before money existed have no `kind`; they are
 * activities.
 */
export function parseSavedEntry(value: unknown): Entry | null {
  if (!isRecord(value) || !hasEntryBase(value)) return null
  const base = { id: value.id, date: value.date, createdAt: value.createdAt } as EntryBase
  if (typeof value.happenedAt === 'string') base.happenedAt = value.happenedAt

  if ((value.kind === 'activity' || value.kind === undefined) && typeof value.text === 'string') {
    return { ...base, kind: 'activity', text: value.text }
  }

  if (
    value.kind === 'money' &&
    Number.isInteger(value.amountCents) &&
    (value.amountCents as number) > 0 &&
    (value.direction === 'in' || value.direction === 'out') &&
    PAYMENT_MODES.includes(value.paymentMode as PaymentMode) &&
    typeof value.note === 'string'
  ) {
    return {
      ...base,
      kind: 'money',
      amountCents: value.amountCents as number,
      direction: value.direction,
      paymentMode: value.paymentMode as PaymentMode,
      note: value.note,
      ...(typeof value.ruleId === 'string' && { ruleId: value.ruleId }),
      ...(parseLoanInfo(value.loan) && { loan: parseLoanInfo(value.loan) as LoanInfo }),
    }
  }

  return null // anything else is junk and is skipped
}
