import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { Member } from '../members.ts'
import { createSharedExpense } from '../sharedBook.ts'
import { SharedBookCard } from './SharedBookCard.tsx'

afterEach(cleanup)

const mom: Member = { id: 'mom', name: 'Mom', role: 'parent' }
const dad: Member = { id: 'dad', name: 'Dad', role: 'partner' }

test('shared spending isn’t split unless you tick it, and then it is split between who you tick', async () => {
  const user = userEvent.setup()
  const onAdd = vi.fn(() => Promise.resolve())
  render(<SharedBookCard circleName="Home" me={mom} members={[mom, dad]} entries={[]} onAdd={onAdd} onRemove={vi.fn()} />)
  expect((screen.getByLabelText('Split it') as HTMLInputElement).checked).toBe(false)

  await user.type(screen.getByLabelText('I paid'), '40')
  await user.type(screen.getByLabelText('For'), 'rent')
  await user.click(screen.getByRole('button', { name: 'Add' }))
  expect(onAdd).toHaveBeenLastCalledWith(expect.objectContaining({ amountCents: 4000, note: 'rent', splitWith: [] }), true)

  await user.type(screen.getByLabelText('I paid'), '30')
  await user.click(screen.getByLabelText('Split it'))
  await user.click(screen.getByRole('button', { name: 'Add' }))
  expect(onAdd).toHaveBeenLastCalledWith(expect.objectContaining({ amountCents: 3000, splitWith: ['mom', 'dad'] }), true)
  expect(await screen.findByText('Added and split between 2.')).toBeTruthy()
})

test('who owes whom shows, and the one who owes can record paying back', async () => {
  const user = userEvent.setup()
  const onAdd = vi.fn(() => Promise.resolve())
  const groceries = createSharedExpense(3000, 'Groceries', 'mom', ['mom', 'dad'], new Date())
  render(<SharedBookCard circleName="Home" me={dad} members={[mom, dad]} entries={[groceries]} onAdd={onAdd} onRemove={vi.fn()} />)
  expect(screen.getByText('You owe Mom $15.00')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'I paid them back' }))
  expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ kind: 'payback', amountCents: 1500, paidBy: 'dad', to: 'mom' }), true)
})
