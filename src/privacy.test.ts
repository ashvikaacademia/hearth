import { expect, test } from 'vitest'
import { hideableAt, visibleParts } from './privacy.ts'

test('what a kid can hide grows with age', () => {
  expect(hideableAt(null)).toEqual([])
  expect(hideableAt(12)).toEqual([])
  expect(hideableAt(13)).toEqual(['dayLog'])
  expect(hideableAt(15)).toEqual(['dayLog'])
  expect(hideableAt(16)).toEqual(['dayLog', 'spending', 'loans'])
})

test('hiding only works where the age allows it', () => {
  const hideAll = { dayLog: true, spending: true, loans: true }
  expect(visibleParts(hideAll, 11)).toEqual(['dayLog', 'spending', 'loans']) // too young: nothing hidden
  expect(visibleParts(hideAll, 14)).toEqual(['spending', 'loans'])
  expect(visibleParts(hideAll, 17)).toEqual([])
  expect(visibleParts({ dayLog: false, spending: true, loans: false }, 17)).toEqual(['dayLog', 'loans'])
})
