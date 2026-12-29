import { expect, test } from 'vitest'
import { createActivityEntry, createMoneyEntry } from './entries.ts'
import { csvCell, ledgerToCsv } from './exportCsv.ts'

test('the CSV has a header, one row per entry oldest first, and signed plain amounts', () => {
  const morning = new Date(2026, 10, 16, 9, 5)
  const evening = new Date(2026, 10, 16, 20, 0)
  const csv = ledgerToCsv([
    createActivityEntry('Met jake', evening),
    createMoneyEntry({ amountCents: 450, direction: 'out', paymentMode: 'Venmo', note: 'Coffee' }, morning),
    createMoneyEntry({ amountCents: 2000, direction: 'out', paymentMode: 'Cash', note: '', loan: { person: 'Sam', action: 'lent' } }, morning),
  ])
  expect(csv.split('\r\n')).toEqual([
    'Date,Time,What,Kind,Amount,Paid by,Loan',
    '2026-11-16,09:05,Coffee,Money out,-4.50,Venmo,',
    '2026-11-16,09:05,,Money out,-20.00,Cash,Lent to Sam',
    '2026-11-16,20:00,Met jake,Did something,,,',
    '',
  ])
})

test('commas and quotes are kept inside one cell, and nothing can run as a spreadsheet formula', () => {
  expect(csvCell('rent, utilities')).toBe('"rent, utilities"')
  expect(csvCell('the "good" coffee')).toBe('"the ""good"" coffee"')
  expect(csvCell('=HYPERLINK("http://bad")')).toBe(`"'=HYPERLINK(""http://bad"")"`)
  expect(csvCell('-5 off')).toBe("'-5 off")
})
