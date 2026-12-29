import { expect, test } from 'vitest'
import { otherReadingLabel, parseQuickEntry, parseQuickLine, swapReading } from './quickEntry.ts'

const now = new Date(2026, 9, 27, 22, 0)

test('"coffee 4.50 venmo 9am" is money out on Venmo at 9 AM', () => {
  const entry = parseQuickEntry('coffee 4.50 venmo 9am', now)
  expect(entry).toMatchObject({ kind: 'money', amountCents: 450, direction: 'out', paymentMode: 'Venmo', note: 'coffee' })
  expect(entry.happenedAt?.getHours()).toBe(9)
})

test('"met jake 8pm" is something done at 8 PM', () => {
  const entry = parseQuickEntry('met jake 8pm', now)
  expect(entry).toMatchObject({ kind: 'activity', text: 'met jake' })
  expect(entry.happenedAt?.getHours()).toBe(20)
})

test('"got paid 200" is money in', () => {
  expect(parseQuickEntry('got paid 200', now)).toMatchObject({ kind: 'money', amountCents: 20000, direction: 'in' })
})

test('"lunch $12 card at 12:30 pm" reads the dollar sign, card and time', () => {
  const entry = parseQuickEntry('lunch $12 card at 12:30 pm', now)
  expect(entry).toMatchObject({ kind: 'money', amountCents: 1200, paymentMode: 'Card', note: 'lunch' })
  expect([entry.happenedAt?.getHours(), entry.happenedAt?.getMinutes()]).toEqual([12, 30])
})

test('a number that is not money stays part of what you did', () => {
  expect(parseQuickEntry('walked 3 miles with sam', now)).toEqual({ kind: 'activity', text: 'walked 3 miles with sam' })
})

test('anything else is saved as something done, never an error', () => {
  expect(parseQuickEntry('finished my homework', now)).toEqual({ kind: 'activity', text: 'finished my homework' })
})

test('commas split one line into several things, but not inside an amount', () => {
  const entries = parseQuickLine('coffee 4.50 venmo, met jake 8pm, rent $1,250 zelle; got paid 200', now)
  expect(entries.map((e) => e.kind)).toEqual(['money', 'activity', 'money', 'money'])
  expect(entries[2]).toMatchObject({ amountCents: 125000, paymentMode: 'Zelle' })
  expect(entries[3]).toMatchObject({ amountCents: 20000, direction: 'in' })
})

test('bad times, stray signs and lone commas are not misread (found by trying to break it)', () => {
  const at = new Date(2026, 10, 16, 14, 0)
  expect(parseQuickLine('met jake 25pm', at)).toEqual([{ kind: 'activity', text: 'met jake 25pm' }])
  expect(parseQuickLine(',,,', at)).toEqual([])
  expect(parseQuickLine('coffee -4.50', at)[0]).toMatchObject({ kind: 'money', amountCents: 450, note: 'coffee' })
})

test('"spent 20 on groceries" is saved as Groceries (found by trying it as a stranger)', () => {
  expect(parseQuickLine('spent 20 on groceries', new Date(2026, 10, 21))[0]).toMatchObject({ kind: 'money', amountCents: 2000, note: 'groceries' })
})

test('a number on its own is money; a number with words that aren’t about money is not', () => {
  const day = new Date(2026, 10, 22)
  expect(parseQuickLine('50', day)[0]).toMatchObject({ kind: 'money', amountCents: 5000, direction: 'out' })
  expect(parseQuickLine('$50', day)[0]).toMatchObject({ kind: 'money', amountCents: 5000 })
  expect(parseQuickLine('50 pushups', day)[0]).toMatchObject({ kind: 'activity' })
})

test('"yesterday" puts the thing on yesterday, and the word isn’t kept (found walking through as a busy user)', () => {
  const at = new Date(2026, 11, 10, 22, 0)
  expect(parseQuickLine('uber $8 yesterday', at)[0]).toMatchObject({ kind: 'money', amountCents: 800, note: 'uber', onDate: '2026-12-09' })
  const ran = parseQuickLine('ran yesterday 7am', at)[0]
  expect(ran).toMatchObject({ kind: 'activity', text: 'ran' })
  expect(ran.happenedAt?.getDate()).toBe(9)
  expect(ran.happenedAt?.getHours()).toBe(7)
})

test('"lunch 12" defaults to 12 PM and offers $12; "lunch 15" is $15 and offers plain words', () => {
  const at = new Date(2026, 11, 10, 22, 0)
  const lunch = parseQuickLine('lunch 12', at)[0]
  expect(lunch).toMatchObject({ kind: 'activity', text: 'lunch' })
  expect(lunch.happenedAt?.getHours()).toBe(12)
  expect(lunch.otherReading).toMatchObject({ kind: 'money', amountCents: 1200, note: 'lunch' })
  expect(otherReadingLabel(lunch.otherReading!)).toBe('Meant $12.00?')
  expect(swapReading(lunch)).toMatchObject({ kind: 'money', amountCents: 1200, otherReading: { kind: 'activity' } })
  expect(parseQuickLine('gym 7', at)[0].happenedAt?.getHours()).toBe(7) // 7 AM, not 7 PM
  expect(parseQuickLine('lunch 15', at)[0]).toMatchObject({ kind: 'money', amountCents: 1500, otherReading: { kind: 'activity', text: 'lunch 15' } })
  expect(parseQuickLine('walked 3 miles with sam', at)[0].otherReading).toBeUndefined() // a number mid-line stays words
})
