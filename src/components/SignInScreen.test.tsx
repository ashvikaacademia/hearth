import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { authErrorMessage } from '../authErrors.ts'
import { SignInScreen } from './SignInScreen.tsx'

// Tests never talk to the real Firebase project.
vi.mock('../firebase.ts', () => ({ auth: {}, firebaseConfigured: true }))

afterEach(() => {
  cleanup()
})

test('signing in with nothing typed asks for email and password', async () => {
  render(<SignInScreen />)
  await userEvent.setup().click(screen.getByRole('button', { name: 'Sign in' }))
  expect(screen.getByRole('alert').textContent).toBe('Type your email and password.')
})

test('creating an account also asks for a name', async () => {
  const user = userEvent.setup()
  render(<SignInScreen />)
  await user.click(screen.getByRole('button', { name: 'Create an account' }))
  await user.type(screen.getByLabelText('Email'), 'sam@example.com')
  await user.type(screen.getByLabelText('Password'), 'longsecret1')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(screen.getByRole('alert').textContent).toMatch(/Type your name/)
})

test('forgot password needs an email first', async () => {
  render(<SignInScreen />)
  await userEvent.setup().click(screen.getByRole('button', { name: 'Forgot password?' }))
  expect(screen.getByRole('alert').textContent).toMatch(/Type your email first/)
})

test('Firebase error codes become plain messages', () => {
  expect(authErrorMessage({ code: 'auth/invalid-credential' })).toMatch(/don’t match/)
  // From the Google button it's Google's problem, not a wrong password.
  expect(authErrorMessage({ code: 'auth/invalid-credential' }, true, true)).toMatch(/Google sign-in isn’t working/)
  expect(authErrorMessage({ code: 'auth/something-new' })).toBe('Something went wrong. Please try again.')
})

test('the password can be shown and hidden', async () => {
  render(<SignInScreen />)
  const password = screen.getByLabelText('Password') as HTMLInputElement
  expect(password.type).toBe('password')
  await userEvent.setup().click(screen.getByRole('button', { name: 'Show' }))
  expect(password.type).toBe('text')
})

test('the sign-in page links to the privacy policy and shows the copyright', () => {
  render(<SignInScreen />)
  expect(screen.getByRole('link', { name: 'Privacy policy' }).getAttribute('href')).toBe('#privacy')
  expect(screen.getByText(/© \d{4} Hearth/)).toBeTruthy()
})

test('the sign-in page shows the twin with its mug, and keeps the line about Hearth', () => {
  render(<SignInScreen />)
  expect(screen.getByText('Twin, grab a mug and sign in.')).toBeTruthy()
  expect(screen.getByText(/Your day, your money, your family’s chores/)).toBeTruthy()
})

test('a new account needs a password of at least 10 characters', async () => {
  const user = userEvent.setup()
  render(<SignInScreen />)
  await user.click(screen.getByRole('button', { name: 'Create an account' }))
  await user.type(screen.getByLabelText('Your name'), 'Sam')
  await user.type(screen.getByLabelText('Email'), 'sam@example.com')
  await user.type(screen.getByLabelText('Password'), 'short1')
  expect(screen.getByText('4 more characters needed')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(screen.getByRole('alert').textContent).toBe('Use a password of at least 10 characters.')
})

test('an old short password at sign-in points to resetting it, not choosing a new one', () => {
  const error = { code: 'auth/password-does-not-meet-requirements' }
  expect(authErrorMessage(error, true)).toMatch(/Forgot password\?/)
  expect(authErrorMessage(error)).toMatch(/doesn’t meet all the rules/)
})

test('someone just looking can try Hearth without an account', () => {
  render(<SignInScreen />)
  expect(screen.getByRole('link', { name: /Try it without an account/ }).getAttribute('href')).toBe('#demo')
})

test('creating an account can take an age, and refuses one that isn’t a number', async () => {
  const user = userEvent.setup()
  render(<SignInScreen />)
  await user.click(screen.getByRole('button', { name: 'Create an account' }))
  await user.type(screen.getByLabelText('Your name'), 'Sam')
  await user.type(screen.getByLabelText('Your age (optional)'), 'twelve')
  await user.type(screen.getByLabelText('Email'), 'sam@example.com')
  await user.type(screen.getByLabelText('Password'), 'longsecret1')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(screen.getByRole('alert').textContent).toMatch(/whole number/)
})
