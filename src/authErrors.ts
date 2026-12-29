// Turns Firebase's error codes into messages a person can act on.

/** Hearth's rule for new passwords (also set as Firebase's password policy). */
export const MIN_PASSWORD_LENGTH = 10

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password don’t match. Check them, or reset your password.',
  'auth/invalid-email': 'That doesn’t look like an email address.',
  'auth/email-already-in-use': 'There’s already an account with that email. Sign in instead.',
  'auth/weak-password': `Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`,
  'auth/password-does-not-meet-requirements': 'Your password doesn’t meet all the rules yet. Check the list under the password.',
  'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
  'auth/network-request-failed': 'Couldn’t reach the internet. Check your connection and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/missing-email': 'Type your email first.',
  'auth/requires-recent-login': 'For safety, sign out and sign back in, then try that again.',
  'auth/credential-already-in-use': 'That Google account already has its own Hearth account.',
  'auth/provider-already-linked': 'That way of signing in is already connected.',
  'auth/operation-not-allowed': 'Firebase needs “email change” turned on first. Ask the app’s owner.',
}

/**
 * `viaGoogle`: Google's answer was refused (e.g. Firebase's copy of the Google client secret is wrong),
 * which Firebase also calls "invalid credential", so it mustn't read as a wrong password.
 * `signingIn`: an old password that's now too short is refused at sign-in too, and then the
 * person needs to reset it, not be told to pick a longer one.
 */
export function authErrorMessage(error: unknown, signingIn = false, viaGoogle = false): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  if (viaGoogle && code === 'auth/invalid-credential') {
    return 'Google sign-in isn’t working right now. Try again later, or sign in with email.'
  }
  if (signingIn && code === 'auth/password-does-not-meet-requirements') {
    return `Your password is shorter than the ${MIN_PASSWORD_LENGTH} characters Hearth now needs. Press "Forgot password?" to set a new one.`
  }
  return MESSAGES[code] ?? 'Something went wrong. Please try again.'
}

/** The user closed the Google window themselves, so there is nothing to report. */
export function isCancelled(error: unknown): boolean {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  return code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request'
}
