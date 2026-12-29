import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { AccountCard } from './AccountCard.tsx'

// Pretend sign-in instead of the real Firebase.
const ways = vi.fn((): ('google' | 'password')[] => ['password'])
const changePassword = vi.fn((_current: string, _next: string) => Promise.resolve())
const addPassword = vi.fn((_next: string) => Promise.resolve())
vi.mock('../cloudAccount.ts', () => ({
  mySignInWays: () => ways(),
  changePassword: (current: string, next: string) => changePassword(current, next),
  addPassword: (next: string) => addPassword(next),
  changeEmail: () => Promise.resolve(),
  connectGoogle: () => Promise.resolve(),
  sendMeAPasswordReset: () => Promise.resolve(),
  checkNewPassword: () => Promise.resolve(null), // as if offline: only the length is checked
  emailIsVerified: () => verified(),
  sendVerifyEmail: () => sendVerifyEmail(),
  checkEmailVerifiedAgain: () => Promise.resolve(verifiedAfterLink()),
}))
const verified = vi.fn(() => true)
const verifiedAfterLink = vi.fn(() => true)
const sendVerifyEmail = vi.fn(() => Promise.resolve())

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

test('an email account can change its password, after typing the current one', async () => {
  const user = userEvent.setup()
  render(<AccountCard email="a@example.com" />)
  expect(screen.getByText('Email and password')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Connect Google' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Add a password' })).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Change password' }))
  await user.type(screen.getByLabelText('New password'), 'a-much-longer-one')
  await user.click(screen.getAllByRole('button', { name: 'Change password' })[1])
  expect(screen.getByRole('alert').textContent).toBe('Type your current password first.')
  expect(changePassword).not.toHaveBeenCalled()

  await user.type(screen.getByLabelText('Current password'), 'old-password-1')
  await user.click(screen.getAllByRole('button', { name: 'Change password' })[1])
  expect(changePassword).toHaveBeenCalledWith('old-password-1', 'a-much-longer-one')
  expect(await screen.findByText('Password changed.')).toBeTruthy()
})

test('a Google account sees its email comes from Google, and can add a password', async () => {
  ways.mockReturnValue(['google'])
  const user = userEvent.setup()
  render(<AccountCard email="a@gmail.com" />)
  expect(screen.getByText(/comes from Google/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Change password' })).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Add a password' }))
  await user.type(screen.getByLabelText('New password'), 'short')
  await user.click(screen.getByRole('button', { name: 'Add password' }))
  expect(screen.getByRole('alert').textContent).toMatch(/at least 10 characters/)
  expect(addPassword).not.toHaveBeenCalled()
})

test('an unverified email can be verified, so invites sent to it reach the Inbox', async () => {
  ways.mockReturnValue(['password'])
  verified.mockReturnValue(false)
  verifiedAfterLink.mockReturnValueOnce(false).mockReturnValueOnce(true)
  const user = userEvent.setup()
  render(<AccountCard email="a@example.com" />)
  await user.click(screen.getByRole('button', { name: 'Verify your email' }))
  expect(sendVerifyEmail).toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'I’ve verified it' }))
  expect((await screen.findByRole('alert')).textContent).toBe('Not verified yet: click the link in the email first.')
  await user.click(screen.getByRole('button', { name: 'I’ve verified it' }))
  expect(await screen.findByText(/Verified ✓/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Verify your email' })).toBeNull()
})
