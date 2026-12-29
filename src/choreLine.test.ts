import { expect, test } from 'vitest'
import { describeChoreLine, parseChoreLines } from './choreLine.ts'

const thursday = new Date(2026, 11, 10, 15, 0) // Thursday, Dec 10, 3 PM

test('one line, several chores: pay, a due day and time, a repeat, and no check', () => {
  const [dishes, trash, laundry] = parseChoreLines('dishes $2 friday 7pm, trash every day, laundry no check', thursday)
  expect(dishes).toMatchObject({ title: 'dishes', incentiveCents: 200, needsCheck: true })
  expect(new Date(dishes.dueAt!)).toEqual(new Date(2026, 11, 11, 19, 0))
  expect(trash).toMatchObject({ title: 'trash', incentiveCents: 0, repeat: { every: 1, unit: 'day', startDate: '2026-12-10' } })
  expect(laundry).toMatchObject({ title: 'laundry', needsCheck: false })
  expect(laundry.dueAt).toBeUndefined()
})

test('other ways people say it', () => {
  const [mow, walk, bins, cook] = parseChoreLines('mow the lawn 10 dollars weekly, walk the dog every monday 7am, bins tomorrow, cook dinner 5', thursday)
  expect(mow).toMatchObject({ title: 'mow the lawn', incentiveCents: 1000, repeat: { unit: 'week' } })
  expect(walk).toMatchObject({ title: 'walk the dog', repeat: { unit: 'week', startDate: '2026-12-14', dueTime: '07:00' } })
  expect(new Date(bins.dueAt!)).toEqual(new Date(2026, 11, 11, 20, 0)) // a day with no time: by 8 PM
  expect(cook).toMatchObject({ title: 'cook dinner', incentiveCents: 500 })
})

test('words it doesn’t know stay in the name, and empty parts are skipped', () => {
  expect(parseChoreLines('feed 2 cats', thursday)[0]).toMatchObject({ title: 'feed 2 cats', incentiveCents: 0 })
  expect(parseChoreLines(' , ,', thursday)).toEqual([])
})

test('the preview says what will be added', () => {
  const [dishes] = parseChoreLines('dishes $2 every 2 weeks no check', thursday)
  expect(describeChoreLine(dishes)).toBe('"dishes" · pays $2.00 · every 2 weeks · no check')
})

test('a repeat whose time already passed today starts tomorrow, so it isn’t late at once (found trying it at night)', () => {
  const night = new Date(2026, 11, 10, 22, 30)
  expect(parseChoreLines('trash every day 8pm', night)[0].repeat).toMatchObject({ startDate: '2026-12-11', dueTime: '20:00' })
  expect(parseChoreLines('trash every day 11pm', night)[0].repeat).toMatchObject({ startDate: '2026-12-10' })
})

test('"Keep as one chore": the commas stay in one name, and pay and day still work', () => {
  const chores = parseChoreLines('clean room, make bed, vacuum $5 saturday', thursday, true)
  expect(chores).toHaveLength(1)
  expect(chores[0]).toMatchObject({ title: 'clean room, make bed, vacuum', incentiveCents: 500 })
  expect(new Date(chores[0].dueAt!).getDay()).toBe(6)
  expect(parseChoreLines('clean room, make bed', thursday)).toHaveLength(2) // split unless asked
})
