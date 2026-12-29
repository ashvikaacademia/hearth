import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { claimChore, createChore, markChoreDone } from '../chores.ts'
import type { Member } from '../members.ts'
import { FairShareCard } from './FairShareCard.tsx'

afterEach(cleanup)

const mom: Member = { id: 'mom', name: 'Mom', role: 'parent' }
const sam: Member = { id: 'sam', name: 'Sam', role: 'kid' }
const todayKey = '2026-11-16'
const doneToday = markChoreDone(
  claimChore(createChore({ title: 'Dishes', incentiveCents: 0, needsCheck: false, createdBy: 'mom' }, new Date(2026, 10, 16)), 'sam'),
  new Date(2026, 10, 16, 18),
)

test('whoever made the circle sets a weekly target; a bad number is refused', async () => {
  const user = userEvent.setup()
  const onSet = vi.fn(() => Promise.resolve())
  render(<FairShareCard me={mom} members={[mom, sam]} chores={[]} todayKey={todayKey} perWeek={null} canSet onSet={onSet} />)
  await user.type(screen.getByLabelText('Chores each kid does a week (optional)'), '0')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('alert').textContent).toMatch(/from 1 to 50/)
  await user.clear(screen.getByLabelText('Chores each kid does a week (optional)'))
  await user.type(screen.getByLabelText('Chores each kid does a week (optional)'), '3')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(onSet).toHaveBeenCalledWith(3)
})

test('a kid sees their progress this week, and can’t change the target', () => {
  render(<FairShareCard me={sam} members={[mom, sam]} chores={[doneToday]} todayKey={todayKey} perWeek={3} canSet={false} onSet={vi.fn()} />)
  expect(screen.getByText('You: 1 of 3')).toBeTruthy()
  expect(screen.queryByLabelText('Chores each kid does a week (optional)')).toBeNull()
})
