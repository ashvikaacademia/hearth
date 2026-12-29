import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import { localDateKey } from './entries.ts'

// These tests run the in-browser demo and never talk to the real Firebase project.
vi.mock('./firebase.ts', () => ({ auth: {}, db: {}, firebaseConfigured: true }))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear() // each test starts on Today
})

afterEach(() => {
  cleanup()
})

// The detailed forms under "More options" on Today.
function moreOptions() {
  return within(screen.getByRole('region', { name: 'More options' }))
}

// Opens the detailed forms under "More options" on Today, if they aren't open already.
async function openMoreOptions() {
  await goTo('Today')
  // Closed at first, so Today shows one Add; opening them stays open while you're on Today.
  const open = screen.queryByRole('button', { name: 'More options' })
  if (open) await userEvent.setup().click(open)
}

// The one-line quick add form's Add button.
function quickAddButton() {
  return within(screen.getByRole('form', { name: 'Quick add' })).getByRole('button', { name: 'Add' })
}

async function addEntry(text: string) {
  const user = userEvent.setup()
  await openMoreOptions()
  await user.type(screen.getByLabelText('What did you do?'), text)
  await user.click(moreOptions().getByRole('button', { name: 'Add' }))
}

test('shows an empty snapshot before anything is logged', () => {
  render(<App />)
  expect(screen.getByText(/Nothing logged yet today/)).toBeTruthy()
})

test('a typed entry appears in today’s snapshot and clears the box', async () => {
  render(<App />)
  await addEntry('met with Jake')

  expect(screen.getByText('Met with Jake')).toBeTruthy()
  expect(screen.queryByText(/Nothing logged yet today/)).toBeNull()
  expect((screen.getByLabelText('What did you do?') as HTMLInputElement).value).toBe('')
})

test('entries are still there after the app is closed and reopened', async () => {
  const firstVisit = render(<App />)
  await addEntry('went grocery shopping')
  firstVisit.unmount()

  render(<App />)
  expect(screen.getByText('Went grocery shopping')).toBeTruthy()
})

test('a blank entry is rejected with a message', async () => {
  render(<App />)
  await addEntry('   ')

  expect(screen.getByRole('alert').textContent).toBe('Type what you did first.')
  expect(screen.getByText(/Nothing logged yet today/)).toBeTruthy()
})

test('removing an entry asks first: Keep (or Escape) keeps it, Yes, remove takes it out', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addEntry('visited Nancy')
  const removeButton = () => screen.getByRole('button', { name: 'Remove "Visited Nancy"' })

  // The popup opens with Keep focused, so Enter can't delete by accident.
  await user.click(removeButton())
  const popup = screen.getByRole('alertdialog', { name: 'Remove "Visited Nancy"?' })
  expect(within(popup).getByText('This can’t be undone.')).toBeTruthy()
  expect(document.activeElement).toBe(within(popup).getByRole('button', { name: 'Keep' }))
  await user.keyboard('{Enter}')
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(screen.getByText('Visited Nancy')).toBeTruthy()

  await user.click(removeButton())
  await user.keyboard('{Escape}')
  expect(screen.getByText('Visited Nancy')).toBeTruthy()

  await user.click(removeButton())
  await user.click(screen.getByRole('button', { name: 'Yes, remove' }))
  expect(screen.queryByText('Visited Nancy')).toBeNull()
})

test('an entry from another day is not shown in today’s snapshot', () => {
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  localStorage.setItem(
    'hearth.entries.v1',
    JSON.stringify([
      {
        id: 'old',
        date: localDateKey(yesterday),
        createdAt: yesterday.toISOString(),
        text: 'finished my homework',
      },
    ]),
  )

  render(<App />)
  expect(screen.queryByText('finished my homework')).toBeNull()
})

test('the day key uses the local calendar day, not the UTC one', () => {
  const lateEvening = new Date(2026, 9, 13, 23, 30)
  expect(localDateKey(lateEvening)).toBe('2026-10-13')
})

// The list of today's entries (opens the Today page first).
async function todaysList() {
  await goTo('Today')
  return within(screen.getByRole('list', { name: "Today's entries" }))
}

// Text of something on the Money page, such as the balance (opens the Money page first).
async function moneyText(testId: string) {
  await goTo('Money')
  return screen.getByTestId(testId).textContent
}

// The In and Out boxes, e.g. "In +$12.00 | Out −$5.00".
async function todayParts() {
  return `${await moneyText('chip-in')} | ${await moneyText('chip-out')}`
}

async function addMoney(amount: string, options: { direction?: 'In' | 'Out'; mode?: string; note?: string } = {}) {
  const user = userEvent.setup()
  await openMoreOptions()
  await user.click(within(screen.getByRole('group', { name: 'Kind of entry' })).getByRole('button', { name: 'Money' }))
  await user.type(screen.getByLabelText('Amount ($)'), amount)
  if (options.direction) await user.click(screen.getByRole('button', { name: options.direction }))
  if (options.mode) await user.selectOptions(screen.getByLabelText('Paid with'), options.mode)
  if (options.note) await user.type(screen.getByLabelText('Note (optional)'), options.note)
  await user.click(moreOptions().getByRole('button', { name: 'Add' }))
}

test('a money entry shows its amount, payment mode and today’s total', async () => {
  render(<App />)
  await addMoney('12', { note: 'groceries' })
  expect((screen.getByLabelText('Amount ($)') as HTMLInputElement).value).toBe('')

  expect(screen.getByText('Groceries')).toBeTruthy()
  expect((await todaysList()).getByText('−$12.00')).toBeTruthy()
  expect((await todaysList()).getByText(/^Card ·/)).toBeTruthy()
  expect(await todayParts()).toBe('In$0.00 | Out−$12.00') // no sign on a zero amount
})

test('money in and out are totalled separately', async () => {
  render(<App />)
  await addMoney('20.50', { direction: 'In', mode: 'Venmo', note: 'paid back by Jake' })
  await addMoney('4.25', { mode: 'Cash', note: 'coffee' })

  expect(await todayParts()).toBe('In+$20.50 | Out−$4.25')
  expect((await todaysList()).getByText(/^Venmo ·/)).toBeTruthy()
})

test('the same amount in and out shows both, not a total of zero', async () => {
  render(<App />)
  await addMoney('12', { direction: 'In', note: 'paid back by Jake' })
  await addMoney('12', { note: 'dinner' })

  expect((await todaysList()).getByText('+$12.00')).toBeTruthy()
  expect((await todaysList()).getByText('−$12.00')).toBeTruthy()
  expect(await todayParts()).toBe('In+$12.00 | Out−$12.00')
})

test('a money entry is still there after reopening', async () => {
  const firstVisit = render(<App />)
  await addMoney('9.99', { mode: 'Zelle', note: 'phone bill' })
  firstVisit.unmount()

  render(<App />)
  expect(screen.getByText('Phone bill')).toBeTruthy()
  expect((await todaysList()).getByText('−$9.99')).toBeTruthy()
})

test('an amount that is not a positive number is rejected', async () => {
  render(<App />)
  await addMoney('-5')

  expect(screen.getByRole('alert').textContent).toBe('Enter an amount above $0, like 12 or 12.50.')
  expect(screen.getByText(/Nothing logged yet today/)).toBeTruthy()
})

test('the balance is all-time in minus out, and goes negative when more went out', async () => {
  render(<App />)
  expect((await moneyText('balance'))).toBe('$0.00')

  await addMoney('20', { direction: 'In' })
  await addMoney('32.50')

  expect((await moneyText('balance'))).toBe('−$12.50')
  expect((await moneyText('today-change'))).toBe('−$12.50 today')
})

test('the balance counts earlier days but today’s change does not', async () => {
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  localStorage.setItem(
    'hearth.entries.v1',
    JSON.stringify([
      {
        id: 'pay',
        date: localDateKey(yesterday),
        createdAt: yesterday.toISOString(),
        kind: 'money',
        amountCents: 10000,
        direction: 'in',
        paymentMode: 'Zelle',
        note: 'salary',
      },
    ]),
  )
  render(<App />)
  await addMoney('8')

  expect((await moneyText('balance'))).toBe('$92.00')
  expect((await moneyText('today-change'))).toBe('−$8.00 today')
})

async function openRuleForm() {
  await goTo('Money')
  await userEvent.setup().click(screen.getByRole('button', { name: '+ Add a repeating entry' }))
  return within(screen.getByRole('form', { name: 'New repeating entry' }))
}

test('a repeating entry starting today is added now and listed under Repeating', async () => {
  render(<App />)
  const form = await openRuleForm()
  const user = userEvent.setup()
  await user.type(form.getByLabelText('Amount ($)'), '2000')
  await user.type(form.getByLabelText('Note (optional)'), 'salary')
  await user.click(form.getByRole('button', { name: 'Save' }))

  expect((await todaysList()).getByText('Salary')).toBeTruthy()
  expect((await todaysList()).getByText(/Repeating/)).toBeTruthy()
  expect((await moneyText('balance'))).toBe('$2,000.00')
  const rules = within(screen.getByRole('list', { name: 'Repeating entries' }))
  expect(rules.getByText(/every month from/)).toBeTruthy()
})

test('a repeating entry with a past start date fills in the days it missed, once', async () => {
  const twoWeeksAgo = new Date()
  twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14)
  const firstVisit = render(<App />)
  const form = await openRuleForm()
  const user = userEvent.setup()
  await user.type(form.getByLabelText('Amount ($)'), '10')
  await user.click(form.getByRole('button', { name: 'Out' }))
  await user.clear(form.getByLabelText('Repeat every'))
  await user.type(form.getByLabelText('Repeat every'), '7')
  await user.selectOptions(form.getByLabelText('Repeat unit'), 'days')
  fireEvent.change(form.getByLabelText('Starts'), { target: { value: localDateKey(twoWeeksAgo) } })
  await user.click(form.getByRole('button', { name: 'Save' }))

  // Two weeks ago, one week ago, and today.
  expect((await moneyText('balance'))).toBe('−$30.00')
  firstVisit.unmount()

  render(<App />)
  expect((await moneyText('balance'))).toBe('−$30.00')
})

test('the repeating form refuses a zero interval and an end before the start', async () => {
  render(<App />)
  const form = await openRuleForm()
  const user = userEvent.setup()
  await user.type(form.getByLabelText('Amount ($)'), '5')
  await user.clear(form.getByLabelText('Repeat every'))
  await user.type(form.getByLabelText('Repeat every'), '0')
  fireEvent.change(form.getByLabelText('Ends (optional)'), { target: { value: '2000-01-01' } })
  await user.click(form.getByRole('button', { name: 'Save' }))

  expect(form.getByText('Enter a whole number from 1 to 365.')).toBeTruthy()
  expect(form.getByText('The end date must be on or after the start date.')).toBeTruthy()
  expect(screen.getByText('No repeating entries yet.')).toBeTruthy()
})

test('stopping a repeating entry keeps what it already added', async () => {
  render(<App />)
  const form = await openRuleForm()
  const user = userEvent.setup()
  await user.type(form.getByLabelText('Amount ($)'), '50')
  await user.type(form.getByLabelText('Note (optional)'), 'allowance')
  await user.click(form.getByRole('button', { name: 'Save' }))
  await user.click(screen.getByRole('button', { name: 'Stop "Allowance"' }))

  expect(screen.getByText('No repeating entries yet.')).toBeTruthy()
  expect((await todaysList()).getByText('Allowance')).toBeTruthy()
})

// Saves money entries for days before today, as if they'd been logged then.
function seedPastMoney(items: { daysAgo: number; cents: number; direction: 'in' | 'out'; note: string }[]) {
  const entries = items.map(({ daysAgo, cents, direction, note }, index) => {
    const day = new Date()
    day.setDate(day.getDate() - daysAgo)
    return {
      id: `past-${index}`,
      date: localDateKey(day),
      createdAt: day.toISOString(),
      kind: 'money',
      amountCents: cents,
      direction,
      paymentMode: 'Card',
      note,
    }
  })
  localStorage.setItem('hearth.entries.v1', JSON.stringify(entries))
}

// History opens on the calendar; these tests look at the list.
async function openHistory() {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'History' }))
  await user.click(screen.getByRole('button', { name: 'List' }))
}

test('history shows past days with their entries, and covers 6 months by default', async () => {
  seedPastMoney([
    { daysAgo: 1, cents: 1500, direction: 'out', note: 'dinner' },
    { daysAgo: 150, cents: 200000, direction: 'in', note: 'summer job' },
    { daysAgo: 300, cents: 9900, direction: 'out', note: 'old concert' },
  ])
  render(<App />)
  await openHistory()

  expect(screen.getByText('dinner')).toBeTruthy()
  expect(screen.getByText('summer job')).toBeTruthy()
  expect(screen.queryByText('old concert')).toBeNull()
  expect(screen.getByTestId('chip-net').textContent).toBe('Net+$1,985.00')
  expect(screen.getByTestId('chip-in').textContent).toBe('In+$2,000.00')
  expect(screen.getByTestId('chip-out').textContent).toBe('Out−$15.00')

  await userEvent.setup().click(screen.getByRole('button', { name: 'Year' }))
  expect(screen.getByText('old concert')).toBeTruthy()
})

test('history can show money only, or only things done', async () => {
  seedPastMoney([{ daysAgo: 2, cents: 500, direction: 'out', note: 'coffee' }])
  render(<App />)
  await addEntry('met with Jake')
  await openHistory()
  expect(screen.getByText('Met with Jake')).toBeTruthy()

  await userEvent.setup().click(within(screen.getByRole('group', { name: 'Show' })).getByRole('button', { name: 'Money' }))
  expect(screen.queryByText('Met with Jake')).toBeNull()
  expect(screen.getByText('coffee')).toBeTruthy()

  await userEvent.setup().click(screen.getByRole('button', { name: 'Day log' }))
  expect(screen.getByText('Met with Jake')).toBeTruthy()
  expect(screen.queryByText('coffee')).toBeNull()
})

test('the Week range shows only the last 7 days', async () => {
  seedPastMoney([
    { daysAgo: 3, cents: 700, direction: 'out', note: 'lunch' },
    { daysAgo: 10, cents: 2500, direction: 'out', note: 'books' },
  ])
  render(<App />)
  await openHistory()
  await userEvent.setup().click(screen.getByRole('button', { name: 'Week' }))

  expect(screen.getByText('lunch')).toBeTruthy()
  expect(screen.queryByText('books')).toBeNull()
})

test('history says so when a range is empty', async () => {
  render(<App />)
  await openHistory()
  expect(screen.getByText('Nothing logged in this range.')).toBeTruthy()
})

async function addLoan(person: string, action: string, amount: string, note = '') {
  const user = userEvent.setup()
  await goTo('Money')
  const openButton = screen.queryByRole('button', { name: '+ Add a loan' })
  if (openButton) await user.click(openButton)
  const form = within(screen.getByRole('form', { name: 'New loan entry' }))
  await user.clear(form.getByLabelText('Person'))
  await user.type(form.getByLabelText('Person'), person)
  await user.selectOptions(form.getByLabelText('What happened'), action)
  await user.type(form.getByLabelText('Amount ($)'), amount)
  if (note) await user.type(form.getByLabelText('Note (optional)'), note)
  await user.click(form.getByRole('button', { name: 'Save' }))
}

function loansTable() {
  return within(screen.getByRole('table'))
}

test('lending money adds a row to Who owes whom and lowers the balance', async () => {
  render(<App />)
  await addLoan('Jake', 'I lent them', '20')

  expect(loansTable().getByRole('rowheader', { name: 'Jake' })).toBeTruthy()
  expect(loansTable().getByText('Owes you $20.00')).toBeTruthy()
  expect((await moneyText('balance'))).toBe('−$20.00')
  expect((await todaysList()).getByText('Lent to Jake')).toBeTruthy()
})

test('borrowing back from the same person nets into one row', async () => {
  render(<App />)
  await addLoan('Jake', 'I lent them', '20')
  await addLoan('jake', 'I borrowed from them', '5')

  expect(loansTable().getAllByRole('rowheader')).toHaveLength(1)
  expect(loansTable().getByText('Owes you $15.00')).toBeTruthy()
})

test('a partial payback with a note lowers the amount, and paying in full settles it', async () => {
  render(<App />)
  await addLoan('Nancy', 'I borrowed from them', '30')
  await userEvent.setup().click(screen.getByRole('button', { name: 'Record a payment with Nancy' }))
  const form = within(screen.getByRole('form', { name: 'New loan entry' }))
  expect((form.getByLabelText('What happened') as HTMLSelectElement).value).toBe('paidBack')
  await userEvent.setup().type(form.getByLabelText('Amount ($)'), '10')
  await userEvent.setup().type(form.getByLabelText('Note (optional)'), 'first installment')
  await userEvent.setup().click(form.getByRole('button', { name: 'Save' }))

  expect(loansTable().getByText('You owe $20.00')).toBeTruthy()
  expect((await todaysList()).getByText('Paid back Nancy · First installment')).toBeTruthy()

  await addLoan('Nancy', 'I paid them back', '20')
  expect(screen.getByText('Nobody owes anybody right now.')).toBeTruthy()
  expect(screen.getByText(/1 settled person is hidden/)).toBeTruthy()
})

test('a loan needs a person and an amount', async () => {
  render(<App />)
  await goTo('Money')
  await userEvent.setup().click(screen.getByRole('button', { name: '+ Add a loan' }))
  const form = within(screen.getByRole('form', { name: 'New loan entry' }))
  await userEvent.setup().click(form.getByRole('button', { name: 'Save' }))

  expect(form.getByText('Type who this is with.')).toBeTruthy()
  expect(form.getByText('Enter an amount above $0, like 12 or 12.50.')).toBeTruthy()
})

async function goTo(page: 'Today' | 'Money' | 'History' | 'Chores' | 'Circle') {
  await userEvent.setup().click(within(screen.getByRole('navigation', { name: 'Page' })).getByRole('button', { name: page }))
}

async function signInAs(name: string) {
  const picker = screen.getByLabelText('Signed in as (demo)') as HTMLSelectElement
  const option = [...picker.options].find((o) => o.textContent?.startsWith(name))
  await userEvent.setup().selectOptions(picker, option!.value)
}

async function addMember(name: string, role: 'Parent' | 'Partner' | 'Kid') {
  const user = userEvent.setup()
  await goTo('Circle')
  await user.type(screen.getByLabelText('Name'), name)
  await user.selectOptions(screen.getByLabelText('Role'), role)
  await user.click(screen.getByRole('button', { name: 'Add to circle' }))
}

// The circle's detailed chore form, under its More options (the one-line box comes first).
async function openChoreOptions() {
  const card = screen.queryByRole('region', { name: 'Add to the circle’s chore list' })
  const open = card && within(card).queryByRole('button', { name: 'More options' })
  if (open) await userEvent.setup().click(open)
}

// My chores' To do and Due boxes, under its own More options.
async function openMyChoreOptions() {
  const open = within(screen.getByRole('region', { name: 'My chores' })).queryByRole('button', { name: 'More options' })
  if (open) await userEvent.setup().click(open)
}

// The circle's one-line chore box (My chores has one too).
function circleChoreLine() {
  return within(screen.getByRole('form', { name: 'Add chores in one line' })).getByLabelText('Type it the way you’d say it')
}

async function addChore(title: string, incentive: string, needsCheck = true) {
  const user = userEvent.setup()
  await goTo('Chores')
  await openChoreOptions()
  await user.type(screen.getByLabelText('Chore'), title)
  if (incentive) await user.type(screen.getByLabelText('Pays ($)'), incentive)
  if (!needsCheck) await user.click(screen.getByLabelText('Needs my check before it counts'))
  await user.click(screen.getByRole('button', { name: 'Add chore' }))
}

function choreSection(title: string) {
  return within(screen.getByRole('region', { name: title }))
}

test('a kid claims a chore, the parent approves it, and the parent then owes the kid', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addMember('Sam', 'Kid')
  await addChore('Dishes', '5')

  await signInAs('Sam')
  await goTo('Chores')
  await user.click(choreSection('Open').getByRole('button', { name: 'Claim' }))
  await user.click(choreSection('In progress').getByRole('button', { name: 'Done' }))
  expect(choreSection('Waiting for a check').getByText('Waiting')).toBeTruthy()

  await signInAs('Me')
  await goTo('Chores')
  await user.click(choreSection('Waiting for a check').getByRole('button', { name: 'Approve' }))
  await goTo('Money')
  const chorePay = within(screen.getByRole('list', { name: 'Chore pay' }))
  expect(chorePay.getByText('You owe Sam $5.00')).toBeTruthy()
  expect(chorePay.getByText('Dishes $5.00')).toBeTruthy()
  expect((await moneyText('balance'))).toBe('$0.00') // nothing paid yet

  await user.click(chorePay.getByRole('button', { name: 'Mark paid' }))
  expect((await moneyText('balance'))).toBe('−$5.00')
  await signInAs('Sam')
  expect((await moneyText('balance'))).toBe('$5.00')
})

test('a chore without a check is owed as soon as the kid marks it done', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addMember('Sam', 'Kid')
  await addChore('Laundry', '3', false)
  await signInAs('Sam')
  await goTo('Chores')
  await user.click(choreSection('Open').getByRole('button', { name: 'Claim' }))
  await user.click(choreSection('In progress').getByRole('button', { name: 'Done' }))
  await goTo('Money')

  expect(within(screen.getByRole('list', { name: 'Chore pay' })).getByText('Me owes you $3.00')).toBeTruthy()
})

test('kids cannot add to the circle’s chore list, but can ask someone and add to their own chores', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addMember('Sam', 'Kid')
  await signInAs('Sam')
  await goTo('Chores')

  expect(screen.queryByLabelText('Chore')).toBeNull()
  expect(screen.getByRole('heading', { name: 'Ask someone' })).toBeTruthy()
  // My chores: a kid adds one, but can't move it to the circle.
  await openMyChoreOptions()
  await user.type(screen.getByLabelText('To do'), 'Tidy my desk')
  await user.click(screen.getByRole('button', { name: 'Add to my chores' }))
  expect(within(screen.getByRole('list', { name: 'My chores' })).getByText('Tidy my desk')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /to the circle/ })).toBeNull()
})

test('a kid ticks two of their own chores in Ask someone; both go as requests and stay on their list, tagged', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addMember('Sam', 'Kid')
  await signInAs('Sam')
  await goTo('Chores')

  const ask = within(screen.getByRole('region', { name: 'Ask someone' }))
  await user.click(ask.getByRole('checkbox', { name: 'Water the plants' }))
  await user.click(ask.getByRole('checkbox', { name: 'Fold laundry' }))
  await user.click(ask.getByRole('button', { name: 'Send requests' }))
  expect(ask.getByText('Sent 2 requests to Me.')).toBeTruthy()
  // Both wait for Me; both stay in My chores, tagged.
  expect(choreSection('Your requests').getByText('Water the plants')).toBeTruthy()
  expect(choreSection('Your requests').getByText('Fold laundry')).toBeTruthy()
  expect(within(screen.getByRole('list', { name: 'My chores' })).getAllByText('asked Me')).toHaveLength(2)

  await signInAs('Me')
  expect(choreSection('Requests for you').getByText('Fold laundry')).toBeTruthy()
})

test('a kid takes one request back (untagged in My chores) and does the other themself', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addMember('Sam', 'Kid')
  await signInAs('Sam')
  await goTo('Chores')
  const ask = within(screen.getByRole('region', { name: 'Ask someone' }))
  await user.click(ask.getByRole('checkbox', { name: 'Water the plants' }))
  await user.click(ask.getByRole('checkbox', { name: 'Fold laundry' }))
  await user.click(ask.getByRole('button', { name: 'Send requests' }))

  await user.click(choreSection('Your requests').getByRole('button', { name: 'Take back "Water the plants"' }))
  expect(choreSection('Your requests').queryByText('Water the plants')).toBeNull()
  expect(within(screen.getByRole('list', { name: 'My chores' })).getAllByText('asked Me')).toHaveLength(1)

  await user.click(choreSection('Your requests').getByRole('button', { name: 'I’ll do it' }))
  expect(choreSection('In progress').getByText('Fold laundry')).toBeTruthy()

  await signInAs('Me')
  expect(screen.queryByRole('heading', { name: 'Requests for you' })).toBeNull()
})

test('a grown-up moves a chore from their own list to the circle’s, and back', async () => {
  const user = userEvent.setup()
  Element.prototype.scrollIntoView = vi.fn() // jsdom has no scrolling
  render(<App />)
  await goTo('Chores')
  await openMyChoreOptions()
  await user.type(screen.getByLabelText('To do'), 'Sweep the porch')
  await user.click(screen.getByRole('button', { name: 'Add to my chores' }))
  // To the circle: the add form fills in; once added, it leaves my list.
  await user.click(screen.getByRole('button', { name: 'Move "Sweep the porch" to the circle' }))
  expect((screen.getByLabelText('Chore') as HTMLInputElement).value).toBe('Sweep the porch')
  await user.click(screen.getByRole('button', { name: 'Add chore' }))
  expect(choreSection('Open').getByText('Sweep the porch')).toBeTruthy()
  expect(within(screen.getByRole('list', { name: 'My chores' })).queryByText('Sweep the porch')).toBeNull()
  // And back.
  await user.click(screen.getByRole('button', { name: 'Move "Sweep the porch" to my chores' }))
  expect(within(screen.getByRole('list', { name: 'My chores' })).getByText('Sweep the porch')).toBeTruthy()
  expect(choreSection('Open').queryByText('Sweep the porch')).toBeNull()
})

test('a kid asks a parent for something; the parent accepts it and finishes it', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addMember('Sam', 'Kid')
  await signInAs('Sam')
  await goTo('Chores')
  await user.type(screen.getByLabelText('What do you need?'), 'Bake cookies for my bake sale')
  await user.click(screen.getByRole('button', { name: 'Send request' }))
  expect(choreSection('Your requests').getByText('Waiting for Me')).toBeTruthy()

  await signInAs('Me')
  await goTo('Chores')
  expect(choreSection('Requests for you').getByText(/asked by Sam/)).toBeTruthy()
  await user.click(choreSection('Requests for you').getByRole('button', { name: 'Accept' }))
  expect(choreSection('In progress').getByText(/asked by Sam · you are doing it/)).toBeTruthy()
  await user.click(choreSection('In progress').getByRole('button', { name: 'Done' }))
  expect(choreSection('Finished').getByText('Bake cookies for my bake sale')).toBeTruthy()
})

test('a declined request tells the person who asked', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addMember('Alex', 'Partner')
  await goTo('Chores')
  await user.type(screen.getByLabelText('What do you need?'), 'pick up groceries')
  await user.click(screen.getByRole('button', { name: 'Send request' }))
  await signInAs('Alex')
  await goTo('Chores')
  await user.click(choreSection('Requests for you').getByRole('button', { name: 'Decline' }))

  await signInAs('Me')
  await goTo('Chores')
  expect(choreSection('Your requests').getByText('Alex declined')).toBeTruthy()
})

test('a parent can open a kid’s page, view only', async () => {
  render(<App />)
  await addMember('Sam', 'Kid')
  await signInAs('Sam')
  await goTo('Today')
  await addEntry('finished homework')
  await signInAs('Me')
  await goTo('Circle')
  await userEvent.setup().click(screen.getByRole('button', { name: "View Sam's page" }))

  expect(screen.getByText(/view only/)).toBeTruthy()
  expect(screen.getByText('Finished homework')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull()
  expect(screen.queryByLabelText('What did you do?')).toBeNull()
})

test('each person keeps their own entries', async () => {
  render(<App />)
  await addEntry('my own entry')
  await addMember('Sam', 'Kid')
  await signInAs('Sam')
  await goTo('Today')

  expect(screen.queryByText('my own entry')).toBeNull()
})

test('Today shows a one-line balance that opens Money', async () => {
  render(<App />)
  await addMoney('20', { direction: 'In' })
  await goTo('Today')
  expect(screen.getByTestId('balance-line').textContent).toBe('$20.00')

  await userEvent.setup().click(screen.getByRole('button', { name: 'Balance, open Money' }))
  expect(screen.getByRole('heading', { name: 'Who owes whom' })).toBeTruthy()
})

test('Money links to a money-only history; the History tab shows everything', async () => {
  seedPastMoney([{ daysAgo: 2, cents: 500, direction: 'out', note: 'coffee' }])
  render(<App />)
  await addEntry('met with Jake')
  await goTo('Money')
  await userEvent.setup().click(screen.getByRole('button', { name: 'See money history ›' }))

  expect(screen.getByText('coffee')).toBeTruthy()
  expect(screen.queryByText('Met with Jake')).toBeNull()

  await goTo('History') // the History tab opens on the calendar, with everything showing
  expect(screen.getByRole('button', { name: 'Calendar', pressed: true })).toBeTruthy()
  expect(screen.getAllByText('Met with Jake').length).toBeGreaterThan(0)
})

test('a repeating chore appears in Open straight away and is listed under Repeating chores', async () => {
  const user = userEvent.setup()
  render(<App />)
  await goTo('Chores')
  await openChoreOptions()
  await user.type(screen.getByLabelText('Chore'), 'Dishes')
  await user.type(screen.getByLabelText('Pays ($)'), '5')
  await user.click(screen.getByRole('button', { name: 'Repeats' }))
  await user.click(screen.getByRole('button', { name: 'Add chore' }))

  expect(choreSection('Open').getByText('Dishes')).toBeTruthy()
  expect(choreSection('Open').getByText(/every day/)).toBeTruthy()
  expect(choreSection('Repeating chores').getByText(/every day from/)).toBeTruthy()
})

test('an entry can be given the time it happened; it shows both times and sorts by when it happened', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addEntry('breakfast')
  await goTo('Today')
  await user.type(screen.getByLabelText('What did you do?'), 'Met with Jake')
  fireEvent.change(screen.getByLabelText('When? (optional)'), { target: { value: '00:01' } })
  await user.click(moreOptions().getByRole('button', { name: 'Add' }))

  const rows = (await todaysList()).getAllByRole('listitem').map((row) => row.textContent ?? '')
  // Earliest time, so last in newest-first order; shows when it happened and when it was added.
  expect(rows[rows.length - 1]).toMatch(/Met with Jakedone 12:01 AM · added \d{1,2}:\d{2}/)
  expect((screen.getByLabelText('When? (optional)') as HTMLInputElement).value).toBe('')
})

test('the twin stays on Today, Money and Chores, and what it says follows what is there', async () => {
  render(<App />)
  expect(screen.getByText('Twin, you logged today?')).toBeTruthy()
  await addEntry('finished homework')
  expect(screen.getByText('Twin, 1 thing today!')).toBeTruthy()

  await goTo('Money')
  expect(screen.getByText('Twin, who owes you?')).toBeTruthy()
  await addLoan('Jake', 'I lent them', '20')
  expect(screen.getByText('Twin, someone owes you!')).toBeTruthy()

  await goTo('Chores')
  expect(screen.getByText('Twin, dishes?')).toBeTruthy()
})

test('one line in the quick box shows what Hearth understood, then adds the right entry', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.type(screen.getByLabelText('Type it the way you’d say it'), 'coffee 4.50 venmo 9am')
  expect(screen.getByText(/Money out · \$4\.50 · Venmo · "Coffee" · 9:00/)).toBeTruthy()
  await user.click(quickAddButton())

  const list = await todaysList()
  expect(list.getByText('Coffee')).toBeTruthy()
  expect(list.getByText('−$4.50')).toBeTruthy()
  expect(list.getByText(/Venmo · done 9:00 AM/)).toBeTruthy()
})

test('a quick line with no money in it is saved as something done', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.type(screen.getByLabelText('Type it the way you’d say it'), 'Finished my homework')
  await user.click(quickAddButton())
  expect((await todaysList()).getByText('Finished my homework')).toBeTruthy()
})

test('a quick "got paid 200" raises the balance by $200', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.type(screen.getByLabelText('Type it the way you’d say it'), 'got paid 200')
  await user.click(quickAddButton())
  expect(screen.getByTestId('balance-line').textContent).toBe('$200.00')
})

test('one quick line with commas adds each thing, and the money counts toward the balance', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.type(screen.getByLabelText('Type it the way you’d say it'), 'coffee 4.50 venmo, met jake 8pm, got paid 200')
  expect(screen.getByText('3 things:')).toBeTruthy()
  await user.click(quickAddButton())

  expect(screen.getByText('Added 3 things.')).toBeTruthy()
  expect(screen.getByTestId('balance-line').textContent).toBe('$195.50')
  expect((await todaysList()).getByText('Met jake')).toBeTruthy()
})

test('the role list includes friend, roommate and other, and a friend can add to the chore list', async () => {
  render(<App />)
  await goTo('Circle')
  const roles = [...(screen.getByLabelText('Role') as HTMLSelectElement).options].map((o) => o.textContent)
  expect(roles).toEqual(['Parent', 'Partner', 'Kid', 'Sibling', 'Grandparent', 'Friend', 'Roommate', 'Other'])

  await userEvent.setup().type(screen.getByLabelText('Name'), 'Priya')
  await userEvent.setup().selectOptions(screen.getByLabelText('Role'), 'Friend')
  await userEvent.setup().click(screen.getByRole('button', { name: 'Add to circle' }))
  await signInAs('Priya')
  await goTo('Chores')
  await openChoreOptions()
  expect(screen.getByLabelText('Chore')).toBeTruthy()
})

test('History has a calendar: today is marked, a day with entries says how many, and tapping it lists them', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addEntry('met with Jake')
  await goTo('History')
  await user.click(screen.getByRole('button', { name: 'Calendar' }))

  const today = screen.getByRole('button', { name: /today, 1 entry/ })
  await user.click(today)
  expect(within(screen.getByRole('list', { name: /Entries on/ })).getByText('Met with Jake')).toBeTruthy()

  const monthHeading = screen.getByRole('heading', { level: 3, name: /\d{4}$/ }).textContent
  await user.click(screen.getByRole('button', { name: 'Next month' }))
  expect(screen.getByRole('heading', { level: 3, name: /\d{4}$/ }).textContent).not.toBe(monthHeading)
})

test('the first word is capitalised as you type, unless the switch is off', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addEntry('made ginger cookies')
  expect((await todaysList()).getByText('Made ginger cookies')).toBeTruthy()

  // Switched off: what you type is kept exactly, and stays off after a reload.
  await user.click(screen.getAllByRole('checkbox', { name: 'Capitalise the first word' })[0])
  await addEntry('iPhone charger bought')
  expect((await todaysList()).getByText('iPhone charger bought')).toBeTruthy()
  cleanup()
  render(<App />)
  expect((screen.getAllByRole('checkbox', { name: 'Capitalise the first word' })[0] as HTMLInputElement).checked).toBe(false)
})

test('Today has one capitals switch, and it is the same setting as the one on Chores', async () => {
  const user = userEvent.setup()
  render(<App />)
  const switches = () => screen.getAllByRole('checkbox', { name: 'Capitalise the first word' }) as HTMLInputElement[]
  expect(switches()).toHaveLength(1) // one for the whole Add to today card
  await user.click(switches()[0])
  await goTo('Chores')
  await openChoreOptions()
  expect(switches().every((box) => !box.checked)).toBe(true)
})

test('the calendar shows chores too, mixes kinds with Show, and has Day, Week and Month views', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addEntry('met with Jake')
  await addChore('dishes', '', false)
  await goTo('History')
  await user.click(screen.getByRole('button', { name: 'Calendar' }))

  // Today holds both: the entry and the chore, each in its own list.
  await user.click(screen.getByRole('button', { name: /today, 1 entry, 1 chore/ }))
  expect(within(screen.getByRole('list', { name: /Entries on/ })).getByText('Met with Jake')).toBeTruthy()
  expect(within(screen.getByRole('list', { name: /Chores on/ })).getByText('Dishes')).toBeTruthy()

  // Show is checkboxes: untick Day log and only the chore is left; mix Day log back in with Chores.
  const show = within(screen.getByRole('group', { name: 'Show' }))
  await user.click(show.getByRole('checkbox', { name: 'Day log' }))
  expect(screen.queryByRole('list', { name: /Entries on/ })).toBeNull()
  expect(screen.getByRole('list', { name: /Chores on/ })).toBeTruthy()
  await user.click(show.getByRole('checkbox', { name: 'Day log' }))
  await user.click(show.getByRole('checkbox', { name: 'Chores' }))
  expect(screen.queryByRole('list', { name: /Chores on/ })).toBeNull()
  expect(screen.getByRole('list', { name: /Entries on/ })).toBeTruthy()

  // Week view: today's row previews its chips; Day view: just today's list; ‹ › moves by a day.
  await user.click(show.getByRole('checkbox', { name: 'Chores' })) // all three kinds again
  await user.click(within(screen.getByRole('group', { name: 'Calendar view' })).getByRole('button', { name: 'Week' }))
  expect(screen.getByRole('button', { name: /today, 1 entry, 1 chore/ }).textContent).toContain('Met with Jake')
  await user.click(within(screen.getByRole('group', { name: 'Calendar view' })).getByRole('button', { name: 'Day' }))
  expect(screen.getByRole('list', { name: /Chores on/ })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Next day' }))
  expect(screen.getByText('Nothing here for this day.')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Back to today' }))
  expect(screen.getByRole('list', { name: /Chores on/ })).toBeTruthy()
})

test('typing part of something done before offers it, and tapping it fills the box', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addEntry('made ginger cookies')
  await user.type(screen.getByLabelText('What did you do?'), 'gin')
  await user.click(screen.getByRole('button', { name: 'Made ginger cookies' }))
  expect((screen.getByLabelText('What did you do?') as HTMLInputElement).value).toBe('Made ginger cookies')
  expect(screen.queryByRole('group', { name: 'Suggestions from before' })).toBeNull() // gone once it matches
})

test('every thing on the quick line gets its own first capital', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.type(screen.getByLabelText('Type it the way you’d say it'), 'coffee 4.50 venmo, met jake 8pm')
  await user.click(quickAddButton())
  expect(screen.getByText('Coffee')).toBeTruthy()
  expect(screen.getByText('Met jake')).toBeTruthy()
})

test('a refresh lands back on the page you were on', async () => {
  render(<App />)
  await goTo('Money')
  cleanup() // like closing the page…
  render(<App />) // …and loading it again in the same tab
  expect(screen.getByRole('button', { name: 'Money', pressed: true })).toBeTruthy()
})

test('the calendar: add to today at a picked time, and plan something for tomorrow (shown as to do)', async () => {
  const user = userEvent.setup()
  render(<App />)
  await goTo('History')
  await user.click(screen.getByRole('button', { name: 'Calendar' }))
  await user.click(screen.getByRole('button', { name: 'Day' }))
  await user.type(screen.getByLabelText('What'), 'gym')
  fireEvent.change(screen.getByLabelText('Time (optional)'), { target: { value: '07:00' } })
  await user.click(within(screen.getByRole('form', { name: 'Add or plan' })).getByRole('button', { name: 'Add' }))
  expect(screen.getByLabelText('Timeline for the day').textContent).toMatch(/7:00\sAM Gym/)

  await user.click(screen.getByRole('button', { name: 'Next day' }))
  expect(screen.getByText(/^Plan something for /)).toBeTruthy()
  await user.type(screen.getByLabelText('What'), 'dentist 3pm')
  await user.click(screen.getByRole('button', { name: 'Plan' }))
  const plan = within(screen.getByLabelText('Timeline for the day')).getByText(/Dentist/)
  expect(plan.closest('li')?.className).toContain('is-planned-mark')
})

test('a grown-up can switch "needs a check" off on an open chore, and then done is done', async () => {
  const user = userEvent.setup()
  render(<App />)
  await goTo('Chores')
  await openChoreOptions()
  await user.type(screen.getByLabelText('Chore'), 'water plants')
  await user.click(screen.getByRole('button', { name: 'Add chore' }))
  const toggle = screen.getByRole('button', { name: 'Water plants needs a check' })
  expect(toggle.getAttribute('aria-pressed')).toBe('true')
  await user.click(toggle)
  expect(screen.getByRole('button', { name: 'Water plants needs a check' }).getAttribute('aria-pressed')).toBe('false')
  expect(screen.queryByText(/needs a check · added by/)).toBeNull()
})

test('autopay: a paid chore set to record its pay automatically is paid as soon as it is approved', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addMember('Sam', 'Kid')
  await goTo('Chores')
  await openChoreOptions()
  await user.type(screen.getByLabelText('Chore'), 'dishes')
  await user.type(screen.getByLabelText('Pays ($)'), '2')
  await user.click(screen.getByRole('checkbox', { name: /Record the pay automatically/ }))
  await user.click(screen.getByRole('button', { name: 'Add chore' }))
  expect(screen.getByText(/pays automatically by Venmo/)).toBeTruthy()

  await signInAs('Sam')
  await goTo('Chores')
  await user.click(choreSection('Open').getByRole('button', { name: 'Claim' }))
  await user.click(choreSection('In progress').getByRole('button', { name: 'Done' }))
  await signInAs('Me')
  await goTo('Chores')
  await user.click(choreSection('Waiting for a check').getByRole('button', { name: 'Approve' }))
  expect(choreSection('Finished').getByText('Finished', { selector: '.chore-status' })).toBeTruthy() // paid, not "Not paid yet"
  await signInAs('Sam')
  await goTo('Money')
  expect(screen.getByTestId('balance').textContent).toBe('$2.00')
})

test('Today’s week strip opens the calendar in its Month view, with the tapped day picked', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addEntry('met jake')
  await user.click(screen.getByRole('button', { name: 'Calendar ›' }))
  expect(screen.getByRole('button', { name: 'Month', pressed: true })).toBeTruthy()
  expect(screen.getByRole('list', { name: /^Entries on / }).textContent).toContain('Met jake')
})

test('the sun/moon button at the top switches between light and dark', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  await user.click(screen.getByRole('button', { name: 'Switch to light mode' }))
  expect(document.documentElement.dataset.theme).toBe('light')
})

test('the guided tour walks through Hearth step by step, skips what isn’t there, and can be taken again', async () => {
  const user = userEvent.setup()
  render(<App startTour />)
  expect(screen.getByRole('dialog', { name: 'Welcome to Hearth' })).toBeTruthy()
  expect(screen.getByText(/^1 of /)).toBeTruthy()
  expect(screen.getByText(/^1 of 1[01]$/)).toBeTruthy() // short: about one card per page
  await user.click(screen.getByRole('button', { name: 'Next' }))
  expect(await screen.findByRole('dialog', { name: 'Add in one line' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Skip tour' }))
  expect(screen.queryByRole('dialog')).toBeNull()

  // Forgot how something works? Help at the top shows it again.
  await user.click(screen.getByRole('button', { name: /take the tour/i }))
  expect(screen.getByRole('dialog', { name: 'Welcome to Hearth' })).toBeTruthy()
})

test('the tour opens each page as it describes it', async () => {
  const user = userEvent.setup()
  render(<App startTour />)
  for (let step = 0; step < 3; step++) await user.click(await screen.findByRole('button', { name: 'Next' }))
  expect(await screen.findByRole('dialog', { name: 'Money' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Money', pressed: true })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Next' }))
  expect(await screen.findByRole('dialog', { name: 'History' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'History', pressed: true })).toBeTruthy()
})

test('the first tour card has no Back button; the second does', async () => {
  const user = userEvent.setup()
  render(<App startTour />)
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Next' }))
  expect(await screen.findByRole('button', { name: 'Back' })).toBeTruthy()
})

test('a calendar file’s events land on their days, and importing it again adds nothing twice', async () => {
  const user = userEvent.setup()
  render(<App />)
  await goTo('History')
  await user.click(screen.getByRole('button', { name: 'Calendar' }))
  const ics = 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:x1\nDTSTART:20261124T150000\nSUMMARY:Team meeting\nEND:VEVENT\nEND:VCALENDAR\n'
  const file = () => new File([ics], 'invite.ics', { type: 'text/calendar' })
  await user.upload(screen.getByLabelText('Import a calendar file (.ics)'), file())
  expect(await screen.findByText('Added 1 event.')).toBeTruthy()
  await user.upload(screen.getByLabelText('Import a calendar file (.ics)'), file())
  expect(await screen.findByText('Added 0 events (1 already in Hearth).')).toBeTruthy()
})

test('chores in one line: several at once, with pay, a repeat and no check (found walking through as a busy user)', async () => {
  const user = userEvent.setup()
  render(<App />)
  await goTo('Chores')
  await user.type(circleChoreLine(), 'dishes $2, trash every day, laundry no check')
  expect(screen.getByText(/3 chores:/)).toBeTruthy() // what Hearth understood, before Add
  await user.click(within(screen.getByRole('form', { name: 'Add chores in one line' })).getByRole('button', { name: 'Add' }))
  expect(screen.getByText('Added 3 chores.')).toBeTruthy()
  const open = choreSection('Open')
  expect(open.getByText('Dishes')).toBeTruthy()
  expect(open.getByText('Trash')).toBeTruthy() // today's copy of the repeating chore
  expect(open.getByText('Laundry')).toBeTruthy()
  expect(choreSection('Repeating chores').getByText('Trash')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Laundry needs a check' }).getAttribute('aria-pressed')).toBe('false')
})

test('a chore waiting for my check comes first on Chores, above the lists and forms', async () => {
  const user = userEvent.setup()
  render(<App />)
  await addMember('Sam', 'Kid')
  await addChore('Dishes', '5')
  await signInAs('Sam')
  await goTo('Chores')
  await user.click(choreSection('Open').getByRole('button', { name: 'Claim' }))
  await user.click(choreSection('In progress').getByRole('button', { name: 'Done' }))
  await signInAs('Me')
  await goTo('Chores')
  const regions = screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? region.getAttribute('aria-labelledby'))
  expect(regions.indexOf('Waiting for a check')).toBeLessThan(regions.indexOf('Open'))
})

test('a chore with several parts stays one chore when "Keep as one chore" is ticked', async () => {
  const user = userEvent.setup()
  render(<App />)
  await goTo('Chores')
  expect(screen.queryByLabelText('Keep as one chore')).toBeNull() // only once there's a comma
  await user.type(circleChoreLine(), 'clean room, make bed')
  expect(screen.getByText(/2 chores:/)).toBeTruthy()
  await user.click(screen.getByLabelText('Keep as one chore'))
  await user.click(within(screen.getByRole('form', { name: 'Add chores in one line' })).getByRole('button', { name: 'Add' }))
  expect(choreSection('Open').getByText('Clean room, make bed')).toBeTruthy()
  expect((screen.queryByLabelText('Keep as one chore') as HTMLInputElement | null)).toBeNull() // back to splitting
})
