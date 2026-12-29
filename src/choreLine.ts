// Adding chores in one line, the way you'd say it: "dishes $2 friday 7pm, trash every day, laundry no check".
// Each part between commas is one chore: its name, and any pay, due day and time, repeat, and check.
// Anything it doesn't recognise stays part of the name, so nothing is lost.

import type { RepeatUnit } from './recurring.ts'
import { formatCents, localDateKey } from './entries.ts'
import { readTime } from './quickEntry.ts'

export interface ChoreLine {
  title: string
  incentiveCents: number
  needsCheck: boolean // on unless "no check", the same as the detailed form
  dueAt?: string // a one-off's due moment, as an ISO time
  repeat?: { every: number; unit: RepeatUnit; startDate: string; dueTime?: string }
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
// "fri" or "friday" (and "tues", "thurs"): the day's number, Sunday = 0.
const DAY_WORD = /\b(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(day|nesday|sday|urday)?\b/i
const dayNumber = (word: string) => DAYS.findIndex((day) => day.startsWith(word.toLowerCase().slice(0, 3)))

// "every day", "daily", "every 2 weeks", "weekly", "every monday", "monthly".
const REPEAT =
  /\b(?:every\s+(\d{1,3})\s+(day|week|month)s?|every\s+(day|week|month)|(daily|weekly|monthly)|every\s+(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|nesday|sday|urday)?)\b/i
const ADVERB_UNIT: Record<string, RepeatUnit> = { daily: 'day', weekly: 'week', monthly: 'month' }

// Pay: "$2", "2.50", "2 dollars", or a plain number at the very end ("dishes 2").
const PAY = /\$\s?(\d+(?:\.\d{1,2})?)|\b(\d+(?:\.\d{1,2})?)\s*(?:dollars?|bucks)\b|\b(\d+\.\d{1,2})\b|\b(\d{1,4})\s*$/i
const NO_CHECK = /\b(no|without|skip)\s+(a\s+)?check\b/i
const CHECK = /\b(needs|with)?\s*(a\s+)?check\b/i
const DUE_WORDS = /\b(due|by|on|at)\b/gi
const TODAY = /\btoday\b/i
const TOMORROW = /\btomorrow\b/i

const MAX_PAY_CENTS = 100_000_00 // $100,000, far more than any chore

function tidy(text: string): string {
  return text.replace(DUE_WORDS, ' ').replace(/\s+/g, ' ').trim()
}

/** The next date (today counts) that falls on this weekday. */
function nextWeekday(from: Date, weekday: number): Date {
  const date = new Date(from)
  date.setDate(date.getDate() + ((weekday - date.getDay() + 7) % 7))
  return date
}

// personal: My chores have only a name and a due time, so pay, check and repeat words stay in the name.
export function parseChoreLine(part: string, now: Date, personal = false): ChoreLine | null {
  let rest = ` ${part} `

  // Check: "no check" turns it off; "check" / "needs a check" just says it's on.
  let needsCheck = true
  if (personal) {
    // nothing to read: My chores have no check
  } else if (NO_CHECK.test(rest)) {
    needsCheck = false
    rest = rest.replace(NO_CHECK, ' ')
  } else rest = rest.replace(CHECK, ' ')

  // Repeat, before the day, so "every monday" isn't read as "due monday".
  let repeat: ChoreLine['repeat']
  const repeatMatch = personal ? null : REPEAT.exec(rest)
  if (repeatMatch) {
    const [, count, countUnit, everyUnit, adverb, weekday] = repeatMatch
    let start = now
    let unit: RepeatUnit = 'day'
    let every = 1
    if (count) [every, unit] = [Number(count), countUnit.toLowerCase() as RepeatUnit]
    else if (everyUnit) unit = everyUnit.toLowerCase() as RepeatUnit
    else if (adverb) unit = ADVERB_UNIT[adverb.toLowerCase()]
    else if (weekday) [unit, start] = ['week', nextWeekday(now, dayNumber(weekday))]
    if (every >= 1) repeat = { every, unit, startDate: localDateKey(start) }
    rest = rest.replace(repeatMatch[0], ' ')
  }

  // A time ("7pm"): the due time of day.
  const { time, rest: afterTime } = readTime(rest)
  rest = afterTime

  // A day: today, tomorrow, or a weekday (the next one, today counting).
  let dueDay: Date | null = null
  if (TOMORROW.test(rest)) {
    dueDay = new Date(now)
    dueDay.setDate(dueDay.getDate() + 1)
    rest = rest.replace(TOMORROW, ' ')
  } else if (TODAY.test(rest)) {
    dueDay = new Date(now)
    rest = rest.replace(TODAY, ' ')
  } else {
    const dayMatch = DAY_WORD.exec(rest)
    if (dayMatch && dayNumber(dayMatch[1]) >= 0) {
      dueDay = nextWeekday(now, dayNumber(dayMatch[1]))
      rest = rest.replace(dayMatch[0], ' ')
    }
  }

  // Pay.
  let incentiveCents = 0
  const payMatch = personal ? null : PAY.exec(rest.trimEnd())
  if (payMatch) {
    const cents = Math.round(Number(payMatch[1] ?? payMatch[2] ?? payMatch[3] ?? payMatch[4]) * 100)
    if (cents > 0 && cents <= MAX_PAY_CENTS) {
      incentiveCents = cents
      rest = rest.trimEnd().replace(payMatch[0], ' ')
    }
  }

  const title = tidy(rest)
  if (!/\p{L}/u.test(title)) return null // no letters (",", "$5"): not a chore

  if (repeat) {
    if (dueDay && !repeatMatch?.[5]) repeat.startDate = localDateKey(dueDay) // "every week from friday"
    if (time) {
      repeat.dueTime = time
      // "every day 8pm" added at 10 PM: start tomorrow, so it isn't late the moment it's added.
      const [hours, minutes] = time.split(':').map(Number)
      if (repeat.startDate === localDateKey(now) && hours * 60 + minutes <= now.getHours() * 60 + now.getMinutes()) {
        const tomorrow = new Date(now)
        tomorrow.setDate(tomorrow.getDate() + 1)
        repeat.startDate = localDateKey(tomorrow)
      }
    }
    return { title, incentiveCents, needsCheck, repeat }
  }
  const chore: ChoreLine = { title, incentiveCents, needsCheck }
  if (dueDay || time) {
    // A day without a time is due by 8 PM; a time without a day is today.
    const due = new Date(dueDay ?? now)
    const [hours, minutes] = (time || '20:00').split(':').map(Number)
    due.setHours(hours, minutes, 0, 0)
    chore.dueAt = due.toISOString()
  }
  return chore
}

/**
 * Several chores, one per comma: "dishes $2, trash every day". Parts with no name are skipped.
 * keepTogether: the whole line is one chore with several parts ("clean room, make bed, vacuum $5").
 */
export function parseChoreLines(line: string, now: Date, keepTogether = false, personal = false): ChoreLine[] {
  if (keepTogether) {
    const one = parseChoreLine(line.replace(/\s*;\s*/g, ', '), now, personal)
    return one ? [one] : []
  }
  return line
    .split(/;|,\s+/)
    .map((part) => parseChoreLine(part, now, personal))
    .filter((chore): chore is ChoreLine => chore !== null)
}

const UNIT_WORDS: Record<RepeatUnit, string> = { day: 'day', week: 'week', month: 'month', year: 'year' }

/** What Hearth understood, shown before adding: "Dishes · pays $2.00 · due Fri 7:00 PM · needs a check". */
export function describeChoreLine(chore: ChoreLine, personal = false): string {
  const parts = [`"${chore.title}"`]
  if (chore.incentiveCents > 0) parts.push(`pays ${formatCents(chore.incentiveCents)}`)
  if (chore.repeat) {
    const { every, unit, dueTime } = chore.repeat
    parts.push(every === 1 ? `every ${UNIT_WORDS[unit]}` : `every ${every} ${UNIT_WORDS[unit]}s`)
    if (dueTime) parts.push(`by ${new Date(`2000-01-01T${dueTime}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`)
  }
  if (chore.dueAt) {
    const due = new Date(chore.dueAt)
    parts.push(`due ${due.toLocaleDateString(undefined, { weekday: 'short' })} ${due.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`)
  }
  if (!personal) parts.push(chore.needsCheck ? 'needs a check' : 'no check') // My chores have no check
  return parts.join(' · ')
}
