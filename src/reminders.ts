// Reminders at the top of the Inbox, worked out from what's already there (nothing extra is
// saved): chores coming due, and repeating money that comes due tomorrow.

import { type Chore, formatDue, isOverdue } from './chores.ts'
import { formatCents, shiftDateKey } from './entries.ts'
import { type RecurringRule, occurrenceDate } from './recurring.ts'

export interface Reminder {
  id: string
  text: string
  urgent: boolean // overdue: shown in clay
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Is this rule due exactly on this day? */
function ruleDueOn(rule: RecurringRule, dateKey: string): boolean {
  if (rule.endDate !== null && dateKey > rule.endDate) return false
  for (let n = 0; n < 2000; n++) {
    const date = occurrenceDate(rule, n)
    if (date === dateKey) return true
    if (date > dateKey) return false
  }
  return false
}

export function remindersFor(meId: string, chores: Chore[], rules: RecurringRule[], todayKey: string, now: Date): Reminder[] {
  const reminders: Reminder[] = []
  for (const chore of chores) {
    if (!chore.dueAt) continue
    const dueIn = new Date(chore.dueAt).getTime() - now.getTime()
    // Mine and due within a day, or late.
    if (chore.status === 'claimed' && chore.claimedBy === meId && dueIn < DAY_MS) {
      reminders.push({
        id: `chore_${chore.id}`,
        text: isOverdue(chore, now)
          ? `${chore.title} is overdue (it was due ${formatDue(chore.dueAt, now)}).`
          : `${chore.title} is due ${formatDue(chore.dueAt, now)}.`,
        urgent: isOverdue(chore, now),
      })
    }
    // Due today and nobody has it yet.
    if (chore.status === 'open' && dueIn > 0 && dueIn < DAY_MS) {
      reminders.push({ id: `open_${chore.id}`, text: `${chore.title} is due ${formatDue(chore.dueAt, now)} and nobody has claimed it.`, urgent: false })
    }
  }
  const tomorrow = shiftDateKey(todayKey, 1)
  for (const rule of rules) {
    if (!ruleDueOn(rule, tomorrow)) continue
    const what = rule.note || (rule.direction === 'out' ? 'Repeating money' : 'Repeating income')
    reminders.push({
      id: `rule_${rule.id}`,
      text: `${what}: ${formatCents(rule.amountCents)} ${rule.direction === 'out' ? 'goes out' : 'comes in'} tomorrow.`,
      urgent: false,
    })
  }
  return reminders
}
