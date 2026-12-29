import { expect, test } from 'vitest'
import { makeRoomForTabNotes } from './storageRoom.ts'

// A pretend localStorage that holds at most `limit` characters.
function fakeStore(limit: number, start: Record<string, string>) {
  const data = new Map(Object.entries(start))
  const used = () => [...data.values()].reduce((sum, value) => sum + value.length, 0)
  return {
    data,
    get length() {
      return data.size
    },
    key: (index: number) => [...data.keys()][index] ?? null,
    removeItem: (key: string) => void data.delete(key),
    setItem: (key: string, value: string) => {
      if (used() - (data.get(key)?.length ?? 0) + value.length > limit) throw new Error('QuotaExceededError')
      data.set(key, value)
    },
  }
}

test('full storage: only the database’s old tab notes are removed, and my settings stay', () => {
  const store = fakeStore(100_000, { 'firestore_clients_a': 'x'.repeat(60_000), 'hearth.theme': 'dark' })
  expect(makeRoomForTabNotes(store)).toBe(true)
  expect(store.data.has('firestore_clients_a')).toBe(false)
  expect(store.data.get('hearth.theme')).toBe('dark')
  expect(store.data.has('hearth.roomCheck')).toBe(false) // the check leaves nothing behind
})

test('room to spare: nothing is touched', () => {
  const store = fakeStore(1_000_000, { 'firestore_clients_a': 'x' })
  expect(makeRoomForTabNotes(store)).toBe(true)
  expect(store.data.has('firestore_clients_a')).toBe(true)
})
