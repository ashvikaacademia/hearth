import { expect, test } from 'vitest'
import { cleanHandle, parsePayHandles, payLink } from './payApps.ts'

test('typed names are tidied, and anything that could bend a link is refused', () => {
  expect(cleanHandle('venmo', ' @Sam-Jones ')).toBe('Sam-Jones')
  expect(cleanHandle('cashApp', '$samj')).toBe('samj')
  expect(cleanHandle('paypal', 'https://paypal.me/samj')).toBe('samj')
  expect(cleanHandle('venmo', '')).toBe('')
  expect(cleanHandle('venmo', 'sam/../evil?x=1')).toBeNull()
  expect(cleanHandle('paypal', 'sam jones')).toBeNull()
  expect(parsePayHandles({ venmo: 'sam-jones', cashApp: 'bad name!', other: 'x' })).toEqual({ venmo: 'sam-jones' })
})

test('each app’s link has the person and the amount filled in', () => {
  expect(payLink('venmo', 'sam-jones', 2000, 'groceries')).toBe('https://venmo.com/?txn=pay&recipients=sam-jones&amount=20.00&note=groceries')
  expect(payLink('cashApp', 'samj', 450, '')).toBe('https://cash.app/$samj/4.50')
  expect(payLink('paypal', 'samj', 2000, '')).toBe('https://paypal.me/samj/20.00USD')
})
