// The Account card on Profile: how I sign in, and changing my password or email,
// or adding a second way in (so losing one doesn't lock me out).
// Only the actions that fit my account show: a Google-only account can't change a password it doesn't have.

import { type FormEvent, useEffect, useState } from 'react'
import { MIN_PASSWORD_LENGTH, authErrorMessage, isCancelled } from '../authErrors.ts'
import {
  type SignInWay,
  addPassword,
  changeEmail,
  changePassword,
  checkEmailVerifiedAgain,
  emailIsVerified,
  checkNewPassword,
  connectGoogle,
  mySignInWays,
  sendMeAPasswordReset,
  sendVerifyEmail,
} from '../cloudAccount.ts'
import { type PasswordCheck, missingRules } from '../passwordRules.ts'
import { PasswordChecklist } from './PasswordChecklist.tsx'

type OpenForm = 'password' | 'email' | 'addPassword' | null

const WAY_LABELS: Record<SignInWay, string> = { google: 'Google', password: 'Email and password' }

// A wrong current password reads better as that than as "email and password don't match".
function accountErrorMessage(caught: unknown): string {
  const code = typeof caught === 'object' && caught !== null && 'code' in caught ? String(caught.code) : ''
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') return 'Your current password isn’t right.'
  if (caught instanceof Error && caught.message === 'Not verified yet') return 'Not verified yet: click the link in the email first.'
  return authErrorMessage(caught)
}

export function AccountCard({ email }: { email: string | null }) {
  const [ways, setWays] = useState<SignInWay[]>(mySignInWays)
  const [open, setOpen] = useState<OpenForm>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const hasPassword = ways.includes('password')
  const [verified, setVerified] = useState(emailIsVerified)

  // Runs one change, then shows what happened.
  async function attempt(step: () => Promise<void>, done: string) {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await step()
      setNotice(done)
      setOpen(null)
      setWays(mySignInWays()) // a new way in may have been added
    } catch (caught) {
      if (!isCancelled(caught)) setError(accountErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  function toggle(form: OpenForm) {
    setOpen(open === form ? null : form)
    setError('')
    setNotice('')
  }

  return (
    <section className="card" aria-labelledby="account-heading">
      <h2 id="account-heading">Account</h2>
      <p className="hint">
        You sign in with: <strong>{ways.map((way) => WAY_LABELS[way]).join(' or ')}</strong>
        {ways.length === 1 && '. Adding a second way means you can still get in if you lose one.'}
      </p>
      {!hasPassword && <p className="hint">Your email ({email}) comes from Google, so it’s changed at Google.</p>}
      {/* Invites sent to an email reach only an account that has proved it owns that email. */}
      {!verified && (
        <div className="verify-email">
          <p className="hint">Verify {email}, so invites people send to it reach your Inbox.</p>
          <div className="account-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => void attempt(sendVerifyEmail, `Check ${email} for a link, click it, then press “I’ve verified it”.`)}
            >
              Verify your email
            </button>
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() =>
                void attempt(async () => {
                  const nowVerified = await checkEmailVerifiedAgain()
                  setVerified(nowVerified)
                  if (!nowVerified) throw new Error('Not verified yet')
                }, 'Verified ✓ Invites sent to your email will reach your Inbox.')
              }
            >
              I&rsquo;ve verified it
            </button>
          </div>
        </div>
      )}

      <div className="account-actions">
        {hasPassword && (
          <button type="button" className="secondary-button" aria-expanded={open === 'password'} onClick={() => toggle('password')}>
            Change password
          </button>
        )}
        {hasPassword && (
          <button type="button" className="secondary-button" aria-expanded={open === 'email'} onClick={() => toggle('email')}>
            Change email
          </button>
        )}
        {!hasPassword && (
          <button type="button" className="secondary-button" aria-expanded={open === 'addPassword'} onClick={() => toggle('addPassword')}>
            Add a password
          </button>
        )}
        {!ways.includes('google') && (
          <button
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={() => void attempt(connectGoogle, 'Google is connected. You can now sign in with either.')}
          >
            Connect Google
          </button>
        )}
      </div>

      {open === 'password' && (
        <PasswordForm
          askCurrent
          busy={busy}
          submitLabel="Change password"
          onForgot={() => void attempt(sendMeAPasswordReset, `A reset link is on its way to ${email}.`)}
          onSubmit={(current, next) => void attempt(() => changePassword(current, next), 'Password changed.')}
        />
      )}
      {open === 'addPassword' && (
        <PasswordForm
          busy={busy}
          submitLabel="Add password"
          onSubmit={(_current, next) =>
            void attempt(() => addPassword(next), `Password added. You can now also sign in with ${email} and it.`)
          }
        />
      )}
      {open === 'email' && (
        <EmailForm
          busy={busy}
          onSubmit={(current, newEmail) =>
            void attempt(
              () => changeEmail(current, newEmail),
              `Check ${newEmail} for a link. Your email changes once you click it; then sign in with the new one.`,
            )
          }
        />
      )}

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="hint" role="status">
          {notice}
        </p>
      )}
    </section>
  )
}

interface PasswordFormProps {
  askCurrent?: boolean // changing a password needs the old one; adding the first one doesn't
  busy: boolean
  submitLabel: string
  onSubmit: (currentPassword: string, newPassword: string) => void
  onForgot?: () => void
}

function PasswordForm({ askCurrent = false, busy, submitLabel, onSubmit, onForgot }: PasswordFormProps) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [checks, setChecks] = useState<PasswordCheck[] | null>(null)
  const [error, setError] = useState('')

  // Tick off the password rules as the new password is typed.
  useEffect(() => {
    if (next === '') return
    let cancelled = false
    void checkNewPassword(next).then((result) => {
      if (!cancelled) setChecks(result)
    })
    return () => {
      cancelled = true
    }
  }, [next])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (askCurrent && current === '') return setError('Type your current password first.')
    if (checks !== null && checks.some((check) => !check.met)) return setError(`Your new password still needs ${missingRules(checks)}.`)
    if (next.length < MIN_PASSWORD_LENGTH) return setError(`Use a new password of at least ${MIN_PASSWORD_LENGTH} characters.`)
    setError('')
    onSubmit(current, next)
  }

  return (
    <form className="account-form" aria-label={submitLabel} onSubmit={handleSubmit} noValidate>
      {askCurrent && (
        <>
          <div className="label-row">
            <label htmlFor="current-password">Current password</label>
            {onForgot && (
              <button type="button" className="link-button small-link" disabled={busy} onClick={onForgot}>
                Forgot it?
              </button>
            )}
          </div>
          <input
            id="current-password"
            type="password"
            value={current}
            autoComplete="current-password"
            onChange={(event) => setCurrent(event.target.value)}
          />
        </>
      )}
      <label htmlFor="new-password">New password</label>
      <input
        id="new-password"
        type="password"
        value={next}
        autoComplete="new-password"
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        onChange={(event) => setNext(event.target.value)}
      />
      {next.length > 0 && checks !== null && checks.length > 0 && <PasswordChecklist checks={checks} />}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="primary-button" disabled={busy}>
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

function EmailForm({ busy, onSubmit }: { busy: boolean; onSubmit: (currentPassword: string, newEmail: string) => void }) {
  const [current, setCurrent] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) return setError('Type the new email address.')
    if (current === '') return setError('Type your current password first.')
    setError('')
    onSubmit(current, newEmail.trim())
  }

  return (
    <form className="account-form" aria-label="Change email" onSubmit={handleSubmit} noValidate>
      <label htmlFor="new-email">New email</label>
      <input id="new-email" type="email" value={newEmail} autoComplete="email" onChange={(event) => setNewEmail(event.target.value)} />
      <label htmlFor="email-current-password">Current password</label>
      <input
        id="email-current-password"
        type="password"
        value={current}
        autoComplete="current-password"
        onChange={(event) => setCurrent(event.target.value)}
      />
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="primary-button" disabled={busy}>
          Send link
        </button>
      </div>
    </form>
  )
}
