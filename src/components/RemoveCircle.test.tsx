import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { Chore } from '../chores.ts'
import { ChoreHistory } from './ChoreHistory.tsx'
import { ConfirmDialog } from './ConfirmDialog.tsx'
import { EmailLinkDialog } from './EmailLinkDialog.tsx'

afterEach(cleanup)

test('removing a circle only works after typing its name (capitals don’t matter)', async () => {
  const onConfirm = vi.fn()
  const user = userEvent.setup()
  render(
    <ConfirmDialog
      question="Remove Jain family for everyone?"
      detail="This can’t be undone."
      confirmLabel="Remove circle"
      typeToConfirm="Jain family"
      onConfirm={onConfirm}
      onCancel={() => {}}
    />,
  )
  const remove = screen.getByRole('button', { name: 'Remove circle' }) as HTMLButtonElement
  expect(remove.disabled).toBe(true)
  await user.type(screen.getByLabelText(/to confirm/), 'Jain fam')
  expect(remove.disabled).toBe(true)
  await user.type(screen.getByLabelText(/to confirm/), 'ILY ')
  expect(remove.disabled).toBe(false)
  await user.click(remove)
  expect(onConfirm).toHaveBeenCalled()
})

test('a removed circle’s chores are listed as history, newest first, with who did them', () => {
  const chore = (id: string, title: string, createdAt: string, extra: Partial<Chore> = {}): Chore => ({
    id,
    title,
    incentiveCents: 0,
    needsCheck: false,
    createdBy: 'mom',
    claimedBy: null,
    status: 'open',
    createdAt,
    ...extra,
  })
  render(
    <ChoreHistory
      circleName="Jain family"
      members={[{ id: 'sam', name: 'Sam', role: 'kid' }]}
      chores={[chore('1', 'Dishes', '2026-11-01T10:00:00Z', { status: 'done', claimedBy: 'sam' }), chore('2', 'Laundry', '2026-11-05T10:00:00Z')]}
    />,
  )
  const rows = screen.getAllByRole('listitem')
  expect(rows[0].textContent).toMatch(/Laundry.*Open/)
  expect(rows[1].textContent).toMatch(/Dishes.*Done · by Sam/)
  expect(screen.queryByRole('button')).toBeNull() // read-only: nothing to claim or change
})

test('the email step sends nothing until asked, then says where the link went', async () => {
  const user = userEvent.setup()
  const onSend = vi.fn(() => Promise.resolve('a@example.com'))
  render(<EmailLinkDialog onSend={onSend} onClose={() => {}} />)
  expect(screen.getByText(/Nothing changes until you click it/)).toBeTruthy()
  expect(onSend).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Email me the link' }))
  expect(onSend).toHaveBeenCalledTimes(1)
  expect(await screen.findByText(/We sent a link to a@example.com/)).toBeTruthy()
})
