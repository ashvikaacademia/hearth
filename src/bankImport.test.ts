import { expect, test } from 'vitest'
import { bankAmount, bankDate, parseCsv, readStatement } from './bankImport.ts'

test('CSV cells can hold commas and quotes', () => {
  expect(parseCsv('a,"b, c","say ""hi"""\r\n1,2,3\n')).toEqual([['a', 'b, c', 'say "hi"'], ['1', '2', '3']])
})

test('bank dates and amounts in the usual shapes', () => {
  expect(bankDate('11/16/2026')).toBe('2026-11-16')
  expect(bankDate('1/5/26')).toBe('2026-01-05')
  expect(bankDate('2026-11-16')).toBe('2026-11-16')
  expect(bankDate('16 Nov')).toBeNull()
  expect(bankAmount('$1,234.56')).toBe(123456)
  expect(bankAmount('(12.00)')).toBe(-1200)
  expect(bankAmount('-4.5')).toBe(-450)
  expect(bankAmount('abc')).toBeNull()
})

test('a one-amount statement (Chase style): negative is money out; bad rows are skipped', () => {
  const csv = 'Transaction Date,Post Date,Description,Category,Type,Amount\n' +
    '11/14/2026,11/15/2026,STARBUCKS #123,Food,Sale,-4.50\n' +
    '11/15/2026,11/15/2026,PAYROLL ACME,Income,Credit,"1,200.00"\n' +
    'Total,,,,,9999\n'
  const result = readStatement(csv)
  if ('error' in result) throw new Error(result.error)
  expect(result.rows.map((row) => [row.date, row.description, row.amountCents, row.direction])).toEqual([
    ['2026-11-14', 'STARBUCKS #123', 450, 'out'],
    ['2026-11-15', 'PAYROLL ACME', 120000, 'in'],
  ])
  expect(result.skipped).toBe(1)
})

test('debit and credit columns, and card statements where spending is positive', () => {
  const split = readStatement('Date,Description,Debit,Credit\n2026-11-14,Rent,1200.00,\n2026-11-15,Refund,,30.00\n')
  if ('error' in split) throw new Error(split.error)
  expect(split.rows.map((row) => [row.description, row.direction])).toEqual([['Rent', 'out'], ['Refund', 'in']])
  const card = readStatement('Date,Description,Amount\n11/14/2026,Groceries,52.10\n', true)
  if ('error' in card) throw new Error(card.error)
  expect(card.rows[0].direction).toBe('out')
})

test('the same file read twice gives the same ids, but two identical coffees in a day stay two', () => {
  const csv = 'Date,Description,Amount\n11/14/2026,Coffee,-4.50\n11/14/2026,Coffee,-4.50\n'
  const first = readStatement(csv)
  const again = readStatement(csv)
  if ('error' in first || 'error' in again) throw new Error('unreadable')
  expect(first.rows.map((row) => row.id)).toEqual(again.rows.map((row) => row.id))
  expect(new Set(first.rows.map((row) => row.id)).size).toBe(2)
})

test('a file without the right columns says what to do', () => {
  expect(readStatement('Name,Phone\nSam,123\n')).toEqual({ error: expect.stringMatching(/Date, Description and Amount/) })
})

test('an OFX / QFX statement is read, with the bank’s own ids so re-imports never double', () => {
  const qfx = [
    'OFXHEADER:100',
    '<OFX><BANKTRANLIST>',
    '<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261117120000[0:GMT]<TRNAMT>-23.40<FITID>A1<NAME>CHIPOTLE &amp; CO</STMTTRN>',
    '<STMTTRN>',
    '<TRNTYPE>CREDIT',
    '<DTPOSTED>20261120',
    '<TRNAMT>950.00',
    '<FITID>A2',
    '<MEMO>Paycheck',
    '</STMTTRN>',
    '<STMTTRN><DTPOSTED>bad<TRNAMT>1<FITID>A3</STMTTRN>',
    '</BANKTRANLIST></OFX>',
  ].join('\n')
  const result = readStatement(qfx, true) // the "positive spending" switch is ignored for OFX
  if ('error' in result) throw new Error(result.error)
  expect(result.rows.map((row) => [row.date, row.description, row.amountCents, row.direction])).toEqual([
    ['2026-11-17', 'CHIPOTLE & CO', 2340, 'out'],
    ['2026-11-20', 'Paycheck', 95000, 'in'],
  ])
  expect(result.skipped).toBe(1)
  const again = readStatement(qfx)
  if ('error' in again) throw new Error(again.error)
  expect(again.rows.map((row) => row.id)).toEqual(result.rows.map((row) => row.id))
})
