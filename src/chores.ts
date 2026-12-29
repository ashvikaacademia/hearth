// Chores shared in the circle, and what is owed for them.
//
// A chore moves through these steps:
//   open → claimed → waiting (only if it needs a check) → owed (only if it has an incentive) → done
// Repeating chores add a fresh "open" copy on each due date.
// A request ("bake cookies for my bake sale") is sent to one person:
//   requested → claimed (they accepted) → done, or requested → declined
// Hearth never moves money: "owed" means the creator owes the person who did it,
// until the creator records paying them.

import { MAX_TEXT_LENGTH, PAYMENT_MODES, type PaymentMode } from './entries.ts'
import { REPEAT_UNITS, type RepeatUnit, isValidDateKey, laterDate, occurrenceDate } from './recurring.ts'

export const CHORE_STATUSES = ['requested', 'declined', 'open', 'claimed', 'waiting', 'owed', 'done'] as const
export type ChoreStatus = (typeof CHORE_STATUSES)[number]

export interface Chore {
  id: string
  title: string
  incentiveCents: number // 0 = no incentive
  needsCheck: boolean // true = the creator (or another adult) must approve it
  createdBy: string // member id; this person pays the incentive
  claimedBy: string | null // member id of whoever is doing it
  status: ChoreStatus
  createdAt: string
  /** Set when a repeating chore made this one, so it can show how often it repeats. */
  repeatId?: string
  /** Set on a request: the member it was sent to. */
  requestedTo?: string
  /** Optional: when it should be done by ("Dishes, by 7:00 PM"), as an ISO time. */
  dueAt?: string
  /** Set when whoever added it chose to record the pay automatically once it's done: how it's paid. */
  autoPay?: PaymentMode
  /** When someone claimed it, and when they marked it done (ISO times), for the calendar. */
  claimedAt?: string
  doneAt?: string
}

/**
 * A chore that comes back on a schedule, like dishes every day. On each due date a fresh
 * copy appears in Open, unless one from before is still open or in progress (no pile-up).
 */
export interface RepeatingChore {
  id: string
  title: string
  incentiveCents: number
  needsCheck: boolean
  createdBy: string
  every: number
  unit: RepeatUnit
  startDate: string // YYYY-MM-DD
  /** Last day already checked. Null = nothing added yet. */
  filledThrough: string | null
  /** Optional time of day each copy is due by, as HH:MM ("19:00"). */
  dueTime?: string
  autoPay?: PaymentMode // copies record their pay automatically, paid this way
}

/** What one person owes another for finished chores. */
export interface ChoreDebt {
  payerId: string
  earnerId: string
  totalCents: number
  chores: Chore[]
}

export function createChore(
  details: Pick<Chore, 'title' | 'incentiveCents' | 'needsCheck' | 'createdBy'> & { dueAt?: string; autoPay?: PaymentMode },
  moment: Date,
): Chore {
  const { dueAt, autoPay, ...rest } = details
  return {
    id: crypto.randomUUID(),
    ...rest,
    title: details.title.trim().slice(0, MAX_TEXT_LENGTH),
    claimedBy: null,
    status: 'open',
    createdAt: moment.toISOString(),
    ...(dueAt ? { dueAt } : {}), // only stored when picked
    ...(autoPay && rest.incentiveCents > 0 ? { autoPay } : {}),
  }
}

// After a chore is approved (or done, if no check is needed): owed if there's money, else finished.
function finish(chore: Chore): Chore {
  return { ...chore, status: chore.incentiveCents > 0 ? 'owed' : 'done' }
}

/** A request to one person, with no pay and no check: they accept it, then mark it done. */
export function createRequest(title: string, from: string, to: string, moment = new Date(), dueAt?: string): Chore {
  return {
    ...createChore({ title, incentiveCents: 0, needsCheck: false, createdBy: from, dueAt }, moment),
    status: 'requested',
    requestedTo: to,
  }
}

/** "I'll do it": whoever asked does it after all, so it's theirs, in progress. */
export function doRequestMyself(chore: Chore, now = new Date()): Chore {
  return { ...chore, status: 'claimed', claimedBy: chore.createdBy, claimedAt: now.toISOString() }
}

export function acceptRequest(chore: Chore, now = new Date()): Chore {
  return { ...chore, status: 'claimed', claimedBy: chore.requestedTo ?? null, claimedAt: now.toISOString() }
}

export function declineRequest(chore: Chore): Chore {
  return { ...chore, status: 'declined' }
}

export function claimChore(chore: Chore, memberId: string, now = new Date()): Chore {
  return { ...chore, claimedBy: memberId, status: 'claimed', claimedAt: now.toISOString() }
}

/** Does it wait for a check? Not if the person who added it did it: they'd only be checking themself. */
export function waitsForCheck(chore: Chore): boolean {
  return chore.needsCheck && chore.claimedBy !== chore.createdBy
}

/** Marks it done now: it waits for a check if it needs one. The time is kept for the calendar. */
export function markChoreDone(chore: Chore, now = new Date()): Chore {
  const done = { ...chore, doneAt: now.toISOString() }
  return waitsForCheck(chore) ? { ...done, status: 'waiting' } : finish(done)
}

/** Still to do, and past its due time. */
export function isOverdue(chore: Chore, now: Date): boolean {
  return (chore.status === 'open' || chore.status === 'claimed') && chore.dueAt !== undefined && new Date(chore.dueAt) < now
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

/**
 * The times worth showing on a chore: "due 7:00 PM" (or "overdue · due 7:00 PM") while it's
 * still to do, then "claimed 3:10 PM · done 5:20 PM".
 */
export function choreTimes(chore: Chore, now: Date): string {
  const parts: string[] = []
  if (chore.dueAt && (chore.status === 'open' || chore.status === 'claimed' || chore.status === 'requested')) {
    parts.push(`${isOverdue(chore, now) ? 'overdue · ' : ''}due ${formatDue(chore.dueAt, now)}`)
  }
  if (chore.claimedAt) parts.push(`claimed ${clock(chore.claimedAt)}`)
  if (chore.doneAt) parts.push(`done ${clock(chore.doneAt)}`)
  return parts.join(' · ')
}

/** A due time as people say it: "7:00 PM" today, otherwise "Nov 18, 7:00 PM". */
export function formatDue(dueAt: string, now: Date): string {
  const due = new Date(dueAt)
  const time = due.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return due.toDateString() === now.toDateString()
    ? time
    : `${due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${time}`
}

export const approveChore = finish

function copyForToday(repeat: RepeatingChore, today: string, moment: Date): Chore {
  const { title, incentiveCents, needsCheck, createdBy } = repeat
  return {
    ...createChore({ title, incentiveCents, needsCheck, createdBy }, moment),
    // Same repeating chore + same day = same id, so two devices can't both add today's copy.
    id: `${repeat.id}_${today}`,
    repeatId: repeat.id,
    ...(repeat.dueTime ? { dueAt: new Date(`${today}T${repeat.dueTime}`).toISOString() } : {}),
    ...(repeat.autoPay && repeat.incentiveCents > 0 ? { autoPay: repeat.autoPay } : {}),
  }
}

/**
 * Adds a fresh copy of each repeating chore that has come due since it was last checked.
 * At most one copy per repeating chore, and none while an earlier copy is still unfinished.
 */
export function catchUpChores(
  repeats: RepeatingChore[],
  chores: Chore[],
  today: string,
  moment: Date,
): { repeats: RepeatingChore[]; newChores: Chore[] } {
  const newChores: Chore[] = []
  const updated = repeats.map((repeat) => {
    let isDue = false
    // Date strings in YYYY-MM-DD form compare correctly as text.
    for (let n = 0; ; n++) {
      const date = occurrenceDate(repeat, n)
      if (date > today) break
      if (repeat.filledThrough === null || date > repeat.filledThrough) {
        isDue = true
        break
      }
    }
    const stillUnfinished = chores.some(
      (chore) => chore.repeatId === repeat.id && (chore.status === 'open' || chore.status === 'claimed'),
    )
    if (isDue && !stillUnfinished) newChores.push(copyForToday(repeat, today, moment))
    return { ...repeat, filledThrough: laterDate(repeat.filledThrough, today) } // never backwards (see laterDate)
  })
  return { repeats: updated, newChores }
}

export function parseSavedRepeatingChore(value: unknown): RepeatingChore | null {
  if (typeof value !== 'object' || value === null) return null
  const r = value as Record<string, unknown>
  if (
    typeof r.id !== 'string' ||
    typeof r.title !== 'string' ||
    r.title.trim() === '' ||
    !Number.isInteger(r.incentiveCents) ||
    (r.incentiveCents as number) < 0 ||
    typeof r.needsCheck !== 'boolean' ||
    typeof r.createdBy !== 'string' ||
    !Number.isInteger(r.every) ||
    (r.every as number) < 1 ||
    !REPEAT_UNITS.includes(r.unit as RepeatUnit) ||
    typeof r.startDate !== 'string' ||
    !isValidDateKey(r.startDate) ||
    !(r.filledThrough === null || (typeof r.filledThrough === 'string' && isValidDateKey(r.filledThrough))) ||
    !(r.dueTime === undefined || (typeof r.dueTime === 'string' && /^\d{2}:\d{2}$/.test(r.dueTime)))
  ) {
    return null
  }
  return r as unknown as RepeatingChore
}

/** Groups every owed chore by who pays whom, so it can be shown and paid in one go. */
export function choreDebts(chores: Chore[]): ChoreDebt[] {
  const debts = new Map<string, ChoreDebt>()
  for (const chore of chores) {
    if (chore.status !== 'owed' || chore.claimedBy === null) continue
    const key = `${chore.createdBy}→${chore.claimedBy}`
    const debt = debts.get(key) ?? { payerId: chore.createdBy, earnerId: chore.claimedBy, totalCents: 0, chores: [] }
    debt.totalCents += chore.incentiveCents
    debt.chores.push(chore)
    debts.set(key, debt)
  }
  return [...debts.values()]
}

export function parseSavedChore(value: unknown): Chore | null {
  if (typeof value !== 'object' || value === null) return null
  const c = value as Record<string, unknown>
  if (
    typeof c.id !== 'string' ||
    typeof c.title !== 'string' ||
    c.title.trim() === '' ||
    !Number.isInteger(c.incentiveCents) ||
    (c.incentiveCents as number) < 0 ||
    typeof c.needsCheck !== 'boolean' ||
    typeof c.createdBy !== 'string' ||
    !(c.claimedBy === null || typeof c.claimedBy === 'string') ||
    !CHORE_STATUSES.includes(c.status as ChoreStatus) ||
    typeof c.createdAt !== 'string' ||
    !(c.requestedTo === undefined || typeof c.requestedTo === 'string') ||
    ![c.dueAt, c.claimedAt, c.doneAt].every((time) => time === undefined || typeof time === 'string') ||
    !(c.autoPay === undefined || PAYMENT_MODES.includes(c.autoPay as PaymentMode))
  ) {
    return null
  }
  return c as unknown as Chore
}

/** A new chore filled in from a Google Calendar event: its name and due time, as the add form wants them. */
export interface ChoreDraft {
  title: string
  dueAt: string // "2026-11-28T17:00" (local), the form's date-and-time box
}

export function choreDraftFromEvent(event: { title: string; start: Date; allDay: boolean }): ChoreDraft {
  const pad = (n: number) => String(n).padStart(2, '0')
  const s = event.start
  const day = `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`
  // An all-day event is due by the end of that day.
  const time = event.allDay ? '23:59' : `${pad(s.getHours())}:${pad(s.getMinutes())}`
  return { title: event.title.trim().slice(0, MAX_TEXT_LENGTH), dueAt: `${day}T${time}` }
}
