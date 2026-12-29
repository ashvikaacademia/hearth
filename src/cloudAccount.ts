// Account changes for the signed-in person, through Firebase sign-in (not the database).
// Changing a password or email first re-checks the current password, as Firebase requires.

import {
  EmailAuthProvider,
  GoogleAuthProvider,
  type User,
  linkWithCredential,
  linkWithPopup,
  reauthenticateWithCredential,
  isSignInWithEmailLink,
  sendEmailVerification,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  updatePassword,
  validatePassword,
  verifyBeforeUpdateEmail,
} from 'firebase/auth'
import { auth } from './firebase.ts'
import type { CalendarEvent } from './icsImport.ts'
import { type PasswordCheck, passwordChecks } from './passwordRules.ts'

export type SignInWay = 'google' | 'password'

function currentUser(): User {
  if (auth.currentUser === null) throw new Error('Not signed in')
  return auth.currentUser
}

/** How I can sign in: with Google, with an email and password, or both. */
export function mySignInWays(): SignInWay[] {
  const ids = auth.currentUser?.providerData.map((provider) => provider.providerId) ?? []
  return [...(ids.includes('google.com') ? ['google' as const] : []), ...(ids.includes('password') ? ['password' as const] : [])]
}

// Proves it's really me before a sensitive change.
async function recheck(currentPassword: string): Promise<User> {
  const user = currentUser()
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? '', currentPassword))
  return user
}

// Removing or leaving a circle needs a fresh sign-in from a link emailed to me (like a code by email,
// but free). The link opens Hearth in a new tab; this remembers what that tab should offer to do.
const PENDING_KEY = 'hearth.pendingConfirm'
const LINK_MAX_AGE_MS = 60 * 60 * 1000 // a link from more than an hour ago is ignored

export type ConfirmAction = 'remove' | 'leave'

export interface PendingConfirm {
  action: ConfirmAction
  circleId: string
  circleName: string
  email: string
  sentAt: number
}

/** Emails me a one-time sign-in link; clicking it brings me back to Hearth to finish. Returns the address. */
export async function emailConfirmLink(action: ConfirmAction, circleId: string, circleName: string): Promise<string> {
  const email = currentUser().email
  if (!email) throw new Error('No email on this account')
  await sendSignInLinkToEmail(auth, email, { url: `${window.location.origin}/?confirm=${action}`, handleCodeInApp: true })
  const pending: PendingConfirm = { action, circleId, circleName, email, sentAt: Date.now() }
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(pending))
  } catch {
    // private window: the link can't be matched up, and the new tab says so
  }
  return email
}

/**
 * If this page was opened from that emailed link: signs in again with it, and returns what to
 * offer doing. null = not opened from a link. Throws if the link is bad, used or old.
 */
export async function finishConfirmLink(href: string): Promise<PendingConfirm | null> {
  if (!isSignInWithEmailLink(auth, href)) return null
  let pending: PendingConfirm | null = null
  try {
    pending = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as PendingConfirm | null
    localStorage.removeItem(PENDING_KEY) // each link works once
  } catch {
    pending = null
  }
  if (pending === null || Date.now() - pending.sentAt > LINK_MAX_AGE_MS) {
    throw new Error('Open the link on the same device and browser you asked for it from, within an hour.')
  }
  const user = currentUser()
  await reauthenticateWithCredential(user, EmailAuthProvider.credentialWithLink(pending.email, href))
  await user.getIdToken(true) // a new token, carrying the new sign-in time the database rules check
  return pending
}

/** Has this account proved it owns its email? (Google accounts have.) Invites sent to an email need it. */
export function emailIsVerified(): boolean {
  return auth.currentUser?.emailVerified ?? false
}

export async function sendVerifyEmail(): Promise<void> {
  await sendEmailVerification(currentUser())
}

/** After clicking the link in the email: ask Firebase again, and refresh the sign-in so the database knows too. */
export async function checkEmailVerifiedAgain(): Promise<boolean> {
  const user = currentUser()
  await user.reload()
  await user.getIdToken(true)
  return user.emailVerified
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await updatePassword(await recheck(currentPassword), newPassword)
}

/** Sends a link to the new address; the email only changes once that link is clicked. */
export async function changeEmail(currentPassword: string, newEmail: string): Promise<void> {
  await verifyBeforeUpdateEmail(await recheck(currentPassword), newEmail)
}

/** A Google account adds a password, so it can also sign in with email and password. */
export async function addPassword(newPassword: string): Promise<void> {
  const user = currentUser()
  await linkWithCredential(user, EmailAuthProvider.credential(user.email ?? '', newPassword))
}

/** An email account connects Google, so either way signs in. */
export async function connectGoogle(): Promise<void> {
  await linkWithPopup(currentUser(), new GoogleAuthProvider())
}

export async function sendMeAPasswordReset(): Promise<void> {
  await sendPasswordResetEmail(auth, currentUser().email ?? '')
}

/** Each rule of the password policy, ticked off for this password; null if Firebase can't be asked. */
export async function checkNewPassword(password: string): Promise<PasswordCheck[] | null> {
  try {
    return passwordChecks(await validatePassword(auth, password))
  } catch {
    return null
  }
}

// Google Calendar, read-only: reading events with a 1-hour key. Getting and renewing that key is in
// googleCalendarLink.ts (Hearth's server keeps it renewing, so it stays connected).
export class CalendarExpired extends Error {}

/** My Google Calendar events between two dates (repeating ones as single events). */
export async function fetchCalendarEvents(token: string, from: Date, to: Date): Promise<CalendarEvent[]> {
  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events')
  url.searchParams.set('timeMin', from.toISOString())
  url.searchParams.set('timeMax', to.toISOString())
  url.searchParams.set('singleEvents', 'true')
  url.searchParams.set('orderBy', 'startTime')
  url.searchParams.set('maxResults', '250')
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (response.status === 401) throw new CalendarExpired('Reconnect Google Calendar')
  if (!response.ok) throw new Error(`Google Calendar answered ${response.status}`)
  const data = (await response.json()) as {
    items?: { id: string; summary?: string; status?: string; start?: { dateTime?: string; date?: string } }[]
  }
  return (data.items ?? []).flatMap((item) => {
    if (item.status === 'cancelled' || !item.start) return []
    const allDay = item.start.date !== undefined
    const start = allDay ? new Date(`${item.start.date}T00:00`) : new Date(item.start.dateTime ?? '')
    if (Number.isNaN(start.getTime())) return []
    return [{ uid: item.id, title: item.summary || '(busy)', start, allDay }]
  })
}
