import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { createMyChore } from '../myChores.ts'
import type { MyChores } from '../useMyChores.ts'
import { MyChoresCard } from './MyChoresCard.tsx'

afterEach(cleanup)

const list = (chores = [createMyChore('Fold laundry')!]): MyChores => ({ chores, status: 'ready', save: vi.fn(), remove: vi.fn() })

test('adds a chore to my list, and asks for a name first', async () => {
  const user = userEvent.setup()
  const mine = list([])
  render(<MyChoresCard mine={mine} canMove={false} onMoveToCircle={() => {}} />)
  expect(screen.getByText('Nothing on your list yet.')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'More options' })) // the To do and Due boxes
  await user.click(screen.getByRole('button', { name: 'Add to my chores' }))
  expect(screen.getByRole('alert').textContent).toContain('Name the chore')
  await user.type(screen.getByLabelText('To do'), 'Water plants')
  await user.click(screen.getByRole('button', { name: 'Add to my chores' }))
  expect(mine.save).toHaveBeenCalledWith(expect.objectContaining({ title: 'Water plants', done: false }))
})

test('ticking a chore saves it as done', async () => {
  const user = userEvent.setup()
  const mine = list()
  render(<MyChoresCard mine={mine} canMove={false} onMoveToCircle={() => {}} />)
  await user.click(screen.getByRole('checkbox', { name: /Fold laundry/ }))
  expect(mine.save).toHaveBeenCalledWith(expect.objectContaining({ title: 'Fold laundry', done: true }))
})

test('only grown-ups in a circle can move a chore to the circle', async () => {
  const user = userEvent.setup()
  const onMove = vi.fn()
  const { rerender } = render(<MyChoresCard mine={list()} canMove={false} onMoveToCircle={onMove} />)
  expect(screen.queryByRole('button', { name: /to the circle/ })).toBeNull()
  rerender(<MyChoresCard mine={list()} canMove onMoveToCircle={onMove} />)
  await user.click(screen.getByRole('button', { name: 'Move "Fold laundry" to the circle' }))
  expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ title: 'Fold laundry' }))
})

test('my chores in one line: several at once with a due day, or one with several parts; pay words stay in the name', async () => {
  const user = userEvent.setup()
  const mine = list([])
  render(<MyChoresCard mine={mine} canMove={false} onMoveToCircle={() => {}} />)
  const box = screen.getByLabelText('Type it the way you’d say it')
  await user.type(box, 'water plants tomorrow, call grandma{Enter}')
  expect(mine.save).toHaveBeenCalledTimes(2)
  expect(mine.save).toHaveBeenCalledWith(expect.objectContaining({ title: 'Water plants', dueAt: expect.any(String) }))
  expect(mine.save).toHaveBeenCalledWith(expect.objectContaining({ title: 'Call grandma' }))
  await user.type(box, 'clean room, make bed')
  await user.click(screen.getByLabelText('Keep as one chore'))
  await user.click(screen.getByRole('button', { name: 'Add' }))
  expect(mine.save).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Clean room, make bed' }))
  await user.type(box, 'buy milk $5{Enter}') // My chores have no pay: "$5" stays part of it
  expect(mine.save).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Buy milk $5' }))
})
