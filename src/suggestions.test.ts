import { expect, test } from 'vitest'
import { rankPastTexts, splitLastPart, suggestionsFor } from './suggestions.ts'

test('past texts are listed once each, most-used first, keeping the latest spelling', () => {
  expect(rankPastTexts(['walked dog', 'Made ginger cookies', 'Walked dog', 'gym', ' '])).toEqual([
    'Walked dog',
    'gym',
    'Made ginger cookies',
  ])
})

test('typing the start of any word suggests it, with whole-text matches first', () => {
  const ranked = ['Made ginger cookies', 'Gym', 'Ginger tea']
  expect(suggestionsFor('gin', ranked)).toEqual(['Ginger tea', 'Made ginger cookies'])
  expect(suggestionsFor('GY', ranked)).toEqual(['Gym'])
})

test('nothing is suggested for one letter, a finished match, or no match', () => {
  expect(suggestionsFor('g', ['Gym'])).toEqual([])
  expect(suggestionsFor('gym', ['Gym'])).toEqual([])
  expect(suggestionsFor('hhh', ['Gym'])).toEqual([])
})

test('at most four suggestions show', () => {
  expect(suggestionsFor('ca', ['cat', 'car', 'cab', 'cap', 'can'])).toHaveLength(4)
})

test('on the quick-add line only the part after the last comma is matched', () => {
  expect(splitLastPart('coffee 4.50, gin')).toEqual({ before: 'coffee 4.50, ', last: ' gin' })
  expect(splitLastPart('gin')).toEqual({ before: '', last: 'gin' })
})
