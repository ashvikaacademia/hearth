import { expect, test } from 'vitest'
import { choreDate } from './calendarItems.ts'
import {
  type RepeatingChore,
  acceptRequest,
  approveChore,
  catchUpChores,
  choreDebts,
  choreTimes,
  claimChore,
  createChore,
  createRequest,
  doRequestMyself,
  isOverdue,
  markChoreDone,
} from './chores.ts'

const dishes = (incentiveCents: number, needsCheck: boolean) =>
  createChore({ title: 'Dishes', incentiveCents, needsCheck, createdBy: 'mom' }, new Date())

test('a chore that needs a check waits for approval, then is owed', () => {
  const done = markChoreDone(claimChore(dishes(500, true), 'sam'))
  expect(done.status).toBe('waiting')
  expect(approveChore(done).status).toBe('owed')
})

test('a chore the adder does themself skips the check: they would only be checking themself', () => {
  expect(markChoreDone(claimChore(dishes(0, true), 'mom')).status).toBe('done')
  expect(markChoreDone(claimChore(dishes(0, true), 'sam')).status).toBe('waiting') // someone else: still checked
})

test('"I’ll do it": a request becomes the asker’s own, in progress', () => {
  const asked = createRequest('Bake cookies', 'sam', 'mom')
  const mine = doRequestMyself(asked, new Date('2026-12-07T10:00:00Z'))
  expect(mine.status).toBe('claimed')
  expect(mine.claimedBy).toBe('sam')
  expect(mine.claimedAt).toBe('2026-12-07T10:00:00.000Z')
})

test('a chore without a check counts as soon as it is done', () => {
  expect(markChoreDone(claimChore(dishes(500, false), 'sam')).status).toBe('owed')
})

test('a chore without an incentive is simply finished', () => {
  expect(markChoreDone(claimChore(dishes(0, false), 'sam')).status).toBe('done')
})

test('owed chores add up per payer and earner', () => {
  const owed = (title: string, cents: number) =>
    approveChore(markChoreDone(claimChore({ ...dishes(cents, true), title }, 'sam')))
  const [debt] = choreDebts([owed('Dishes', 500), owed('Laundry', 300)])
  expect(debt).toMatchObject({ payerId: 'mom', earnerId: 'sam', totalCents: 800 })
  expect(debt.chores.map((chore) => chore.title)).toEqual(['Dishes', 'Laundry'])
})

const dailyDishes: RepeatingChore = {
  id: 'rep',
  title: 'Dishes',
  incentiveCents: 500,
  needsCheck: true,
  createdBy: 'mom',
  every: 1,
  unit: 'day',
  startDate: '2026-10-20',
  filledThrough: null,
}

test('a repeating chore adds one fresh copy when due', () => {
  const { repeats, newChores } = catchUpChores([dailyDishes], [], '2026-10-26', new Date())
  expect(newChores).toHaveLength(1) // missed days don't pile up
  expect(newChores[0]).toMatchObject({ title: 'Dishes', status: 'open', repeatId: 'rep' })
  expect(repeats[0].filledThrough).toBe('2026-10-26')

  // Same day again: nothing new.
  expect(catchUpChores(repeats, newChores, '2026-10-26', new Date()).newChores).toEqual([])
})

test('no new copy while the last one is still open or in progress; a finished one does not block', () => {
  const [open] = catchUpChores([dailyDishes], [], '2026-10-26', new Date()).newChores
  const checked = { ...dailyDishes, filledThrough: '2026-10-26' }
  expect(catchUpChores([checked], [claimChore(open, 'sam')], '2026-10-27', new Date()).newChores).toEqual([])

  const finished = approveChore(markChoreDone(claimChore(open, 'sam')))
  expect(catchUpChores([checked], [finished], '2026-10-27', new Date()).newChores).toHaveLength(1)
})

test('a weekly chore is not due again until a week has passed', () => {
  const weekly = { ...dailyDishes, unit: 'week' as const, filledThrough: '2026-10-20' }
  expect(catchUpChores([weekly], [], '2026-10-26', new Date()).newChores).toEqual([])
  expect(catchUpChores([weekly], [], '2026-10-27', new Date()).newChores).toHaveLength(1)
})

test('an accepted request is in progress for the person asked, and finishes with nothing owed', () => {
  const request = createRequest('bake cookies', 'sam', 'mom', new Date())
  expect(request).toMatchObject({ status: 'requested', requestedTo: 'mom', incentiveCents: 0 })
  const accepted = acceptRequest(request)
  expect(accepted).toMatchObject({ status: 'claimed', claimedBy: 'mom' })
  expect(markChoreDone(accepted).status).toBe('done')
})

test('a tab still on yesterday leaves a repeating chore filled through today', () => {
  const { repeats } = catchUpChores([dailyDishes], [], '2026-10-26', new Date())
  expect(catchUpChores(repeats, [], '2026-10-25', new Date()).repeats[0].filledThrough).toBe('2026-10-26')
})

test('claiming and finishing record their times, and the calendar puts a chore on the day it was done', () => {
  const chore = createChore({ title: 'Dishes', incentiveCents: 0, needsCheck: false, createdBy: 'mom' }, new Date(2026, 10, 14, 9))
  const claimed = claimChore(chore, 'sam', new Date(2026, 10, 16, 15, 10))
  expect(claimed.claimedAt).toBe(new Date(2026, 10, 16, 15, 10).toISOString())
  const done = markChoreDone(claimed, new Date(2026, 10, 16, 17, 20))
  expect(done).toMatchObject({ status: 'done', doneAt: new Date(2026, 10, 16, 17, 20).toISOString() })
  expect(choreDate(chore)).toBe('2026-11-14') // added
  expect(choreDate(done)).toBe('2026-11-16') // finished
})

test('a due time shows on the chore, and turns overdue once it has passed while still to do', () => {
  const due = new Date(2026, 10, 16, 19, 0).toISOString()
  const chore = createChore({ title: 'Dishes', incentiveCents: 0, needsCheck: false, createdBy: 'mom', dueAt: due }, new Date(2026, 10, 16, 9))
  expect(isOverdue(chore, new Date(2026, 10, 16, 18))).toBe(false)
  expect(isOverdue(chore, new Date(2026, 10, 16, 20))).toBe(true)
  expect(choreTimes(chore, new Date(2026, 10, 16, 20))).toMatch(/^overdue · due 7:00\s?PM$/)
  expect(isOverdue(markChoreDone(claimChore(chore, 'sam'), new Date(2026, 10, 16, 21)), new Date(2026, 10, 16, 22))).toBe(false)
})

test('each copy of a repeating chore is due at its time of day', () => {
  const { newChores } = catchUpChores([{ ...dailyDishes, dueTime: '19:00' }], [], '2026-10-26', new Date())
  expect(newChores[0].dueAt).toBe(new Date('2026-10-26T19:00').toISOString())
})
