import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'
import type { PayHandles } from '../payApps.ts'
import { DEMO_PAY_HANDLES, PayHandlesContext } from '../payContext.ts'
import { PayButton } from './PayChooser.tsx'

afterEach(cleanup)

const withHandles = (handles: PayHandles) => (
  <PayHandlesContext.Provider value={() => Promise.resolve(handles)}>
    <PayButton personId="sam" name="Sam" amountCents={2000} note="groceries" />
  </PayHandlesContext.Provider>
)

test('Pay opens a window listing only the apps that person added, each opening the app filled in', async () => {
  render(withHandles({ venmo: 'sam-jones' }))
  await userEvent.setup().click(screen.getByRole('button', { name: 'Pay' }))
  expect(screen.getByRole('dialog', { name: 'Pay Sam $20.00' })).toBeTruthy()
  const venmo = (await screen.findByRole('link', { name: 'Venmo · @sam-jones' })) as HTMLAnchorElement
  expect(venmo.href).toContain('recipients=sam-jones&amount=20.00')
  expect(venmo.target).toBe('_blank')
  expect(screen.queryByRole('link', { name: /Cash App/ })).toBeNull()
  expect(screen.getByRole('button', { name: 'Copy the Venmo link' })).toBeTruthy()
  expect(screen.getByText(/Didn’t open\?/)).toBeTruthy()
})

test('someone with no apps added: the window says to pay their usual way', async () => {
  render(withHandles({}))
  await userEvent.setup().click(screen.getByRole('button', { name: 'Pay' }))
  expect(await screen.findByText(/hasn’t added a payment app yet/)).toBeTruthy()
})

test('the demo says its names are examples; a real person’s window does not', async () => {
  render(withHandles(DEMO_PAY_HANDLES))
  await userEvent.setup().click(screen.getByRole('button', { name: 'Pay' }))
  expect(await screen.findByText(/These are example names/)).toBeTruthy()
  cleanup()
  render(withHandles({ venmo: 'sam-jones' }))
  await userEvent.setup().click(screen.getByRole('button', { name: 'Pay' }))
  await screen.findByRole('link', { name: 'Venmo · @sam-jones' })
  expect(screen.queryByText(/These are example names/)).toBeNull()
})
