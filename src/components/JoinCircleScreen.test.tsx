import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { JoinCircleScreen } from './JoinCircleScreen.tsx'

// A pretend invite instead of the real database.
const acceptInvite = vi.fn(() => Promise.resolve())
const declineInvite = vi.fn(() => Promise.resolve())
vi.mock('../cloudInvites.ts', () => ({
  findInvite: (code: string) =>
    Promise.resolve(
      code === 'AB34KQ' || code === 'USED22' || code === 'KID234'
        ? {
            code,
            circleId: 'c1',
            circleName: 'Jain family',
            suggestedRole: code === 'KID234' ? 'kid' : 'friend',
            suggestedRoleName: null,
            suggestedBirthYear: code === 'KID234' ? 2014 : null, // only a Kid invite carries an age
            createdBy: 'mom',
            invitedByName: 'Mom',
            expiresAt: new Date(Date.now() + 86_400_000),
            usedBy: code === 'USED22' ? 'someone' : null, // USED22 was already accepted or declined
          }
        : null,
    ),
  myCircleIds: () => Promise.resolve([]),
  acceptInvite: (...args: unknown[]) => acceptInvite(...(args as [])),
  declineInvite: (...args: unknown[]) => declineInvite(...(args as [])),
}))
// The age saved in Sam's Profile (none, unless a test sets one).
const profileBirthYear = vi.fn((): number | null => null)
vi.mock('../cloudCircle.ts', () => ({ loadMyBirthYear: () => Promise.resolve(profileBirthYear()) }))
vi.mock('../firebase.ts', () => ({ auth: {}, db: {}, firebaseConfigured: true }))

const account = { user: { uid: 'sam', email: 'sam@example.com', displayName: 'Sam' }, signOut: () => {} }

afterEach(() => {
  cleanup()
  acceptInvite.mockClear()
  declineInvite.mockClear()
})

test('a grown-up invite lets the person change the suggested role and type their own age', async () => {
  const onDone = vi.fn()
  const user = userEvent.setup()
  render(<JoinCircleScreen code="AB34KQ" account={account} onDone={onDone} />)

  expect(await screen.findByRole('heading', { name: 'Join Jain family?' })).toBeTruthy()
  const role = screen.getByLabelText('Your role') as HTMLSelectElement
  expect(role.value).toBe('friend')
  await user.selectOptions(role, 'sibling')
  await user.type(screen.getByLabelText('Your age (optional)'), '34')
  await user.click(screen.getByRole('button', { name: 'Accept' }))

  const thisYear = new Date().getFullYear()
  expect(acceptInvite).toHaveBeenCalledWith('sam', 'Sam', 'sibling', thisYear - 34, expect.objectContaining({ circleId: 'c1' }), null)
  expect(onDone).toHaveBeenCalled()
})

test('a Kid invite fixes the role and the age the inviter set: nothing to change', async () => {
  render(<JoinCircleScreen code="KID234" account={account} onDone={() => {}} />)
  expect(await screen.findByText(/You’ll join as a Kid, age \d+ \(set by Mom\)/)).toBeTruthy()
  expect(screen.queryByLabelText('Your role')).toBeNull()
  expect(screen.queryByLabelText('Your age (optional)')).toBeNull()
})

test('a code that does not work says why it might not', async () => {
  render(<JoinCircleScreen code="ZZZZZZ" account={account} onDone={() => {}} />)
  expect(await screen.findByText(/cancelled, or its circle removed/)).toBeTruthy()
})

test('declining uses the invite up, and a used invite can’t be answered again', async () => {
  const onDone = vi.fn()
  const user = userEvent.setup()
  render(<JoinCircleScreen code="AB34KQ" account={account} onDone={onDone} />)
  await user.click(await screen.findByRole('button', { name: 'Decline' }))
  expect(declineInvite).toHaveBeenCalledWith('sam', expect.objectContaining({ code: 'AB34KQ' }))
  expect(onDone).toHaveBeenCalled()
  cleanup()

  render(<JoinCircleScreen code="USED22" account={account} onDone={() => {}} />)
  expect(await screen.findByText(/already been used/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
})

test('choosing Other asks what to call it, and that name is saved', async () => {
  const user = userEvent.setup()
  render(<JoinCircleScreen code="AB34KQ" account={account} onDone={() => {}} />)
  await user.selectOptions(await screen.findByLabelText('Your role'), 'other')
  await user.type(screen.getByLabelText('What should we call it? (optional)'), 'Aunt')
  await user.click(screen.getByRole('button', { name: 'Accept' }))
  expect(acceptInvite).toHaveBeenCalledWith('sam', 'Sam', 'other', null, expect.objectContaining({ code: 'AB34KQ' }), 'Aunt')
})

test('the age from my Profile is filled in for me', async () => {
  profileBirthYear.mockReturnValueOnce(new Date().getFullYear() - 29)
  render(<JoinCircleScreen code="AB34KQ" account={account} onDone={() => {}} />)
  const age = (await screen.findByLabelText('Your age (optional)')) as HTMLInputElement
  await vi.waitFor(() => expect(age.value).toBe('29'))
})
