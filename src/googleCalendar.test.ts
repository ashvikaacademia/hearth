import { afterEach, expect, test, vi } from 'vitest'
import { timelineItems } from './calendarItems.ts'
import { CalendarExpired, fetchCalendarEvents } from './cloudAccount.ts'

vi.mock('./firebase.ts', () => ({ auth: {}, db: {}, firebaseConfigured: true }))
afterEach(() => vi.unstubAllGlobals())

const answer = (status: number, body: unknown) =>
  vi.fn(() => Promise.resolve({ status, ok: status < 300, json: () => Promise.resolve(body) } as Response))

test('Google Calendar events are read: timed, all-day and untitled ones; cancelled ones are left out', async () => {
  const fetch = answer(200, {
    items: [
      { id: 'a', summary: 'Team meeting', start: { dateTime: '2026-11-24T15:00:00Z' } },
      { id: 'b', summary: 'Thanksgiving', start: { date: '2026-11-26' } },
      { id: 'c', start: { dateTime: '2026-11-25T09:00:00Z' } },
      { id: 'd', summary: 'Moved', status: 'cancelled', start: { dateTime: '2026-11-25T10:00:00Z' } },
    ],
  })
  vi.stubGlobal('fetch', fetch)
  const events = await fetchCalendarEvents('token', new Date('2026-11-01'), new Date('2026-12-01'))
  expect(events.map((event) => [event.title, event.allDay])).toEqual([
    ['Team meeting', false],
    ['Thanksgiving', true],
    ['(busy)', false],
  ])
  // Read-only: a plain GET with the key, nothing else.
  const [url, options] = fetch.mock.calls[0] as unknown as [URL, RequestInit]
  expect(String(url)).toContain('/calendars/primary/events')
  expect(options.method).toBeUndefined()
})

test('an hour-old key says to reconnect', async () => {
  vi.stubGlobal('fetch', answer(401, {}))
  await expect(fetchCalendarEvents('old', new Date(), new Date())).rejects.toBeInstanceOf(CalendarExpired)
})

test('Google Calendar events sit on the Day timeline at their time, in their own colour', () => {
  const start = new Date(2026, 10, 24, 15, 0)
  const [item] = timelineItems(
    '2026-11-24',
    { dayEntries: [], dayChores: [], dayPlanned: [], dayEvents: [{ uid: 'a', title: 'Team meeting', start, allDay: false }] },
    new Date(2026, 10, 24, 9, 0),
  )
  expect(item).toMatchObject({ kind: 'events', text: 'Team meeting', minutes: 15 * 60, toDo: true })
})
