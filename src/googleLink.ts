// A lasting, read-only link to one part of someone's Google account (Calendar, Drive), without secrets
// in the browser. Each part asks Google for only what it needs (its "scope").
//
// Connect (once): Google's pop-up gives a one-time code → Hearth's server (server/, on Vercel) swaps it
// for Google's renewal key, locks it so only that server can open it, for this account only, and sends
// back the locked copy plus a 1-hour key. The locked copy is saved in my own private part of the
// database (users/{uid}/private/<name>), which only I can read.
// Every hour: the locked copy and my sign-in go to the server, which sends back a fresh 1-hour key.

import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from './firebase.ts'
import { askHearthServer, hearthServerSetUp } from './hearthServer.ts'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

/** False until Google's client ID and the server's address are in .env.local. */
export const googleLinkSetUp = Boolean(CLIENT_ID) && hearthServerSetUp

/** The person removed Hearth's access in their Google account (or the link broke): connect again. */
export class GoogleRevoked extends Error {}

// Google's sign-in script, loaded only when someone presses Connect.
interface CodeClient {
  requestCode: () => void
}
interface GoogleIdentity {
  accounts: {
    oauth2: {
      initCodeClient: (config: {
        client_id: string
        scope: string
        ux_mode: 'popup'
        include_granted_scopes?: boolean
        callback: (answer: { code?: string; error?: string }) => void
        error_callback?: (problem: { type?: string }) => void
      }) => CodeClient
    }
  }
}
let gisLoading: Promise<GoogleIdentity> | null = null
function loadGoogleIdentity(): Promise<GoogleIdentity> {
  const ready = (window as unknown as { google?: GoogleIdentity }).google
  if (ready?.accounts?.oauth2) return Promise.resolve(ready)
  gisLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => resolve((window as unknown as { google: GoogleIdentity }).google)
    script.onerror = () => {
      gisLoading = null
      reject(new Error('Couldn’t load Google’s sign-in. Check your connection.'))
    }
    document.head.append(script)
  })
  return gisLoading
}

/** Asks Hearth's server to swap or renew Google keys. */
async function askServer(body: Record<string, string>): Promise<Record<string, unknown>> {
  const { status, answer } = await askHearthServer('google-calendar', body) // the server's Google endpoint
  if (status === 410) throw new GoogleRevoked()
  if (answer.error === 'no_refresh') throw new Error('no_refresh')
  if (status >= 300) throw new Error(`Hearth’s server answered ${status}`)
  return answer
}

/** The start of every cached Google key's name, so signing out can clear them all. */
export const GOOGLE_KEY_PREFIX = 'hearth.google.'

const ALL_LINKS = ['googleCalendar', 'googleDrive'] // every Google part Hearth can link

export interface GoogleLink {
  connect: (uid: string) => Promise<void>
  /** A 1-hour key that works (this tab's if fresh, else a new one). null = not connected. Throws GoogleRevoked. */
  key: (uid: string, renew?: boolean) => Promise<string | null>
  isConnected: (uid: string) => Promise<boolean>
  disconnect: (uid: string) => Promise<void>
  forget: (uid: string) => Promise<void>
}

export function googleLink(name: string, scope: string): GoogleLink {
  const linkDoc = (uid: string) => doc(db, 'users', uid, 'private', name)
  // This tab's 1-hour key, so a reload doesn't ask the server. Tied to the account (uid), so whoever
  // signs in next on this tab can never pick up someone else's key.
  const cacheKey = (uid: string) => `${GOOGLE_KEY_PREFIX}${name}.${uid}`

  function remember(uid: string, token: string, expiresIn: number) {
    try {
      sessionStorage.setItem(cacheKey(uid), JSON.stringify({ token, until: Date.now() + (expiresIn - 300) * 1000 }))
    } catch {
      // storage blocked: the server is asked again next time
    }
  }
  function forgetKey(uid: string) {
    try {
      sessionStorage.removeItem(cacheKey(uid))
    } catch {
      // nothing to forget
    }
  }

  /** Google's pop-up: asks to *see* just this part, and gives back a one-time code. */
  async function askGoogleForCode(): Promise<string> {
    const google = await loadGoogleIdentity()
    return new Promise((resolve, reject) => {
      google.accounts.oauth2
        .initCodeClient({
          client_id: CLIENT_ID ?? '',
          scope,
          ux_mode: 'popup',
          include_granted_scopes: false, // this link gets only its own permission
          callback: (answer) => (answer.code ? resolve(answer.code) : reject(new Error('cancelled'))),
          error_callback: () => reject(new Error('cancelled')), // closed the pop-up, or it was blocked
        })
        .requestCode()
    })
  }

  return {
    async connect(uid) {
      const code = await askGoogleForCode()
      const answer = await askServer({ action: 'connect', code })
      await setDoc(linkDoc(uid), { sealed: answer.sealed, connectedAt: serverTimestamp() })
      remember(uid, String(answer.accessToken), Number(answer.expiresIn))
    },
    async key(uid, renew = false) {
      if (!renew) {
        try {
          const saved = JSON.parse(sessionStorage.getItem(cacheKey(uid)) ?? 'null') as { token: string; until: number } | null
          if (saved && saved.until > Date.now()) return saved.token
        } catch {
          // fall through to the server
        }
      }
      const sealed = (await getDoc(linkDoc(uid))).data()?.sealed
      if (typeof sealed !== 'string') return null
      const answer = await askServer({ action: 'token', sealed })
      remember(uid, String(answer.accessToken), Number(answer.expiresIn))
      return String(answer.accessToken)
    },
    async isConnected(uid) {
      return typeof (await getDoc(linkDoc(uid))).data()?.sealed === 'string'
    },
    async disconnect(uid) {
      forgetKey(uid)
      const sealed = (await getDoc(linkDoc(uid))).data()?.sealed
      // Cancelling at Google ends every Hearth link to that account, so only when no other part is linked.
      const others = await Promise.all(ALL_LINKS.filter((other) => other !== name).map((other) => getDoc(doc(db, 'users', uid, 'private', other))))
      const otherLinked = others.some((other) => typeof other.data()?.sealed === 'string')
      if (typeof sealed === 'string' && !otherLinked) await askServer({ action: 'disconnect', sealed }).catch(() => {})
      await deleteDoc(linkDoc(uid))
    },
    async forget(uid) {
      forgetKey(uid)
      await deleteDoc(linkDoc(uid)).catch(() => {})
    },
  }
}
