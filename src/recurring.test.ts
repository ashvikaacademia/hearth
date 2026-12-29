import { expect, test } from 'vitest'
import { type RecurringRule, catchUpRules, describeSchedule, isValidDateKey, occurrenceDate } from './recurring.ts'

function rule(overrides: Partial<RecurringRule>): RecurringRule {
  return {
    id: 'r',
    amountCents: 200000,
    direction: 'in',
    paymentMode: 'Zelle',
    note: 'salary',
    every: 1,
    unit: 'month',
    startDate: '2026-10-01',
    endDate: null,
    filledThrough: null,
    ...overrides,
  }
}

test('monthly rules keep their day, or use the last day of a shorter month', () => {
  const endOfMonth = rule({ startDate: '2026-01-31' })
  expect([0, 1, 2].map((n) => occurrenceDate(endOfMonth, n))).toEqual(['2026-01-31', '2026-02-28', '2026-03-31'])
})

test('every 2 weeks, every 2 days and every 6 months step correctly', () => {
  expect(occurrenceDate(rule({ unit: 'week', every: 2 }), 1)).toBe('2026-10-15')
  expect(occurrenceDate(rule({ unit: 'day', every: 2 }), 3)).toBe('2026-10-07')
  expect(occurrenceDate(rule({ every: 6 }), 1)).toBe('2027-04-01')
})

test('days Hearth was closed are filled in, and running again adds nothing twice', () => {
  const first = catchUpRules([rule({ unit: 'week' })], '2026-10-19')
  expect(first.newEntries.map((entry) => entry.date)).toEqual(['2026-10-01', '2026-10-08', '2026-10-15'])

  const again = catchUpRules(first.rules, '2026-10-19')
  expect(again.newEntries).toEqual([])

  const nextWeek = catchUpRules(first.rules, '2026-10-22')
  expect(nextWeek.newEntries.map((entry) => entry.date)).toEqual(['2026-10-22'])
})

test('nothing is added after the end date or before the start date', () => {
  const ended = catchUpRules([rule({ unit: 'week', endDate: '2026-10-10' })], '2026-12-01')
  expect(ended.newEntries.map((entry) => entry.date)).toEqual(['2026-10-01', '2026-10-08'])

  const future = catchUpRules([rule({ startDate: '2026-11-01' })], '2026-10-19')
  expect(future.newEntries).toEqual([])
})

test('added entries carry the rule’s details', () => {
  const [entry] = catchUpRules([rule({})], '2026-10-01').newEntries
  expect(entry).toMatchObject({ kind: 'money', amountCents: 200000, direction: 'in', note: 'salary', ruleId: 'r' })
})

test('schedules read naturally', () => {
  expect(describeSchedule(rule({ unit: 'week', every: 2 }))).toBe('every 2 weeks from Oct 1, 2026')
  expect(describeSchedule(rule({ endDate: '2027-04-01' }))).toBe('every month from Oct 1, 2026 until Apr 1, 2027')
})

test('impossible dates are rejected', () => {
  expect(isValidDateKey('2026-02-30')).toBe(false)
  expect(isValidDateKey('2026-02-28')).toBe(true)
})

test('yearly rules repeat on the same date, and Feb 29 falls back to Feb 28', () => {
  expect(occurrenceDate(rule({ unit: 'year' }), 1)).toBe('2027-10-01')
  expect(occurrenceDate(rule({ unit: 'year', startDate: '2028-02-29' }), 1)).toBe('2029-02-28')
  expect(describeSchedule(rule({ unit: 'year' }))).toBe('every year from Oct 1, 2026')
})

test('the same rule and date always make the same entry id, so two devices cannot double it', () => {
  const first = catchUpRules([rule({})], '2026-10-01').newEntries[0]
  const second = catchUpRules([rule({})], '2026-10-01').newEntries[0]
  expect(first.id).toBe('r_2026-10-01')
  expect(second.id).toBe(first.id)
})

test('a tab still on yesterday never sets "filled through" back, so two tabs can’t undo each other forever', () => {
  const caughtUpToday = catchUpRules([rule({ unit: 'week' })], '2026-10-19').rules
  const staleTab = catchUpRules(caughtUpToday, '2026-10-18')
  expect(staleTab.rules[0].filledThrough).toBe('2026-10-19')
  expect(staleTab.newEntries).toEqual([])
})
