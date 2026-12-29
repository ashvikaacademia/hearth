// The admin page: totals and the user list; an error if the database refuses.
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'
import { type DirectoryEntry, directoryTotals } from '../admin.ts'
import { AdminView } from './AdminView.tsx'

afterEach(cleanup)

const day = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000)
const people: DirectoryEntry[] = [
  { uid: 'a', name: 'Alex', email: 'alex@x.com', joinedAt: day(30), lastSeenAt: day(1), circleCount: 1 },
  { uid: 'b', name: '<img src=x onerror=alert(1)>', email: 'b@x.com', joinedAt: day(2), lastSeenAt: day(2), circleCount: 0 },
  { uid: 'c', name: 'Sam', email: null, joinedAt: day(40), lastSeenAt: day(20), circleCount: 2 },
]

test('the totals count people, new and active this week, and people in a circle', () => {
  expect(directoryTotals(people)).toEqual({ people: 3, newThisWeek: 1, activeThisWeek: 2, inACircle: 2 })
})

test('the list shows everyone, newest visit first, with names as plain text (no script runs)', async () => {
  const user = userEvent.setup()
  render(<AdminView load={() => Promise.resolve(people)} />)
  const rows = await screen.findAllByRole('listitem')
  const names = rows.map((row) => row.querySelector('.timeline-text')?.textContent)
  expect(names).toEqual(['Alex', '<img src=x onerror=alert(1)>', 'Sam'])
  expect(document.querySelector('img')).toBeNull() // the name stayed text
  await user.type(screen.getByLabelText('Search by name or email'), 'sam')
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
})

test('if the database refuses, it says so', async () => {
  render(<AdminView load={() => Promise.reject(new Error('permission-denied'))} />)
  expect((await screen.findByRole('alert')).textContent).toContain('Only the admin account')
})
