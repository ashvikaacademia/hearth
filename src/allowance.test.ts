import { expect, test } from 'vitest'
import { type Allowance, missingAllowanceEntries, parseAllowance, paydaysThrough } from './allowance.ts'

const weekly: Allowance = {
  id: 'al1', from: 'mom', to: 'sam', amountCents: 500, every: 1, unit: 'week', startDate: '2026-11-02',
  paymentMode: 'Cash', createdAt: '2026-11-02T10:00:00Z',
}
const nameOf = (id: string) => ({ mom: 'Mom', sam: 'Sam' })[id] ?? 'Someone'

test('paydays run from the start up to today', () => {
  expect(paydaysThrough(weekly, '2026-11-16')).toEqual(['2026-11-02', '2026-11-09', '2026-11-16'])
  expect(paydaysThrough(weekly, '2026-11-01')).toEqual([])
})

test('the giver gets money out and the kid money in, each in their own book', () => {
  const momSide = missingAllowanceEntries([weekly], 'mom', new Set(), '2026-11-09', nameOf)
  expect(momSide.map((e) => [e.date, e.direction, e.note])).toEqual([
    ['2026-11-02', 'out', 'Allowance to Sam'],
    ['2026-11-09', 'out', 'Allowance to Sam'],
  ])
  const samSide = missingAllowanceEntries([weekly], 'sam', new Set(), '2026-11-09', nameOf)
  expect(samSide.map((e) => e.note)).toEqual(['Allowance from Mom', 'Allowance from Mom'])
  expect(missingAllowanceEntries([weekly], 'dad', new Set(), '2026-11-09', nameOf)).toEqual([]) // not his
})

test('a payday already in the book is never added again (two tabs, two devices)', () => {
  const first = missingAllowanceEntries([weekly], 'sam', new Set(), '2026-11-16', nameOf)
  const again = missingAllowanceEntries([weekly], 'sam', new Set(first.map((e) => e.id)), '2026-11-16', nameOf)
  expect(again).toEqual([])
})

test('only real allowances are read back', () => {
  expect(parseAllowance(weekly)).toEqual(weekly)
  expect(parseAllowance({ ...weekly, every: 0 })).toBeNull()
  expect(parseAllowance({ ...weekly, paymentMode: 'Bitcoin' })).toBeNull()
})
