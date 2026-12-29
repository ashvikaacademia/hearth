// Vercel runs this at /api/google-calendar. The settings come from Vercel's environment variables,
// never from git: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, TOKEN_KEY, FIREBASE_PROJECT_ID, ALLOWED_ORIGINS.

import { handleCalendarLink, realGoogle } from '../lib/calendarLink.js'
import { signedInUid } from '../lib/firebaseUser.js'

function handle(request: Request): Promise<Response> {
  const env = process.env
  const projectId = env.FIREBASE_PROJECT_ID ?? ''
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.TOKEN_KEY || !projectId) {
    return Promise.resolve(new Response(JSON.stringify({ error: 'not_set_up' }), { status: 500 }))
  }
  return handleCalendarLink(request, {
    config: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      tokenKey: env.TOKEN_KEY,
      allowedOrigins: (env.ALLOWED_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean),
    },
    uidOf: (req) => signedInUid(req, projectId),
    google: realGoogle,
  })
}

export const POST = handle
export const OPTIONS = handle
export const GET = handle // answers "post only"
