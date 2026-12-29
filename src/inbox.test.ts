import { expect, test } from 'vitest'
import { answersToRecord, inboxText, itemsToClear, popupText, moneyEntryForAsk, timeAgo, unreadCount } from './inbox.ts'

test('inbox messages say what happened, in a short sentence', () => {
  expect(inboxText({ kind: 'removed', circleName: 'friends', fromName: 'Mom' })).toBe('Mom removed you from friends.')
  expect(inboxText({ kind: 'joined', circleName: 'friends', fromName: 'Sam' })).toBe('Sam joined friends.')
  expect(inboxText({ kind: 'ended', circleName: 'friends', fromName: 'Mom' })).toBe(
    'Mom removed the circle friends. Its chores are kept as history.',
  )
})

test('the unread count and "time ago"', () => {
  const now = new Date(2026, 10, 8, 12, 0)
  const item = (read: boolean) => ({ id: 'x', kind: 'joined' as const, circleId: 'c1', circleName: 'c', fromName: 'S', createdAt: now, read, readAt: null })
  expect(unreadCount([item(false), item(true), item(false)])).toBe(2)
  expect(timeAgo(new Date(2026, 10, 8, 11, 59, 30), now)).toBe('just now')
  expect(timeAgo(new Date(2026, 10, 8, 11, 55), now)).toBe('5 min ago')
  expect(timeAgo(new Date(2026, 10, 8, 9, 0), now)).toBe('3 h ago')
  expect(timeAgo(new Date(2026, 10, 7, 12, 0), now)).toBe('1 day ago')
})

test('read messages clear after the chosen days; unread ones never do; Never keeps all', () => {
  const now = new Date(2026, 10, 10, 12, 0)
  const base = { kind: 'joined' as const, circleId: 'c1', circleName: 'c', fromName: 'S', createdAt: new Date(2026, 10, 1) }
  const oldRead = { ...base, id: 'old', read: true, readAt: new Date(2026, 10, 2) } // read 8 days ago
  const newRead = { ...base, id: 'new', read: true, readAt: new Date(2026, 10, 9, 12, 0) } // read 1 day ago
  const unread = { ...base, id: 'unread', read: false, readAt: null }
  const items = [oldRead, newRead, unread]
  expect(itemsToClear(items, 7, now).map((item) => item.id)).toEqual(['old'])
  expect(itemsToClear(items, 1, now).map((item) => item.id)).toEqual(['old'])
  expect(itemsToClear(items, 10, now)).toEqual([])
  expect(itemsToClear(items, null, now)).toEqual([])
})

test('a fulfilled ask is money out for the sender and money in for the asker, with the same id so it never doubles', () => {
  const ask = {
    id: 'a1', kind: 'moneyAsk' as const, circleId: 'c1', circleName: 'home', fromName: 'Alex', amountCents: 2000,
    note: 'groceries', createdAt: new Date(), read: true, readAt: null,
  }
  const sent = moneyEntryForAsk(ask, 'sent', 'Venmo', new Date())
  expect(sent).toMatchObject({ id: 'ask_a1', kind: 'money', direction: 'out', amountCents: 2000, paymentMode: 'Venmo', note: 'Sent to Alex: groceries' })

  const reply = { ...ask, id: 'r1', kind: 'moneyAnswer' as const, fromName: 'Mom', answer: 'fulfilled' as const, paymentMode: 'Zelle' as const }
  expect(answersToRecord([reply], new Set())).toEqual([reply])
  expect(answersToRecord([reply], new Set(['ask_r1']))).toEqual([]) // already in my money
  expect(answersToRecord([{ ...reply, recorded: true }], new Set())).toEqual([])
  expect(answersToRecord([{ ...reply, answer: 'denied' as const }], new Set())).toEqual([])
  expect(moneyEntryForAsk(reply, 'received', 'Zelle', new Date())).toMatchObject({ direction: 'in', note: 'From Mom: groceries' })
  expect(inboxText(reply)).toBe('Mom sent the $20.00 you asked for by Zelle.')
})

test('a hand-over note tells the new owner what they can now do', () => {
  expect(inboxText({ kind: 'handedOver', circleName: 'Jain family', fromName: 'Mom' })).toBe(
    'Mom handed Jain family over to you. You now decide who can invite, and can remove it.',
  )
})

test('chore pay reads plainly and goes into my money as money in', () => {
  const pay = {
    id: 'p1', kind: 'chorePaid' as const, circleId: 'c1', circleName: 'home', fromName: 'Mom', amountCents: 400,
    note: 'Dishes, Trash', paymentMode: 'Cash' as const, createdAt: new Date(), read: false, readAt: null,
  }
  expect(inboxText(pay)).toBe('Mom paid you $4.00 by Cash for Dishes, Trash.')
  expect(answersToRecord([pay], new Set())).toEqual([pay])
  expect(moneyEntryForAsk(pay, 'received', 'Cash', new Date())).toMatchObject({
    id: 'ask_p1', direction: 'in', amountCents: 400, note: 'Chore pay from Mom: Dishes, Trash',
  })
})

test('chore notes read plainly', () => {
  expect(inboxText({ kind: 'choreAdded', circleName: 'Jain family', fromName: 'Mom', note: 'Dishes', amountCents: 200 })).toBe(
    'Mom added Dishes ($2.00) in Jain family.',
  )
  expect(inboxText({ kind: 'choreRequest', circleName: 'Jain family', fromName: 'Sam', note: 'Bake cookies' })).toBe(
    'Sam asked you: Bake cookies.',
  )
})

test('pop-ups read like a messaging app: who and what as the title, the detail below', () => {
  const base = { circleName: 'Home', fromName: 'Sam', note: 'Bake cookies for my bake sale' }
  expect(popupText({ ...base, kind: 'choreRequest' })).toEqual({ title: 'Sam asked you', body: 'Bake cookies for my bake sale' })
  expect(popupText({ ...base, kind: 'chorePaid', note: 'Dishes', amountCents: 500, paymentMode: 'Venmo' })).toEqual({
    title: 'Sam paid you $5.00',
    body: 'For Dishes by Venmo',
  })
  expect(popupText({ ...base, kind: 'joined' })).toEqual({ title: 'Home', body: 'Sam joined Home.' })
})
