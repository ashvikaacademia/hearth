import { expect, test } from 'vitest'
import { claimChore, createChore } from './chores.ts'
import type { RecurringRule } from './recurring.ts'
import { remindersFor } from './reminders.ts'

const now = new Date(2026, 10, 16, 15, 0)
const dueAt = (hour: number, day = 16) => new Date(2026, 10, day, hour).toISOString()
const chore = (title: string, due: string) =>
  createChore({ title, incentiveCents: 0, needsCheck: false, createdBy: 'mom', dueAt: due }, new Date(2026, 10, 16, 8))

test('my chores due within a day, or late, and unclaimed ones due today', () => {
  const texts = remindersFor(
    'sam',
    [
      claimChore(chore('Dishes', dueAt(19)), 'sam'), // mine, later today
      claimChore(chore('Trash', dueAt(9)), 'sam'), // mine, late
      chore('Laundry', dueAt(20)), // nobody's, today
      claimChore(chore('Lawn', dueAt(19)), 'priya'), // someone else's
      claimChore(chore('Garage', dueAt(19, 20)), 'sam'), // mine, days away
    ],
    [],
    '2026-11-16',
    now,
  ).map((reminder) => [reminder.text.replace(/\s/g, ' '), reminder.urgent])
  expect(texts).toEqual([
    [expect.stringMatching(/^Dishes is due 7:00 PM\.$/), false],
    [expect.stringMatching(/^Trash is overdue \(it was due 9:00 AM\)\.$/), true],
    [expect.stringMatching(/^Laundry is due 8:00 PM and nobody has claimed it\.$/), false],
  ])
})

test('repeating money due tomorrow', () => {
  const rent: RecurringRule = {
    id: 'r1', amountCents: 120000, direction: 'out', paymentMode: 'Zelle', note: 'Rent', every: 1, unit: 'month',
    startDate: '2026-10-17', endDate: null, filledThrough: '2026-11-16',
  }
  expect(remindersFor('sam', [], [rent], '2026-11-16', now).map((r) => r.text)).toEqual(['Rent: $1,200.00 goes out tomorrow.'])
  expect(remindersFor('sam', [], [rent], '2026-11-10', now)).toEqual([])
})
