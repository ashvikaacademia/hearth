// A Google Calendar event in Hearth's calendar can become a task (a planned day log entry) or a chore.
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { choreDraftFromEvent } from '../chores.ts'
import { entryFromEvent } from '../icsImport.ts'
import type { GoogleCalendar } from '../useGoogleCalendar.ts'
import { HistoryCalendar } from './HistoryCalendar.tsx'

afterEach(cleanup)

const laundry = { uid: 'g1', title: 'Laundry', start: new Date(2026, 10, 28, 17, 0), allDay: false }
const google: GoogleCalendar = {
  status: 'on',
  events: [laundry],
  error: '',
  connect: () => {},
  disconnect: () => {},
  refresh: () => {},
  refreshing: false,
  updatedAt: null,
}

function showDay(entries = [] as ReturnType<typeof entryFromEvent>[], onMakeChore = vi.fn()) {
  const onAdd = vi.fn()
  render(
    <HistoryCalendar
      entries={entries}
      chores={[]}
      rules={[]}
      choreRepeats={[]}
      todayKey="2026-11-23"
      startOnDay="2026-11-28"
      onRemove={() => {}}
      onAdd={onAdd}
      googleCalendar={google}
      onMakeChore={onMakeChore}
    />,
  )
  return { onAdd, onMakeChore }
}

test('Add as a task copies the event into the day log once', async () => {
  const user = userEvent.setup()
  const { onAdd } = showDay()
  await user.click(screen.getByRole('button', { name: 'Add "Laundry" as a task' }))
  expect(onAdd).toHaveBeenCalledWith([expect.objectContaining({ kind: 'activity', text: 'Laundry', date: '2026-11-28' })])
})

test('once added, the event says so and the task button goes', () => {
  showDay([entryFromEvent(laundry)])
  expect(screen.getByText(/added to Hearth/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Add "Laundry" as a task' })).toBeNull()
})

test('Make a chore hands the event on, and the chore form gets its name and due time', async () => {
  const user = userEvent.setup()
  const { onMakeChore } = showDay()
  await user.click(screen.getByRole('button', { name: 'Make "Laundry" a chore' }))
  expect(onMakeChore).toHaveBeenCalledWith(laundry)
  expect(choreDraftFromEvent(laundry)).toEqual({ title: 'Laundry', dueAt: '2026-11-28T17:00' })
  expect(choreDraftFromEvent({ ...laundry, allDay: true }).dueAt).toBe('2026-11-28T23:59') // by the end of the day
})

test('moving one of my chores fills in the circle’s add form', async () => {
  const { ChoresView } = await import('./ChoresView.tsx')
  Element.prototype.scrollIntoView = vi.fn() // jsdom has no scrolling
  const me = { id: 'me', name: 'Ashvika', role: 'parent' as const }
  render(
    <ChoresView
      me={me}
      members={[me]}
      chores={[]}
      repeats={[]}
      todayKey="2026-11-23"
      onChangeChores={() => {}}
      onAddChores={() => {}}
      onStopRepeat={() => {}}
      draft={choreDraftFromEvent(laundry)}
    />,
  )
  expect((screen.getByLabelText('Chore') as HTMLInputElement).value).toBe('Laundry')
  expect((screen.getByLabelText(/Due/) as HTMLInputElement).value).toBe('2026-11-28T17:00')
  expect(screen.getByText(/Moving from My chores/)).toBeTruthy()
})
