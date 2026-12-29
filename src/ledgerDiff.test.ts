import { expect, test } from 'vitest'
import { createActivityEntry, createMoneyEntry } from './entries.ts'
import { diffLedger, hasChanges } from './ledgerDiff.ts'

const walk = createActivityEntry('morning walk', new Date())
const lunch = createMoneyEntry({ amountCents: 900, direction: 'out', paymentMode: 'Card', note: 'lunch' }, new Date())

test('an unchanged ledger needs no writes', () => {
  const ledger = { entries: [walk, lunch], rules: [] }
  expect(hasChanges(diffLedger(ledger, { ...ledger }))).toBe(false)
})

test('only added, edited and removed entries are written', () => {
  const coffee = createMoneyEntry({ amountCents: 400, direction: 'out', paymentMode: 'Cash', note: 'coffee' }, new Date())
  const changes = diffLedger(
    { entries: [walk, lunch], rules: [] },
    { entries: [{ ...lunch, note: 'lunch with Jake' }, coffee], rules: [] },
  )
  expect(changes.putEntries.map((e) => e.id)).toEqual([lunch.id, coffee.id])
  expect(changes.deleteEntryIds).toEqual([walk.id])
})
