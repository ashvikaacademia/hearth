import { afterEach, expect, test } from 'vitest'
import { createActivityEntry } from './entries.ts'
import { demoInMemory, keepDemoInMemory, loadEntries, saveEntries } from './storage.ts'

afterEach(() => localStorage.clear())

test('the demo keeps everything in memory, so nothing lands in the browser or a later account', () => {
  expect(demoInMemory()).toBe(false)
  keepDemoInMemory()
  expect(demoInMemory()).toBe(true)
  saveEntries('me', [createActivityEntry('tried the demo', new Date())])
  expect(loadEntries('me')).toMatchObject([{ kind: 'activity', text: 'tried the demo' }])
  expect(localStorage.length).toBe(0) // the real browser storage stays empty
})
