import { expect, test } from 'vitest'
import { createActivityEntry, formatCents, parseAmountToCents, parseSavedEntry, pickedTime } from './entries.ts'

test('amounts are read as whole cents', () => {
  expect(parseAmountToCents('12')).toBe(1200)
  expect(parseAmountToCents('12.5')).toBe(1250)
  expect(parseAmountToCents('$1,250.99')).toBe(125099)
  expect(parseAmountToCents(' 0.10 ')).toBe(10)
})

test('amounts that are not positive or have too many decimals are refused', () => {
  for (const input of ['', 'abc', '0', '-5', '12.345', '1.2.3', '2000000']) {
    expect(parseAmountToCents(input)).toBeNull()
  }
})

test('cents are shown as dollars', () => {
  expect(formatCents(1250)).toBe('$12.50')
  expect(formatCents(125099)).toBe('$1,250.99')
})

test('entries saved before money existed load as activities', () => {
  const saved = { id: 'a', date: '2026-10-16', createdAt: '2026-10-16T20:00:00.000Z', text: 'met with Jake' }
  expect(parseSavedEntry(saved)).toEqual({ ...saved, kind: 'activity' })
})

test('a saved money entry with an unknown payment mode is ignored', () => {
  const saved = {
    id: 'm',
    date: '2026-10-16',
    createdAt: '2026-10-16T20:00:00.000Z',
    kind: 'money',
    amountCents: 500,
    direction: 'out',
    paymentMode: 'Bitcoin',
    note: '',
  }
  expect(parseSavedEntry(saved)).toBeNull()
})

test('a picked time keeps today’s date; an empty time means none was picked', () => {
  const now = new Date(2026, 9, 27, 22, 15)
  const eightPm = pickedTime('20:00', now)!
  expect([eightPm.getDate(), eightPm.getHours(), eightPm.getMinutes()]).toEqual([27, 20, 0])
  expect(pickedTime('', now)).toBeUndefined()
})

test('an entry keeps both when it was added and when it happened', () => {
  const now = new Date(2026, 9, 27, 22, 15)
  const entry = createActivityEntry('met with Jake', now, pickedTime('20:00', now))
  expect(entry.createdAt).toBe(now.toISOString())
  expect(entry.happenedAt).toBe(new Date(2026, 9, 27, 20, 0).toISOString())
  expect('happenedAt' in createActivityEntry('walk', now)).toBe(false)
})

test('a comma only counts as a thousands separator, so "4,50" is not $450', () => {
  expect(parseAmountToCents('4,50')).toBeNull()
  expect(parseAmountToCents('1,2,3')).toBeNull()
  expect(parseAmountToCents('1,250')).toBe(125_000)
  expect(parseAmountToCents('$12,345.60')).toBe(1_234_560)
})
