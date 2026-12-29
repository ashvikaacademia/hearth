import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { alertSettings } from '../alerts.ts'
import { NotificationPrompt } from './NotificationPrompt.tsx'

// jsdom has no notifications: a stand-in browser that hasn't been asked yet, and answers "allow".
beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('Notification', { permission: 'default', requestPermission: vi.fn(() => Promise.resolve('granted')) })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('a new device is offered notifications once; Turn on asks the browser and switches pop-ups on', async () => {
  render(<NotificationPrompt />)
  await userEvent.setup().click(screen.getByRole('button', { name: 'Turn on' }))
  expect(Notification.requestPermission).toHaveBeenCalled()
  expect(alertSettings().popups).toBe(true)
  expect(screen.queryByRole('heading', { name: 'Get notified?' })).toBeNull()
  cleanup()
  render(<NotificationPrompt />) // signing in again on this device: not asked again
  expect(screen.queryByRole('heading', { name: 'Get notified?' })).toBeNull()
})

test('Not now closes it and it stays closed on this device', async () => {
  render(<NotificationPrompt />)
  await userEvent.setup().click(screen.getByRole('button', { name: 'Not now' }))
  expect(Notification.requestPermission).not.toHaveBeenCalled()
  cleanup()
  render(<NotificationPrompt />)
  expect(screen.queryByRole('heading', { name: 'Get notified?' })).toBeNull()
})
