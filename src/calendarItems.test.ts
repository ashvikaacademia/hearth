import { describe, expect, it } from 'vitest'
import { plannedForShow, plannedItems, stepDate, timelineHours, timelineItems, weekOf } from './calendarItems.ts'
import { type RepeatingChore, createChore } from './chores.ts'
import { createActivityEntry } from './entries.ts'
import type { RecurringRule } from './recurring.ts'

const rent: RecurringRule = {
  id: 'rent',
  amountCents: 50000,
  direction: 'out',
  paymentMode: 'Zelle',
  note: 'Rent',
  every: 1,
  unit: 'month',
  startDate: '2026-09-01',
  endDate: '2026-12-01',
  filledThrough: '2026-11-08',
}

const dishes: RepeatingChore = {
  id: 'dishes',
  title: 'Dishes',
  incentiveCents: 0,
  needsCheck: false,
  createdBy: 'me',
  every: 1,
  unit: 'week',
  startDate: '2026-11-02',
  filledThrough: '2026-11-08',
}

describe('plannedItems', () => {
  it('lists only days after today, up to the end of the month on screen', () => {
    const items = plannedItems([rent], [dishes], '2026-11-08', '2026-11-30')
    expect(items.map((item) => `${item.title} ${item.date}`)).toEqual([
      'Dishes 2026-11-09',
      'Dishes 2026-11-16',
      'Dishes 2026-11-23',
      'Dishes 2026-11-30',
    ])
  })

  it('stops at a rule’s end date', () => {
    const items = plannedItems([rent], [], '2026-11-08', '2027-03-31')
    expect(items.map((item) => item.date)).toEqual(['2026-12-01'])
  })

  it('Show filters planned items by kind', () => {
    const items = plannedItems([rent], [dishes], '2026-11-08', '2026-12-31')
    expect(plannedForShow(items, ['money']).every((item) => item.kind === 'money')).toBe(true)
    expect(plannedForShow(items, ['chores']).every((item) => item.kind === 'chore')).toBe(true)
    expect(plannedForShow(items, ['did'])).toEqual([])
    expect(plannedForShow(items, ['money', 'chores'])).toHaveLength(items.length)
  })
})

describe('stepDate and weekOf', () => {
  it('moves by a day, a week, or a month (keeping the day, or the month’s last day)', () => {
    expect(stepDate('2026-11-08', 'day', 1)).toBe('2026-11-09')
    expect(stepDate('2026-11-08', 'week', -1)).toBe('2026-11-01')
    expect(stepDate('2026-11-08', 'month', 1)).toBe('2026-12-08')
    expect(stepDate('2027-01-31', 'month', 1)).toBe('2027-02-28')
  })

  it('gives the Sunday-to-Saturday week around a date', () => {
    expect(weekOf('2026-11-04')).toEqual([
      '2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07',
    ])
  })
})

it('the Day timeline puts each thing at its time; later today and future days are "to do"', () => {
  const now = new Date(2026, 10, 16, 15, 0)
  const met = createActivityEntry('Met jake', new Date(2026, 10, 16, 23, 0), new Date(2026, 10, 16, 20, 0)) // later today
  const coffee = createActivityEntry('Coffee', new Date(2026, 10, 16, 9, 30)) // added at 9:30, no picked time
  const dishes = createChore({ title: 'Dishes', incentiveCents: 0, needsCheck: false, createdBy: 'mom', dueAt: new Date(2026, 10, 16, 13).toISOString() }, new Date(2026, 10, 16, 8))
  const items = timelineItems('2026-11-16', { dayEntries: [met, coffee], dayChores: [dishes], dayPlanned: [] }, now)
  expect(items.map((item) => [item.text, item.minutes, item.toDo, item.late])).toEqual([
    ['Coffee', 9 * 60 + 30, false, false],
    ['Dishes', 13 * 60, true, true], // due at 1 PM, still open: late
    ['Met jake', 20 * 60, true, false], // planned for 8 PM
  ])
  expect(timelineHours(items)).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22])
})

it('something planned on a future day sits on that day, in All day if it has no time', () => {
  const plan = createActivityEntry('Dentist', new Date(2026, 10, 16, 15), undefined, '2026-11-20')
  expect(plan.date).toBe('2026-11-20')
  const [item] = timelineItems('2026-11-20', { dayEntries: [plan], dayChores: [], dayPlanned: [] }, new Date(2026, 10, 16, 15))
  expect([item.minutes, item.toDo]).toEqual([null, true])
})
