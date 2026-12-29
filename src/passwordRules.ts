// Turns Firebase's password check into a checklist a person can read.
// The rules come from the password policy set in the Firebase console, so changing them there
// changes this list too, with nothing to update in Hearth.

import type { PasswordValidationStatus } from 'firebase/auth'

export interface PasswordCheck {
  label: string
  met: boolean
}

export function passwordChecks(status: PasswordValidationStatus): PasswordCheck[] {
  const rules = status.passwordPolicy.customStrengthOptions
  const checks: PasswordCheck[] = []
  // Only the rules that are switched on in the policy are listed.
  if (rules.minPasswordLength) {
    checks.push({ label: `At least ${rules.minPasswordLength} characters`, met: status.meetsMinPasswordLength ?? false })
  }
  // "At most 4096 characters" is almost always met, so it's only listed when it isn't.
  if (rules.maxPasswordLength && !status.meetsMaxPasswordLength) {
    checks.push({ label: `At most ${rules.maxPasswordLength} characters`, met: status.meetsMaxPasswordLength ?? false })
  }
  if (rules.containsLowercaseLetter) {
    checks.push({ label: 'A lowercase letter', met: status.containsLowercaseLetter ?? false })
  }
  if (rules.containsUppercaseLetter) {
    checks.push({ label: 'An uppercase letter', met: status.containsUppercaseLetter ?? false })
  }
  if (rules.containsNumericCharacter) {
    checks.push({ label: 'A number', met: status.containsNumericCharacter ?? false })
  }
  if (rules.containsNonAlphanumericCharacter) {
    checks.push({ label: 'A symbol, like ! or #', met: status.containsNonAlphanumericCharacter ?? false })
  }
  return checks
}

/** "An uppercase letter and a number", for saying what's still missing. */
export function missingRules(checks: PasswordCheck[]): string {
  const missing = checks.filter((check) => !check.met).map((check) => check.label.toLowerCase())
  return missing.length <= 1 ? missing.join('') : `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}`
}
