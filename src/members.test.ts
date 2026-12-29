import { expect, test } from 'vitest'
import {
  ageFromBirthYear,
  birthYearFromAge,
  canSetAgeOf,
  cleanRoleName,
  isAdult,
  parseAge,
  roleText,
  whyCantLeave,
  whyCantRemove,
} from './members.ts'

test('age decides who is a grown-up: under 18 counts as a kid, whatever the role', () => {
  const today = new Date(2026, 10, 8) // November 8, 2026
  const sibling = { id: 's', name: 'Ria', role: 'sibling' as const }
  expect(isAdult(sibling, today)).toBe(true) // no age: a grown-up, as before
  expect(isAdult({ ...sibling, birthYear: 2016 }, today)).toBe(false) // 10
  expect(isAdult({ ...sibling, birthYear: 2008 }, today)).toBe(true) // 18
  expect(isAdult({ id: 'k', name: 'Sam', role: 'kid', birthYear: 1990 }, today)).toBe(false) // Kid role stays a kid
})

test('only the birth year is kept; the age goes up by itself each January', () => {
  const year = birthYearFromAge(12, new Date(2026, 10, 8))
  expect(year).toBe(2014)
  expect(ageFromBirthYear(year, new Date(2027, 0, 1))).toBe(13)
})

test('an age must be a whole number from 0 to 120', () => {
  expect(parseAge('12')).toBe(12)
  expect(parseAge(' 0 ')).toBe(0)
  expect(parseAge('12.5')).toBeNull()
  expect(parseAge('-3')).toBeNull()
  expect(parseAge('121')).toBeNull()
  expect(parseAge('twelve')).toBeNull()
})

test('you set your own age, a grown-up sets a Kid’s, and nobody sets another grown-up’s', () => {
  const mom = { id: 'mom', name: 'Mom', role: 'parent' as const }
  const sam = { id: 'sam', name: 'Sam', role: 'kid' as const }
  const ria = { id: 'ria', name: 'Ria', role: 'sibling' as const }
  expect(canSetAgeOf(mom, mom)).toBe(true)
  expect(canSetAgeOf(mom, sam)).toBe(true)
  expect(canSetAgeOf(mom, ria)).toBe(false)
  expect(canSetAgeOf(ria, mom)).toBe(false)
  expect(canSetAgeOf(sam, sam)).toBe(false) // a Kid can't change their own
})

test('kids can’t remove or leave; the maker can’t be removed; kids are never left without a grown-up', () => {
  const mom = { id: 'mom', name: 'Mom', role: 'parent' as const }
  const dad = { id: 'dad', name: 'Dad', role: 'parent' as const }
  const sam = { id: 'sam', name: 'Sam', role: 'kid' as const }
  const family = [mom, dad, sam]

  expect(whyCantRemove(dad, sam, family, 'mom')).toBeNull()
  expect(whyCantRemove(dad, mom, family, 'mom')).toMatch(/made this circle/)
  expect(whyCantRemove(sam, dad, family, 'mom')).toMatch(/Only grown-ups/)
  expect(whyCantLeave(sam, family)).toMatch(/Kids can’t leave/)
  expect(whyCantLeave(dad, family)).toBeNull() // Mom stays with Sam

  // With Dad gone, Mom is the last grown-up: she can't leave Sam alone.
  expect(whyCantLeave(mom, [mom, sam])).toMatch(/only grown-up/)
  expect(whyCantLeave(mom, [mom])).toBeNull() // no kids: fine to leave
})

test('the Other role can have its own name, kept short', () => {
  expect(roleText({ role: 'other', roleName: 'Aunt' })).toBe('Aunt')
  expect(roleText({ role: 'other', roleName: null })).toBe('Other')
  expect(roleText({ role: 'parent', roleName: 'Aunt' })).toBe('Parent') // only Other uses it
  expect(cleanRoleName('   ')).toBeNull()
  expect(cleanRoleName('  Coach  ')).toBe('Coach')
  expect(cleanRoleName('a very long role name indeed')?.length).toBe(20)
})
