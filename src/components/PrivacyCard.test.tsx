import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { NOTHING_HIDDEN } from '../privacy.ts'
import { PrivacyCard } from './PrivacyCard.tsx'

afterEach(cleanup)
const box = (name: RegExp) => screen.getByRole('checkbox', { name }) as HTMLInputElement

test('under 13, every switch is off and locked', () => {
  render(<PrivacyCard age={10} privacy={NOTHING_HIDDEN} onSave={vi.fn()} />)
  expect(box(/day log/).disabled).toBe(true)
  expect(screen.getByText(/From 13 you can choose/)).toBeTruthy()
})

test('at 14 only the day log can be hidden; at 17 spending and loans too', async () => {
  const onSave = vi.fn(() => Promise.resolve())
  render(<PrivacyCard age={14} privacy={NOTHING_HIDDEN} onSave={onSave} />)
  expect(box(/spending/).disabled).toBe(true)
  await userEvent.setup().click(box(/day log/))
  expect(onSave).toHaveBeenCalledWith({ dayLog: true, spending: false, loans: false })
  cleanup()
  render(<PrivacyCard age={17} privacy={NOTHING_HIDDEN} onSave={onSave} />)
  expect(box(/spending/).disabled).toBe(false)
  expect(box(/lend/).disabled).toBe(false)
})
