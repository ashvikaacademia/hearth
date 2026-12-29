import { expect, test } from 'vitest'
import { parseAvatar } from './avatars.ts'
import type { Member } from './members.ts'
import { profileChangesFor } from './profile.ts'

const sam: Member = { id: 'sam', name: 'Sam', role: 'friend', birthYear: 1990, avatar: null }

test('a new name, age or avatar in my Profile is copied into the circle', () => {
  const changes = profileChangesFor(sam, { name: 'Samira', birthYear: 1995, avatar: { color: 'sage', extra: 'bow' } })
  expect(changes).toEqual({ name: 'Samira', birthYear: 1995, avatar: { color: 'sage', extra: 'bow' } })
})

test('nothing changes when the circle already matches, or the Profile age was never set', () => {
  expect(profileChangesFor(sam, { name: 'Sam', birthYear: 1990, avatar: null })).toBeNull()
  expect(profileChangesFor(sam, { name: null, birthYear: undefined, avatar: null })).toBeNull()
})

test('a Kid’s age is never copied from their Profile: a grown-up sets it', () => {
  const kid: Member = { ...sam, role: 'kid', birthYear: 2016 }
  expect(profileChangesFor(kid, { name: 'Sam', birthYear: 2000, avatar: null })).toBeNull()
})

test('only real avatars are read back from the database', () => {
  expect(parseAvatar({ color: 'rose', extra: 'beanie' })).toEqual({ color: 'rose', extra: 'beanie' })
  expect(parseAvatar({ color: 'neon', extra: 'beanie' })).toBeNull()
  expect(parseAvatar('cat')).toBeNull()
})
