import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { createActivityEntry } from '../entries.ts'
import { MemberPage } from './MemberPage.tsx'

afterEach(cleanup)
const olly = { id: 'olly', name: 'Olly', role: 'kid' as const }

test('a kid’s hidden parts are named, and with spending hidden the saved balance shows instead', () => {
  const today = new Date()
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  render(
    <MemberPage
      member={olly}
      page={{ state: 'ready', ledger: { entries: [createActivityEntry('Went to practice', today)], rules: [] }, hidden: ['spending', 'loans'], balanceCents: 4250 }}
      todayKey={key}
      onClose={() => {}}
    />,
  )
  expect(screen.getByText(/Olly keeps their spending and who they lend to and borrow from private/)).toBeTruthy()
  expect(screen.getByTestId('balance').textContent).toBe('$42.50')
  expect(screen.getByText('Went to practice')).toBeTruthy()
})

test('a page that can’t be read says why, plainly', () => {
  render(<MemberPage member={olly} page={{ state: 'failed' }} todayKey="2026-11-16" onClose={() => {}} />)
  expect(screen.getByText(/Couldn’t load it/)).toBeTruthy()
})
