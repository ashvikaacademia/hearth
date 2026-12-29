import type { PasswordValidationStatus } from 'firebase/auth'
import { expect, test } from 'vitest'
import { missingRules, passwordChecks } from './passwordRules.ts'

// Shaped like Firebase's answer for a 10+ characters, uppercase and number policy.
function status(overrides: Partial<PasswordValidationStatus>): PasswordValidationStatus {
  return {
    isValid: false,
    meetsMinPasswordLength: true,
    containsUppercaseLetter: false,
    containsNumericCharacter: true,
    passwordPolicy: {
      customStrengthOptions: { minPasswordLength: 10, containsUppercaseLetter: true, containsNumericCharacter: true },
      allowedNonAlphanumericCharacters: '',
      enforcementState: 'ENFORCE',
      forceUpgradeOnSignin: true,
    },
    ...overrides,
  } as PasswordValidationStatus
}

test('only the rules switched on in the policy are listed, each marked met or not', () => {
  expect(passwordChecks(status({}))).toEqual([
    { label: 'At least 10 characters', met: true },
    { label: 'An uppercase letter', met: false },
    { label: 'A number', met: true },
  ])
})

test('what is still missing is said in plain words', () => {
  expect(missingRules(passwordChecks(status({})))).toBe('an uppercase letter')
  expect(missingRules(passwordChecks(status({ containsNumericCharacter: false })))).toBe('an uppercase letter and a number')
})
