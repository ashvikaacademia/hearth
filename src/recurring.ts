// Repeating money, like a salary every month or rent every 2 weeks.
// A rule says what to add and how often; catchUpRules adds whatever is due.

import {
  type MoneyDirection,
  type MoneyEntry,
  PAYMENT_MODES,
  type PaymentMode,
  localDateKey,
} from './entries.ts'

export const REPEAT_UNITS = ['day', 'week', 'month', 'year'] as const
export type RepeatUnit = (typeof REPEAT_UNITS)[number]
export const MAX_REPEAT_EVERY = 365
export const BAD_REPEAT_EVERY_MESSAGE = `Enter a whole number from 1 to ${MAX_REPEAT_EVERY}.`

// "2" → 2; anything that isn't a whole number from 1 to 365 → null.
export function parseRepeatEvery(text: string): number | null {
  const every = Number(text)
  return Number.isInteger(every) && every >= 1 && every <= MAX_REPEAT_EVERY ? every : null
}

export interface RecurringRule {
  id: string
  amountCents: number
  direction: MoneyDirection
  paymentMode: PaymentMode
  note: string
  every: number // e.g. 2 …
  unit: RepeatUnit // … weeks
  startDate: string // YYYY-MM-DD, first time it is added
  endDate: string | null // YYYY-MM-DD, last day it may be added; null = no end
  /** Last day already checked, so nothing is ever added twice. Null = nothing added yet. */
  filledThrough: string | null
}

// "2026-10-19" → a Date at local midnight that day.
export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function isValidDateKey(dateKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false
  return localDateKey(parseDateKey(dateKey)) === dateKey // rejects e.g. 2026-02-30
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate() // day 0 of next month = last day of this one
}

/**
 * The date of the nth time a rule repeats (n = 0 is the start date).
 * Monthly and yearly rules keep their day of the month, or use the month's last day
 * if it is shorter: a rule starting Jan 31 lands on Feb 28, then Mar 31.
 */
export function occurrenceDate(rule: Pick<RecurringRule, 'startDate' | 'every' | 'unit'>, n: number): string {
  const start = parseDateKey(rule.startDate)
  if (rule.unit === 'month' || rule.unit === 'year') {
    const monthsPerStep = rule.unit === 'year' ? 12 : 1
    const monthIndex = start.getMonth() + n * rule.every * monthsPerStep
    const year = start.getFullYear() + Math.floor(monthIndex / 12)
    const month = ((monthIndex % 12) + 12) % 12
    const day = Math.min(start.getDate(), daysInMonth(year, month))
    return localDateKey(new Date(year, month, day))
  }
  const daysPerStep = rule.unit === 'week' ? 7 : 1
  const date = new Date(start)
  date.setDate(date.getDate() + n * rule.every * daysPerStep)
  return localDateKey(date)
}

function entryForOccurrence(rule: RecurringRule, date: string): MoneyEntry {
  return {
    // The same rule and date always give the same id, so two devices catching up at once
    // write the same entry instead of adding it twice.
    id: `${rule.id}_${date}`,
    date,
    createdAt: parseDateKey(date).toISOString(), // start of that day, so it sorts below what you typed
    kind: 'money',
    amountCents: rule.amountCents,
    direction: rule.direction,
    paymentMode: rule.paymentMode,
    note: rule.note,
    ruleId: rule.id,
  }
}

/**
 * The later of two YYYY-MM-DD dates. "Filled through" only ever moves forward: a tab left open
 * since yesterday must not set it back, or it and a newer tab undo each other's saves forever
 * (that loop made 377,000 saves in 3 minutes on Nov 13).
 */
export function laterDate(saved: string | null, today: string): string {
  return saved !== null && saved > today ? saved : today
}

/**
 * Adds every entry that has come due up to and including today, for each rule.
 * Runs when Hearth opens and when the day changes, so days it was closed are filled in.
 */
export function catchUpRules(
  rules: RecurringRule[],
  today: string,
): { rules: RecurringRule[]; newEntries: MoneyEntry[] } {
  const newEntries: MoneyEntry[] = []
  const updatedRules = rules.map((rule) => {
    const lastDay = rule.endDate !== null && rule.endDate < today ? rule.endDate : today
    // Date strings in YYYY-MM-DD form compare correctly as text.
    for (let n = 0; ; n++) {
      const date = occurrenceDate(rule, n)
      if (date > lastDay) break
      if (rule.filledThrough === null || date > rule.filledThrough) {
        newEntries.push(entryForOccurrence(rule, date))
      }
    }
    return { ...rule, filledThrough: laterDate(rule.filledThrough, today) }
  })
  return { rules: updatedRules, newEntries }
}

const UNIT_WORDS: Record<RepeatUnit, [string, string]> = {
  day: ['day', 'days'],
  week: ['week', 'weeks'],
  month: ['month', 'months'],
  year: ['year', 'years'],
}

function formatShortDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

// e.g. "every 2 weeks from Oct 19, 2026 until Apr 19, 2027"
export function describeSchedule(
  rule: Pick<RecurringRule, 'every' | 'unit' | 'startDate'> & { endDate?: string | null },
): string {
  const [singular, plural] = UNIT_WORDS[rule.unit]
  const every = rule.every === 1 ? `every ${singular}` : `every ${rule.every} ${plural}`
  const until = rule.endDate ? ` until ${formatShortDate(rule.endDate)}` : ''
  return `${every} from ${formatShortDate(rule.startDate)}${until}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** Checks one saved rule; returns null if anything is missing or out of range. */
export function parseSavedRule(value: unknown): RecurringRule | null {
  if (!isRecord(value)) return null
  const { id, amountCents, direction, paymentMode, note, every, unit, startDate, endDate, filledThrough } = value
  const isOptionalDate = (date: unknown) => date === null || (typeof date === 'string' && isValidDateKey(date))
  if (
    typeof id !== 'string' ||
    !Number.isInteger(amountCents) ||
    (amountCents as number) <= 0 ||
    (direction !== 'in' && direction !== 'out') ||
    !PAYMENT_MODES.includes(paymentMode as PaymentMode) ||
    typeof note !== 'string' ||
    !Number.isInteger(every) ||
    (every as number) < 1 ||
    (every as number) > MAX_REPEAT_EVERY ||
    !REPEAT_UNITS.includes(unit as RepeatUnit) ||
    typeof startDate !== 'string' ||
    !isValidDateKey(startDate) ||
    !isOptionalDate(endDate) ||
    !isOptionalDate(filledThrough)
  ) {
    return null
  }
  return {
    id,
    amountCents: amountCents as number,
    direction,
    paymentMode: paymentMode as PaymentMode,
    note,
    every: every as number,
    unit: unit as RepeatUnit,
    startDate,
    endDate: endDate as string | null,
    filledThrough: filledThrough as string | null,
  }
}
