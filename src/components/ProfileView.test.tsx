import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { ProfileView } from './ProfileView.tsx'

afterEach(cleanup)

function makeProfile() {
  return {
    name: 'Ashvika',
    birthYear: null,
    avatar: null,
    email: 'a@example.com',
    save: vi.fn(() => Promise.resolve()),
    privacy: { dayLog: false, spending: false, loans: false },
    savePrivacy: vi.fn(() => Promise.resolve()),
    sharing: { dayLog: false, spending: false, loans: false, balance: false },
    saveSharing: vi.fn(() => Promise.resolve()),
  }
}

test('tapping a colour and an extra saves the avatar straight away', async () => {
  const profile = makeProfile()
  const user = userEvent.setup()
  render(<ProfileView profile={profile} inbox={null} isKid={false} />)
  await user.click(screen.getByRole('button', { name: 'Sage' }))
  expect(profile.save).toHaveBeenLastCalledWith({ avatar: { color: 'sage', extra: 'none' } })
  await user.click(screen.getByRole('button', { name: 'Beanie' }))
  expect(profile.save).toHaveBeenLastCalledWith({ avatar: { color: 'cream', extra: 'beanie' } })
  expect(await screen.findByText('Saved to your Profile and your circles.')).toBeTruthy()
})

test('name and age are saved together, the age as a birth year', async () => {
  const profile = makeProfile()
  const user = userEvent.setup()
  render(<ProfileView profile={profile} inbox={null} isKid={false} />)
  await user.clear(screen.getByLabelText('Name'))
  await user.type(screen.getByLabelText('Name'), 'Ash')
  await user.type(screen.getByLabelText('Age (optional)'), '20')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(profile.save).toHaveBeenCalledWith({ name: 'Ash', birthYear: new Date().getFullYear() - 20 })
})

test('a bad age is refused, and a Kid can’t change theirs', async () => {
  const profile = makeProfile()
  const user = userEvent.setup()
  render(<ProfileView profile={profile} inbox={null} isKid={false} />)
  await user.type(screen.getByLabelText('Age (optional)'), 'abc')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('alert').textContent).toMatch(/whole number/)
  expect(profile.save).not.toHaveBeenCalled()
  cleanup()

  render(<ProfileView profile={profile} inbox={null} isKid />)
  expect((screen.getByLabelText('Age (optional)') as HTMLInputElement).disabled).toBe(true)
})

test('the Inbox auto-clear choice lives in Settings', async () => {
  const setClearAfterDays = vi.fn()
  const inbox = { items: [], unread: 0, markAllRead: vi.fn(), dismiss: vi.fn(), clearAfterDays: 7 as const, setClearAfterDays, askForMoney: vi.fn(), answerMoneyAsk: vi.fn() }
  render(<ProfileView profile={makeProfile()} inbox={inbox} isKid={false} />)
  await userEvent.setup().selectOptions(screen.getByLabelText('Clear read Inbox messages after'), 'Never')
  expect(setClearAfterDays).toHaveBeenCalledWith(null)
})

test('notifications: muting hides the chime choices, and they come back with the sound', async () => {
  const user = userEvent.setup()
  const inbox = { items: [], unread: 0, markAllRead: vi.fn(), dismiss: vi.fn(), clearAfterDays: 7 as const, setClearAfterDays: vi.fn(), askForMoney: vi.fn(), answerMoneyAsk: vi.fn() }
  render(<ProfileView profile={makeProfile()} inbox={inbox} isKid={false} />)
  expect(screen.getByLabelText('Chime')).toBeTruthy()
  expect(screen.getByLabelText('Volume (40%)')).toBeTruthy()
  await user.click(screen.getByRole('switch', { name: 'Sound' })) // mute
  expect(screen.queryByLabelText('Chime')).toBeNull()
  await user.click(screen.getByRole('switch', { name: 'Sound' }))
  expect(screen.getByLabelText('Chime')).toBeTruthy()
})

test('Download my data waits until there is something to download', () => {
  render(<ProfileView profile={makeProfile()} inbox={null} isKid={false} entries={[]} />)
  expect((screen.getByRole('button', { name: 'Download my data' }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText(/Nothing to download yet/)).toBeTruthy()
})

test('the Dark mode switch in Settings turns dark mode on and off', async () => {
  render(<ProfileView profile={makeProfile()} inbox={null} isKid={false} />)
  const dark = screen.getByRole('switch', { name: 'Dark mode' })
  await userEvent.setup().click(dark)
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(dark.getAttribute('aria-checked')).toBe('true')
  await userEvent.setup().click(dark)
  expect(document.documentElement.dataset.theme).toBe('light')
})
