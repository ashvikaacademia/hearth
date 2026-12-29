import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { NOTHING_SHARED } from '../privacy.ts'
import { MemberPage } from './MemberPage.tsx'
import { PrivacyCard } from './PrivacyCard.tsx'
import { SharingCard } from './SharingCard.tsx'

afterEach(cleanup)

test('a grown-up shares nothing until they tick it', async () => {
  const onSave = vi.fn(() => Promise.resolve())
  render(<SharingCard sharing={NOTHING_SHARED} onSave={onSave} />)
  for (const box of screen.getAllByRole('checkbox')) expect((box as HTMLInputElement).checked).toBe(false)
  await userEvent.setup().click(screen.getByRole('checkbox', { name: 'My total balance' }))
  expect(onSave).toHaveBeenCalledWith({ ...NOTHING_SHARED, balance: true })
})

test('a 10-year-old can hide their day log once a grown-up allows it', () => {
  render(<PrivacyCard age={10} granted privacy={{ dayLog: false, spending: false, loans: false }} onSave={vi.fn()} />)
  expect((screen.getByRole('checkbox', { name: /day log/ }) as HTMLInputElement).disabled).toBe(false)
  expect((screen.getByRole('checkbox', { name: /spending/ }) as HTMLInputElement).disabled).toBe(true)
})

test('a page sharing nothing says so, and how to change it', () => {
  render(
    <MemberPage
      member={{ id: 'dad', name: 'Dad', role: 'partner' }}
      page={{ state: 'ready', ledger: { entries: [], rules: [] }, hidden: ['dayLog', 'spending', 'loans'], balanceCents: null }}
      todayKey="2026-11-16"
      onClose={() => {}}
    />,
  )
  expect(screen.getByText(/Dad isn’t sharing anything yet/)).toBeTruthy()
})
