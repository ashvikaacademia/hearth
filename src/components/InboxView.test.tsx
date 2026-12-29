import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { InboxView } from './InboxView.tsx'

afterEach(cleanup)

test('opening the Inbox marks messages read, and OK clears one', async () => {
  const inbox = {
    items: [{ id: 'm1', kind: 'removed' as const, circleId: 'c1', circleName: 'friends', fromName: 'Mom', createdAt: new Date(), read: false, readAt: null }],
    unread: 1,
    markAllRead: vi.fn(),
    dismiss: vi.fn(),
    clearAfterDays: 7 as const,
    setClearAfterDays: vi.fn(),
    askForMoney: vi.fn(),
    answerMoneyAsk: vi.fn(),
  }
  render(<InboxView inbox={inbox} />)
  expect(screen.getByText('Mom removed you from friends.')).toBeTruthy()
  expect(inbox.markAllRead).toHaveBeenCalledTimes(1)
  await userEvent.setup().click(screen.getByRole('button', { name: 'OK, clear "Mom removed you from friends."' }))
  expect(inbox.dismiss).toHaveBeenCalledWith('m1')
})

test('an empty Inbox says so', () => {
  render(
    <InboxView
      inbox={{ items: [], unread: 0, markAllRead: vi.fn(), dismiss: vi.fn(), clearAfterDays: 7, setClearAfterDays: vi.fn(), askForMoney: vi.fn(), answerMoneyAsk: vi.fn() }}
    />,
  )
  expect(screen.getByText(/Nothing here/)).toBeTruthy()
})

test('the Inbox says when read messages clear, and points to Profile', () => {
  render(
    <InboxView inbox={{ items: [], unread: 0, markAllRead: vi.fn(), dismiss: vi.fn(), clearAfterDays: 7, setClearAfterDays: vi.fn(), askForMoney: vi.fn(), answerMoneyAsk: vi.fn() }} />,
  )
  expect(screen.getByText(/clear themselves after 7 days\. Change it in your Profile/)).toBeTruthy()
})

test('a money ask can be sent to someone in the circle, and one I got can be marked Fulfilled or Denied', async () => {
  const user = userEvent.setup()
  const askForMoney = vi.fn(() => Promise.resolve())
  const answerMoneyAsk = vi.fn(() => Promise.resolve())
  const ask = {
    id: 'a1',
    kind: 'moneyAsk' as const,
    circleId: 'c1',
    circleName: 'home',
    fromUid: 'alex',
    fromName: 'Alex',
    amountCents: 2000,
    note: 'groceries',
    answer: null,
    createdAt: new Date(),
    read: true,
    readAt: null,
  }
  render(
    <InboxView
      inbox={{ items: [ask], unread: 0, markAllRead: vi.fn(), dismiss: vi.fn(), clearAfterDays: 7, setClearAfterDays: vi.fn(), askForMoney, answerMoneyAsk }}
      others={[{ id: 'alex', name: 'Alex', role: 'partner' }]}
    />,
  )
  expect(screen.getByText('Alex asked you for $20.00 for groceries.')).toBeTruthy()
  await user.selectOptions(screen.getByLabelText('Sent by'), 'Cash')
  await user.click(screen.getByRole('button', { name: 'Fulfilled' }))
  expect(answerMoneyAsk).toHaveBeenCalledWith(ask, 'fulfilled', 'Cash')

  await user.type(screen.getByLabelText('Amount'), '12.50')
  await user.type(screen.getByLabelText('For (optional)'), 'pizza')
  await user.click(screen.getByRole('button', { name: 'Send ask' }))
  expect(askForMoney).toHaveBeenCalledWith('alex', 1250, 'pizza')
  expect(await screen.findByText(/Asked Alex/)).toBeTruthy()
})

test('an invite sent to my email opens the usual join screen', () => {
  const invite = {
    id: 'e1', kind: 'invite' as const, code: 'AB34KQ', circleId: 'c1', circleName: 'Jain family', fromName: 'Mom',
    createdAt: new Date(), read: false, readAt: null,
  }
  render(
    <InboxView
      inbox={{ items: [invite], unread: 1, markAllRead: vi.fn(), dismiss: vi.fn(), clearAfterDays: 7, setClearAfterDays: vi.fn(), askForMoney: vi.fn(), answerMoneyAsk: vi.fn() }}
    />,
  )
  expect(screen.getByText('Mom invited you to join Jain family.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Open' }).getAttribute('href')).toBe('#join=AB34KQ')
})

test('reminders show first, a late one stands out, and there is nothing to clear', () => {
  render(
    <InboxView
      inbox={{
        items: [],
        reminders: [
          { id: 'r1', text: 'Trash is overdue (it was due 9:00 AM).', urgent: true },
          { id: 'r2', text: 'Rent: $1,200.00 goes out tomorrow.', urgent: false },
        ],
        unread: 2, markAllRead: vi.fn(), dismiss: vi.fn(), clearAfterDays: 7, setClearAfterDays: vi.fn(), askForMoney: vi.fn(), answerMoneyAsk: vi.fn(),
      }}
    />,
  )
  const reminders = screen.getByRole('list', { name: 'Reminders' })
  expect(reminders.textContent).toContain('Trash is overdue')
  expect(screen.getByText('Trash is overdue (it was due 9:00 AM).').className).toContain('chore-overdue')
  expect(screen.getByText(/No messages/)).toBeTruthy()
})

test('a chore can be claimed from its Inbox note; if someone was quicker, it says so', async () => {
  const user = userEvent.setup()
  const actOnChore = vi.fn(() => Promise.resolve('taken' as const))
  const note = {
    id: 'n1', kind: 'choreAdded' as const, circleId: 'c1', circleName: 'Home', fromName: 'Mom', note: 'Dishes', choreId: 'ch1',
    createdAt: new Date(), read: true, readAt: null,
  }
  render(
    <InboxView
      inbox={{ items: [note], unread: 0, markAllRead: vi.fn(), dismiss: vi.fn(), clearAfterDays: 7, setClearAfterDays: vi.fn(), askForMoney: vi.fn(), answerMoneyAsk: vi.fn(), actOnChore }}
    />,
  )
  await user.click(screen.getByRole('button', { name: 'Claim' }))
  expect(actOnChore).toHaveBeenCalledWith(note, 'claim')
  expect(await screen.findByText('Someone already claimed it.')).toBeTruthy()
})

test('a request has only Accept and Decline (no OK), and answering it clears it from the Inbox', async () => {
  const user = userEvent.setup()
  const actOnChore = vi.fn(() => Promise.resolve('done' as const))
  const dismiss = vi.fn()
  const request = {
    id: 'r1', kind: 'choreRequest' as const, circleId: 'c1', circleName: 'Home', fromName: 'Sam', note: 'Bake cookies', choreId: 'ch2',
    createdAt: new Date(), read: true, readAt: null,
  }
  render(
    <InboxView
      inbox={{ items: [request], unread: 0, markAllRead: vi.fn(), dismiss, clearAfterDays: 7, setClearAfterDays: vi.fn(), askForMoney: vi.fn(), answerMoneyAsk: vi.fn(), actOnChore }}
    />,
  )
  expect(screen.queryByRole('button', { name: /^OK/ })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Accept' }))
  expect(actOnChore).toHaveBeenCalledWith(request, 'accept')
  expect(dismiss).toHaveBeenCalledWith('r1')
})
