import { expect, test } from 'vitest'
import { DEFAULT_ALERTS, newArrivals, parseAlertSettings } from './alerts.ts'
import type { InboxItem } from './inbox.ts'

const opened = new Date('2026-11-30T20:00:00Z')
const item = (id: string, at: string, read = false): InboxItem => ({
  id,
  kind: 'choreRequest',
  circleId: 'c',
  circleName: 'Family',
  fromName: 'Sam',
  createdAt: new Date(at),
  read,
  readAt: null,
})

test('only new, unread messages that arrived after Hearth opened alert, and each only once', () => {
  const alerted = new Set(['already'])
  const items = [
    item('new', '2026-11-30T20:05:00Z'),
    item('old', '2026-11-29T09:00:00Z'), // waiting from before: no chime on opening Hearth
    item('read', '2026-11-30T20:06:00Z', true),
    item('already', '2026-11-30T20:07:00Z'),
  ]
  expect(newArrivals(items, alerted, opened).map((found) => found.id)).toEqual(['new'])
})

test('settings read back safely: missing or odd values become the defaults', () => {
  expect(parseAlertSettings(null)).toEqual(DEFAULT_ALERTS)
  expect(parseAlertSettings('not json')).toEqual(DEFAULT_ALERTS)
  expect(parseAlertSettings('{"sound":false,"chime":"drop","volume":80,"popups":true}')).toEqual({
    sound: false,
    chime: 'drop',
    volume: 80,
    popups: true,
  })
  expect(parseAlertSettings('{"chime":"siren","volume":500}')).toEqual(DEFAULT_ALERTS)
})
