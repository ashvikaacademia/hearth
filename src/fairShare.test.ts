import { expect, test } from 'vitest'
import { claimChore, createChore, markChoreDone } from './chores.ts'
import { doneThisWeek, fairShareLines, parseChoresPerWeek } from './fairShare.ts'
import type { Member } from './members.ts'

const chore = (doneOn: Date | null, by = 'sam') => {
  const made = createChore({ title: 'Dishes', incentiveCents: 0, needsCheck: false, createdBy: 'mom' }, new Date(2026, 10, 1))
  const claimed = claimChore(made, by, new Date(2026, 10, 1))
  return doneOn ? markChoreDone(claimed, doneOn) : claimed
}

test('only chores a kid finished this week (Sunday to Saturday) count', () => {
  const chores = [
    chore(new Date(2026, 10, 15, 10)), // Sunday Nov 15: this week
    chore(new Date(2026, 10, 16, 18)), // Monday: this week
    chore(new Date(2026, 10, 14, 18)), // last Saturday: last week
    chore(null), // claimed, not done
    chore(new Date(2026, 10, 16, 9), 'priya'), // someone else
  ]
  expect(doneThisWeek(chores, 'sam', '2026-11-16')).toBe(2)
})

test('the fair share lists kids only, with their progress', () => {
  const members: Member[] = [
    { id: 'mom', name: 'Mom', role: 'parent' },
    { id: 'sam', name: 'Sam', role: 'kid' },
  ]
  const lines = fairShareLines(members, [chore(new Date(2026, 10, 16, 18))], '2026-11-16', 3)
  expect(lines.map((line) => [line.member.name, line.done, line.target])).toEqual([['Sam', 1, 3]])
})

test('a target is 1 to 50 chores, or empty for none', () => {
  expect(parseChoresPerWeek('3')).toBe(3)
  expect(parseChoresPerWeek('')).toBeNull()
  expect(parseChoresPerWeek('0')).toBe('bad')
  expect(parseChoresPerWeek('2.5')).toBe('bad')
})
