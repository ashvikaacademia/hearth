// Asking Hearth's own server (server/, on Vercel), always with proof of who's signed in.
// The server holds the secrets (Google's, Plaid's); the browser never sees them.

import { auth } from './firebase.ts'

const API_URL = import.meta.env.VITE_HEARTH_API_URL as string | undefined

/** False until the server's address is in .env.local. */
export const hearthServerSetUp = Boolean(API_URL)

/** The server's answer, plus its status code (410 = the link was removed: connect again). */
export async function askHearthServer(path: string, body: Record<string, string>): Promise<{ status: number; answer: Record<string, unknown> }> {
  const user = auth.currentUser
  if (!user || !API_URL) throw new Error('Not signed in')
  const response = await fetch(`${API_URL}/api/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: response.status, answer: (await response.json().catch(() => ({}))) as Record<string, unknown> }
}
