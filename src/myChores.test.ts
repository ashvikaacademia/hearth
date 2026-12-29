import { expect, test } from 'vitest'
import { createMyChore, draftFromMyChore, markAsked, parseMyChore, sortMyChores, toggleMyChore } from './myChores.ts'

test('a new chore needs a name', () => {
  expect(createMyChore('   ')).toBeNull()
  expect(createMyChore(' water plants ')?.title).toBe('water plants')
})

test('ticking marks it done with a time, and unticking clears it', () => {
  const chore = createMyChore('laundry')!
  const done = toggleMyChore(chore, new Date('2026-11-29T10:00:00Z'))
  expect(done).toMatchObject({ done: true, doneAt: '2026-11-29T10:00:00.000Z' })
  expect(toggleMyChore(done)).toEqual({ ...chore, done: false })
})

test('to-do first with the soonest due at the top, done ones last', () => {
  const later = { ...createMyChore('later')!, dueAt: '2026-12-01T10:00:00Z' }
  const soon = { ...createMyChore('soon')!, dueAt: '2026-11-30T10:00:00Z' }
  const anytime = createMyChore('anytime')!
  const done = toggleMyChore(createMyChore('done')!)
  expect(sortMyChores([done, anytime, later, soon]).map((chore) => chore.title)).toEqual(['soon', 'later', 'anytime', 'done'])
})

test('saved chores are read back safely', () => {
  expect(parseMyChore('a', { title: 'Dishes', done: true, createdAt: '2026-11-29T10:00:00Z' })).toMatchObject({ id: 'a', title: 'Dishes', done: true })
  expect(parseMyChore('b', { title: '', createdAt: 'x' })).toBeNull()
  expect(parseMyChore('c', 'nonsense')).toBeNull()
})

test('moving to the circle fills the form with the local due time', () => {
  const due = new Date(2026, 10, 30, 19, 5) // Nov 30, 7:05 PM here
  expect(draftFromMyChore({ ...createMyChore('Trash')!, dueAt: due.toISOString() })).toEqual({ title: 'Trash', dueAt: '2026-11-30T19:05' })
  expect(draftFromMyChore(createMyChore('Trash')!).dueAt).toBe('')
})

test('asking someone tags the chore, and the tag survives a save and reload', () => {
  const asked = markAsked(createMyChore('Trash')!, 'Mom')
  expect(asked.askedTo).toBe('Mom')
  const { id, ...saved } = asked
  expect(parseMyChore(id, saved)?.askedTo).toBe('Mom')
})
