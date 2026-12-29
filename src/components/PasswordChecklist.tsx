// As a new password is typed: each rule of the password policy, ticked off when it's met.

import type { PasswordCheck } from '../passwordRules.ts'

export function PasswordChecklist({ checks }: { checks: PasswordCheck[] }) {
  return (
    <ul className="password-checks" aria-label="Password rules" aria-live="polite">
      {checks.map((check) => (
        <li key={check.label} className={check.met ? 'met' : ''}>
          <span aria-hidden="true">{check.met ? '✓' : '○'}</span> {check.label}
          <span className="visually-hidden">{check.met ? ' (done)' : ' (still needed)'}</span>
        </li>
      ))}
    </ul>
  )
}
