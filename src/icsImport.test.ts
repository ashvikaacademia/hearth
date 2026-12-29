import { expect, test } from 'vitest'
import { entryFromEvent, icsDate, readCalendarFile } from './icsImport.ts'

const file = [
  'BEGIN:VCALENDAR',
  'BEGIN:VEVENT',
  'UID:abc@google.com',
  'DTSTART:20261124T150000Z',
  'SUMMARY:Team meeting\\, room 2',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:def@google.com',
  'DTSTART;VALUE=DATE:20261126',
  'SUMMARY:Thanksgiving dinner with a very long title that goes on and',
  '  on',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'DTSTART:20261127T090000',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n')

test('a calendar file’s events are read, with folded lines and escaped commas', () => {
  const events = readCalendarFile(file)
  expect(events.map((event) => [event.title, event.allDay])).toEqual([
    ['Team meeting, room 2', false],
    ['Thanksgiving dinner with a very long title that goes on and on', true],
  ]) // the third has no title, so it's left out
  expect(events[0].start.toISOString()).toBe('2026-11-24T15:00:00.000Z')
})

test('timed events keep their time; all-day ones go in All day; the same file gives the same ids', () => {
  const [meeting, dinner] = readCalendarFile(file)
  expect(entryFromEvent(meeting).happenedAt).toBe('2026-11-24T15:00:00.000Z')
  expect(entryFromEvent(dinner)).toMatchObject({ date: '2026-11-26', kind: 'activity' })
  expect(entryFromEvent(dinner).happenedAt).toBeUndefined()
  expect(entryFromEvent(meeting).id).toBe(entryFromEvent(readCalendarFile(file)[0]).id)
})

test('dates that aren’t dates are refused', () => {
  expect(icsDate('tomorrow')).toBeNull()
})
