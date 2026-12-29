import { expect, test } from 'vitest'
import { nameWarnings, suggestName } from './docSafety.ts'

test('names start with the date, then what and whose, without characters computers refuse', () => {
  expect(suggestName({ date: '2026-08-15', type: 'Lease', who: 'Apartment 4B', extension: 'PDF' })).toBe('2026-08-15 Lease – Apartment 4B.pdf')
  expect(suggestName({ date: '', type: 'Passport', who: 'Ashvika', extension: '' })).toBe('Passport – Ashvika')
  expect(suggestName({ date: '2026-01-02', type: 'Tax/return: 2025?', who: '', extension: '.pdf' })).toBe('2026-01-02 Tax return 2025.pdf')
})

test('ID-like numbers in a name get a warning', () => {
  expect(nameWarnings({ date: '', type: 'Passport X12345678', who: '', extension: '' })[0]).toContain('ID or account number')
  expect(nameWarnings({ date: '2026-08-15', type: 'Lease', who: 'Apartment 4B', extension: 'pdf' })).toEqual([])
})
