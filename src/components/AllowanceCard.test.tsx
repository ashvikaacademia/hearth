import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { Allowance } from '../allowance.ts'
import type { Member } from '../members.ts'
import { AllowanceCard } from './AllowanceCard.tsx'

afterEach(cleanup)

const mom: Member = { id: 'mom', name: 'Mom', role: 'parent' }
const sam: Member = { id: 'sam', name: 'Sam', role: 'kid' }
const weekly: Allowance = {
  id: 'al1', from: 'mom', to: 'sam', amountCents: 500, every: 1, unit: 'week', startDate: '2026-11-02',
  paymentMode: 'Cash', createdAt: '2026-11-02T00:00:00Z',
}

test('a grown-up starts an allowance for a kid, weekly by default', async () => {
  const user = userEvent.setup()
  const onStart = vi.fn(() => Promise.resolve())
  render(<AllowanceCard me={mom} members={[mom, sam]} allowances={[]} todayKey="2026-11-16" onStart={onStart} onStop={vi.fn()} />)
  await user.type(screen.getByLabelText('Amount'), '5')
  await user.click(screen.getByRole('button', { name: 'Start allowance' }))
  expect(onStart).toHaveBeenCalledWith(
    expect.objectContaining({ from: 'mom', to: 'sam', amountCents: 500, every: 1, unit: 'week', startDate: '2026-11-16', paymentMode: 'Cash' }),
  )
})

test('a kid sees what they get, with no form and no Stop', () => {
  render(<AllowanceCard me={sam} members={[mom, sam]} allowances={[weekly]} todayKey="2026-11-16" onStart={vi.fn()} onStop={vi.fn()} />)
  expect(screen.getByText('Mom gives you $5.00')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Start allowance' })).toBeNull()
  expect(screen.queryByRole('button', { name: /Stop/ })).toBeNull()
})
