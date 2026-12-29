import { expect, test } from 'vitest'
import { createPayback, createSharedExpense, parseSharedEntry, sharedDebts, sharesOf } from './sharedBook.ts'

const now = new Date(2026, 10, 16)

test('an expense that isn’t split is only noted: nobody owes anything', () => {
  expect(createSharedExpense(5000, 'Rent', 'mom', [], now).splitWith).toEqual([])
  expect(createSharedExpense(5000, 'Rent', 'mom', ['mom'], now).splitWith).toEqual([]) // only yourself
  expect(sharedDebts([createSharedExpense(5000, 'Rent', 'mom', [], now)])).toEqual([])
})

test('a split is equal, and the leftover cent stays with whoever paid', () => {
  const groceries = createSharedExpense(1000, 'Groceries', 'mom', ['mom', 'dad', 'priya'], now)
  expect(Object.fromEntries(sharesOf(groceries))).toEqual({ dad: 333, priya: 333 })
})

test('debts net out between two people, and a payback settles them', () => {
  const rent = createSharedExpense(2000, 'Rent', 'mom', ['mom', 'dad'], now) // dad owes mom 10
  const pizza = createSharedExpense(600, 'Pizza', 'dad', ['mom', 'dad'], now) // mom owes dad 3
  expect(sharedDebts([rent, pizza])).toEqual([{ from: 'dad', to: 'mom', cents: 700 }])
  expect(sharedDebts([rent, pizza, createPayback(700, 'dad', 'mom', now)])).toEqual([])
})

test('only real shared entries are read back', () => {
  const rent = createSharedExpense(2000, 'Rent', 'mom', ['mom', 'dad'], now)
  expect(parseSharedEntry(rent)).toEqual(rent)
  expect(parseSharedEntry({ ...rent, amountCents: -5 })).toBeNull()
  expect(parseSharedEntry({ ...rent, date: 'yesterday' })).toBeNull()
})
