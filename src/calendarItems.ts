// What the History calendar shows besides your entries: the circle's chores (on the day
// they were added) and what is coming up (repeating money and repeating chores, on future days).
// Also the calendar's views (day / week / month) and its Show filter (day log / money / chores).

import { type Chore, type ChoreStatus, type RepeatingChore, isOverdue } from './chores.ts'
import { type Entry, type MoneyDirection, formatCents, localDateKey } from './entries.ts'
import type { CalendarEvent } from './icsImport.ts'
import { type RecurringRule, occurrenceDate } from './recurring.ts'

// Like Google Calendar: look at one day, one week (Sunday to Saturday) or a whole month.
export const CALENDAR_VIEWS = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
] as const
export type CalendarView = (typeof CALENDAR_VIEWS)[number]['id']

// Each kind has its own pastel colour on the calendar (see .kind-did, .kind-money, .kind-chores in index.css).
export const CALENDAR_SHOW = [
  { id: 'did', label: 'Day log' },
  { id: 'money', label: 'Money' },
  { id: 'chores', label: 'Chores' },
  { id: 'events', label: 'Google Calendar' }, // only offered once Google Calendar is connected
] as const
export type CalendarShow = (typeof CALENDAR_SHOW)[number]['id']

/** Something planned for a future day: a repeating money entry or a repeating chore. */
export interface PlannedItem {
  id: string
  date: string
  kind: 'money' | 'chore'
  title: string
  amountCents: number // 0 for a chore with no pay
  direction?: MoneyDirection // money only
}

export const CHORE_STATUS_LABELS: Record<ChoreStatus, string> = {
  requested: 'Asked',
  declined: 'Declined',
  open: 'Open',
  claimed: 'Being done',
  waiting: 'Waiting for a check',
  owed: 'Done, pay owed',
  done: 'Done',
}

/** The day a chore belongs on in the calendar. */
export function choreDate(chore: Chore): string {
  // The day it was finished; if not finished, the day it's due; otherwise the day it was added.
  return localDateKey(new Date(chore.doneAt ?? chore.dueAt ?? chore.createdAt))
}

/** Entries whose kind is ticked under Show: Day log for things done, Money for money. */
export function entriesForShow(entries: Entry[], show: CalendarShow[]): Entry[] {
  return entries.filter((entry) => show.includes(entry.kind === 'money' ? 'money' : 'did'))
}

const MAX_STEPS = 2000 // enough for a daily rule over five years; stops a runaway loop

// Each date a schedule lands on after today and up to lastKey.
function futureDates(
  schedule: Pick<RecurringRule, 'startDate' | 'every' | 'unit'>,
  todayKey: string,
  lastKey: string,
  endKey: string | null,
): string[] {
  const dates: string[] = []
  for (let n = 0; n < MAX_STEPS; n++) {
    const date = occurrenceDate(schedule, n)
    if (date > lastKey || (endKey !== null && date > endKey)) break
    if (date > todayKey) dates.push(date)
  }
  return dates
}

/** Everything planned after today, up to lastKey (e.g. the end of the month on screen). */
export function plannedItems(
  rules: RecurringRule[],
  repeats: RepeatingChore[],
  todayKey: string,
  lastKey: string,
): PlannedItem[] {
  const money = rules.flatMap((rule) =>
    futureDates(rule, todayKey, lastKey, rule.endDate).map((date) => ({
      id: `${rule.id}_${date}`,
      date,
      kind: 'money' as const,
      title: rule.note || (rule.direction === 'in' ? 'Money in' : 'Money out'),
      amountCents: rule.amountCents,
      direction: rule.direction,
    })),
  )
  const chores = repeats.flatMap((repeat) =>
    futureDates(repeat, todayKey, lastKey, null).map((date) => ({
      id: `${repeat.id}_${date}`,
      date,
      kind: 'chore' as const,
      title: repeat.title,
      amountCents: repeat.incentiveCents,
    })),
  )
  return [...money, ...chores]
}

/** Planned items whose kind is ticked under Show. */
export function plannedForShow(items: PlannedItem[], show: CalendarShow[]): PlannedItem[] {
  return items.filter((item) => show.includes(item.kind === 'money' ? 'money' : 'chores'))
}

/** The date the ‹ › arrows land on: a day or a week away, or the same day of the next month. */
export function stepDate(dateKey: string, view: CalendarView, by: number): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  if (view === 'day') return localDateKey(new Date(year, month - 1, day + by))
  if (view === 'week') return localDateKey(new Date(year, month - 1, day + 7 * by))
  const lastDay = new Date(year, month - 1 + by + 1, 0).getDate() // Jan 31 → Feb 28, not Mar 3
  return localDateKey(new Date(year, month - 1 + by, Math.min(day, lastDay)))
}

/** The seven days (Sunday first) of the week holding dateKey. */
export function weekOf(dateKey: string): string[] {
  const [year, month, day] = dateKey.split('-').map(Number)
  const sunday = new Date(year, month - 1, day - new Date(year, month - 1, day).getDay())
  return Array.from({ length: 7 }, (_, index) =>
    localDateKey(new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + index)),
  )
}

/** One thing on the Day timeline, placed at its time (or in "All day" when it has none). */
export interface TimelineItem {
  id: string
  kind: CalendarShow
  text: string
  minutes: number | null // minutes after midnight; null = all day
  toDo: boolean // still to happen: planned, due, or set for later (drawn dashed)
  late: boolean // a chore past its due time
}

// Minutes after midnight, if this moment falls on that day.
function minutesOn(iso: string | undefined, date: string): number | null {
  if (!iso) return null
  const moment = new Date(iso)
  return localDateKey(moment) === date ? moment.getHours() * 60 + moment.getMinutes() : null
}

/**
 * The Day timeline, like Google Calendar: what you did at the time it happened (or was added),
 * chores at the time they were done, or are due, and what's coming up. Later today and future
 * days count as "to do".
 */
export function timelineItems(
  date: string,
  items: { dayEntries: Entry[]; dayChores: Chore[]; dayPlanned: PlannedItem[]; dayEvents?: CalendarEvent[] },
  now: Date,
): TimelineItem[] {
  const todayKey = localDateKey(now)
  const entries = items.dayEntries.map((entry) => {
    const when = entry.happenedAt ?? entry.createdAt
    const minutes = minutesOn(when, date)
    return {
      id: entry.id,
      kind: (entry.kind === 'money' ? 'money' : 'did') as CalendarShow,
      text:
        entry.kind === 'money'
          ? `${entry.direction === 'in' ? '+' : '−'}${formatCents(entry.amountCents)}${entry.note ? ` ${entry.note}` : ''}`
          : entry.text,
      // A repeating entry is added at midnight with no real time: it goes in All day.
      minutes: minutes === 0 && !entry.happenedAt ? null : minutes,
      toDo: date > todayKey || (entry.happenedAt !== undefined && new Date(entry.happenedAt) > now),
      late: false,
    }
  })
  const chores = items.dayChores.map((chore) => {
    const stillToDo = chore.status === 'open' || chore.status === 'claimed' || chore.status === 'requested'
    return {
      id: chore.id,
      kind: 'chores' as CalendarShow,
      text: chore.title,
      minutes: minutesOn(chore.doneAt ?? chore.dueAt ?? chore.createdAt, date),
      toDo: stillToDo,
      late: isOverdue(chore, now),
    }
  })
  const planned = items.dayPlanned.map((item) => ({
    id: item.id,
    kind: (item.kind === 'money' ? 'money' : 'chores') as CalendarShow,
    text: item.amountCents > 0 && item.kind === 'money' ? `${item.title} ${formatCents(item.amountCents)}` : item.title,
    minutes: null,
    toDo: true,
    late: false,
  }))
  // Google Calendar events, read-only: at their start time (all-day ones in All day).
  const events = (items.dayEvents ?? []).map((event) => ({
    id: `event_${event.uid}`,
    kind: 'events' as CalendarShow,
    text: event.title,
    minutes: event.allDay ? null : minutesOn(event.start.toISOString(), date),
    toDo: event.start > now,
    late: false,
  }))
  return [...entries, ...chores, ...planned, ...events].sort((a, b) => (a.minutes ?? -1) - (b.minutes ?? -1))
}

/** The hours the timeline shows: 7 AM to 10 PM, stretched to fit anything earlier or later. */
export function timelineHours(items: TimelineItem[]): number[] {
  const hours = items.flatMap((item) => (item.minutes === null ? [] : [Math.floor(item.minutes / 60)]))
  const first = Math.min(7, ...hours)
  const last = Math.max(22, ...hours)
  return Array.from({ length: last - first + 1 }, (_, index) => first + index)
}
