// The sign-in page: email and password (or create an account), with Google below.

import { type FormEvent, useEffect, useState } from 'react'
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  validatePassword,
} from 'firebase/auth'
import { MIN_PASSWORD_LENGTH, authErrorMessage, isCancelled } from '../authErrors.ts'
import { auth } from '../firebase.ts'
import { type PasswordCheck, missingRules, passwordChecks } from '../passwordRules.ts'
import { PasswordChecklist } from './PasswordChecklist.tsx'
import { SiteFooter } from './SiteFooter.tsx'
import { saveProfileBasics } from '../cloudCircle.ts'
import { MAX_AGE, birthYearFromAge, parseAge } from '../members.ts'
import { Twin } from './Twin.tsx'

type Mode = 'signIn' | 'create'

// One narrow, centred column, like GitHub's: logo, heading, one card, then a box to switch modes.
export function SignInScreen() {
  const [mode, setMode] = useState<Mode>('signIn')

  return (
    <div className="auth-shell">
      <BackgroundDoodles />
      <img className="auth-corner-logo" src="/favicon.svg" alt="Hearth" />
      <main className="auth-column">
        <Twin holding="mug" caption="Twin, grab a mug and sign in." size={120} animated />
        <h1 className="auth-heading">{mode === 'signIn' ? 'Sign in to Hearth' : 'Create your Hearth account'}</h1>
        <p className="auth-lead">Your day, your money, your family&rsquo;s chores. One calm place.</p>
        {/* Up top, so someone just looking sees it on a phone's first screen. */}
        <a className="demo-link" href="#demo">
          Just looking? Try it without an account ›
        </a>

        {/* A new key gives the form fresh, empty fields when switching modes. */}
        <SignInCard key={mode} mode={mode} />

        <p className="auth-switch">
          {mode === 'signIn' ? 'New to Hearth?' : 'Already have an account?'}{' '}
          <button
            type="button"
            className="link-button"
            onClick={() => setMode(mode === 'signIn' ? 'create' : 'signIn')}
          >
            {mode === 'signIn' ? 'Create an account' : 'Sign in'}
          </button>
        </p>

      </main>
      <footer>
        <SiteFooter />
      </footer>
    </div>
  )
}

function SignInCard({ mode }: { mode: Mode }) {
  const [name, setName] = useState('')
  const [age, setAge] = useState('') // optional, only when creating an account
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('') // e.g. "Reset email sent"
  const [busy, setBusy] = useState(false) // disables buttons while Firebase is working
  // The policy's rules, checked as a new password is typed. null = couldn't ask Firebase (offline),
  // so only the length is checked here; Firebase still checks everything when the account is made.
  const [checks, setChecks] = useState<PasswordCheck[] | null>(null)

  useEffect(() => {
    if (mode !== 'create' || password === '') return
    let cancelled = false
    validatePassword(auth, password)
      .then((status) => {
        if (!cancelled) setChecks(passwordChecks(status))
      })
      .catch(() => {
        if (!cancelled) setChecks(null)
      })
    return () => {
      cancelled = true
    }
  }, [mode, password])

  // Runs a sign-in step, showing a friendly message if it fails.
  async function attempt(step: () => Promise<unknown>, viaGoogle = false) {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await step() // on success, AuthGate notices the new user and shows the app
    } catch (caught) {
      if (!isCancelled(caught)) setError(authErrorMessage(caught, mode === 'signIn', viaGoogle))
    } finally {
      setBusy(false)
    }
  }

  function handleEmailSubmit(event: FormEvent) {
    event.preventDefault()
    if (email.trim() === '' || password === '') {
      setError('Type your email and password.')
      return
    }
    if (mode === 'create' && name.trim() === '') {
      setError('Type your name, so your circle knows who you are.')
      return
    }
    const myAge = parseAge(age)
    if (mode === 'create' && age.trim() !== '' && myAge === null) {
      setError(`Type your age as a whole number from 0 to ${MAX_AGE}, or leave it empty.`)
      return
    }
    if (mode === 'create' && checks !== null && checks.some((check) => !check.met)) {
      setError(`Your password still needs ${missingRules(checks)}.`)
      return
    }
    if (mode === 'create' && password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`)
      return
    }
    void attempt(async () => {
      if (mode === 'signIn') {
        await signInWithEmailAndPassword(auth, email.trim(), password)
      } else {
        const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password)
        await updateProfile(user, { displayName: name.trim() })
        // Your age goes on your Profile, so every circle you join picks it up (only the birth year is kept).
        if (myAge !== null) await saveProfileBasics(user.uid, { birthYear: birthYearFromAge(myAge) })
      }
    })
  }

  function handleForgotPassword() {
    if (email.trim() === '') {
      setError('Type your email first, then press "Forgot password?".')
      return
    }
    void attempt(async () => {
      await sendPasswordResetEmail(auth, email.trim())
      setNotice(`If ${email.trim()} has an account, a reset link is on its way.`)
    })
  }

  return (
    <section className="card auth-card" aria-label={mode === 'signIn' ? 'Sign in' : 'Create account'}>
      <form onSubmit={handleEmailSubmit} noValidate>
        {mode === 'create' && (
          <>
            <label htmlFor="account-name">Your name</label>
            <input
              id="account-name"
              type="text"
              value={name}
              autoComplete="name"
              onChange={(event) => setName(event.target.value)}
            />
            <label htmlFor="account-age">Your age (optional)</label>
            <input
              id="account-age"
              type="text"
              inputMode="numeric"
              value={age}
              placeholder="e.g. 21"
              onChange={(event) => setAge(event.target.value)}
            />
          </>
        )}
        <label htmlFor="account-email">Email</label>
        <input
          id="account-email"
          type="email"
          value={email}
          autoComplete="email"
          onChange={(event) => setEmail(event.target.value)}
        />
        <div className="label-row">
          <label htmlFor="account-password">Password</label>
          {mode === 'signIn' && (
            <button type="button" className="link-button small-link" disabled={busy} onClick={handleForgotPassword}>
              Forgot password?
            </button>
          )}
        </div>
        <div className="entry-row">
          <input
            id="account-password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
            placeholder={mode === 'create' ? `At least ${MIN_PASSWORD_LENGTH} characters` : undefined}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            type="button"
            className="remove-button"
            aria-pressed={showPassword}
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>
        {/* As you type a new password: each rule in the policy, ticked off when it's met. */}
        {mode === 'create' && password.length > 0 && checks !== null && checks.length > 0 && (
          <PasswordChecklist checks={checks} />
        )}
        {/* Firebase couldn't be asked: count characters, at least. */}
        {mode === 'create' && password.length > 0 && checks === null && password.length < MIN_PASSWORD_LENGTH && (
          <p className="hint" aria-live="polite">
            {MIN_PASSWORD_LENGTH - password.length} more {MIN_PASSWORD_LENGTH - password.length === 1 ? 'character' : 'characters'} needed
          </p>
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
        <button type="submit" className="primary-button full-width auth-submit" disabled={busy}>
          {mode === 'signIn' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      <p className="divider-text">or</p>

      <button
        type="button"
        className="google-button"
        disabled={busy}
        onClick={() => void attempt(() => signInWithPopup(auth, new GoogleAuthProvider()), true)}
      >
        <GoogleLogo />
        Continue with Google
      </button>
    </section>
  )
}

// Faint line drawings around the page edges: a cookie, a coin, a sponge, a broom, a
// checklist and a little house. Decoration only, so screen readers skip them.
function BackgroundDoodles() {
  const ink = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <div className="doodles" aria-hidden="true">
      <svg className="doodle doodle-cookie" viewBox="0 0 48 48">
        <circle cx="24" cy="24" r="16" {...ink} />
        <circle cx="18" cy="20" r="1.5" {...ink} />
        <circle cx="28" cy="28" r="1.5" {...ink} />
        <circle cx="27" cy="17" r="1.5" {...ink} />
      </svg>
      <svg className="doodle doodle-coin" viewBox="0 0 48 48">
        <circle cx="24" cy="24" r="15" {...ink} />
        <path d="M27 18 C21 16 19 23 24 24 C29 25 27 32 21 30 M24 14 V34" {...ink} />
      </svg>
      <svg className="doodle doodle-house doodle-wide" viewBox="0 0 48 48">
        <path d="M8 24 L24 10 L40 24 M12 21 V38 H36 V21 M21 38 V28 H27 V38" {...ink} />
      </svg>
      <svg className="doodle doodle-broom doodle-wide" viewBox="0 0 48 48">
        <path d="M34 6 L22 28 M14 26 L28 32 L22 42 L8 36 Z M12 34 L18 37" {...ink} />
      </svg>
      <svg className="doodle doodle-sponge" viewBox="0 0 48 48">
        <rect x="8" y="16" width="32" height="18" rx="4" {...ink} />
        <path d="M8 22 H40 M38 10 a2 2 0 1 0 0.1 0 M44 6 a1.5 1.5 0 1 0 0.1 0" {...ink} />
      </svg>
      <svg className="doodle doodle-list doodle-wide" viewBox="0 0 48 48">
        <rect x="12" y="8" width="24" height="32" rx="3" {...ink} />
        <path d="M17 18 L19 20 L23 16 M26 18 H31 M17 28 L19 30 L23 26 M26 28 H31" {...ink} />
      </svg>
    </div>
  )
}

// Google's standard "G", as their sign-in guidelines ask for on Google buttons.
function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}
