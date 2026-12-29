import { describe, expect, it } from 'vitest'
import { capitalizeFirst } from './capitalize.ts'

describe('capitalizeFirst', () => {
  it('capitalises the first word only', () => {
    expect(capitalizeFirst('made ginger cookies')).toBe('Made ginger cookies')
  })
  it('leaves text that starts with a number, a capital, or nothing alone', () => {
    expect(capitalizeFirst('4.50 coffee')).toBe('4.50 coffee')
    expect(capitalizeFirst('Met Jake')).toBe('Met Jake')
    expect(capitalizeFirst('')).toBe('')
  })
})

it('leaves words that already have a capital inside, like iPhone, are left alone', () => {
  expect(capitalizeFirst('iPhone charger')).toBe('iPhone charger')
  expect(capitalizeFirst('eBay order')).toBe('eBay order')
})
