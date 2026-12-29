import { expect, test } from 'vitest'
import { LOAN_ACTIONS, type LoanAction, createMoneyEntry } from './entries.ts'
import { balancesByPerson } from './loans.ts'

function loan(person: string, action: LoanAction, dollars: number) {
  return createMoneyEntry(
    { amountCents: dollars * 100, direction: LOAN_ACTIONS[action], paymentMode: 'Cash', note: '', loan: { person, action } },
    new Date(),
  )
}

test('lending and borrowing with the same person become one row with a net', () => {
  const [jake] = balancesByPerson([loan('Jake', 'lent', 20), loan('jake ', 'borrowed', 5)])
  expect(jake).toEqual({ person: 'Jake', gaveCents: 2000, gotCents: 500, netCents: 1500 })
})

test('partial paybacks lower what is owed, and a full payback settles it', () => {
  const entries = [loan('Nancy', 'borrowed', 30), loan('Nancy', 'paidBack', 10)]
  expect(balancesByPerson(entries)[0].netCents).toBe(-2000)
  expect(balancesByPerson([...entries, loan('Nancy', 'paidBack', 20)])[0].netCents).toBe(0)
})

test('ordinary money entries are not loans', () => {
  const groceries = createMoneyEntry(
    { amountCents: 1200, direction: 'out', paymentMode: 'Card', note: 'groceries' },
    new Date(),
  )
  expect(balancesByPerson([groceries])).toEqual([])
  expect('loan' in groceries).toBe(false)
})
