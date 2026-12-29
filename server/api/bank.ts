// Vercel runs this at /api/bank. Settings come only from Vercel's environment variables:
// PLAID_CLIENT_ID, PLAID_SECRET, PLAID_ENV (sandbox for now), TOKEN_KEY, FIREBASE_PROJECT_ID, ALLOWED_ORIGINS.

import { handleBankLink, realPlaid } from '../lib/bankLink.js'
import { signedInUid } from '../lib/firebaseUser.js'

function handle(request: Request): Promise<Response> {
  const env = process.env
  const projectId = env.FIREBASE_PROJECT_ID ?? ''
  const plaidEnv = env.PLAID_ENV === 'production' ? 'production' : 'sandbox'
  if (!env.PLAID_CLIENT_ID || !env.PLAID_SECRET || !env.TOKEN_KEY || !projectId) {
    return Promise.resolve(new Response(JSON.stringify({ error: 'not_set_up' }), { status: 500 }))
  }
  return handleBankLink(request, {
    config: {
      clientId: env.PLAID_CLIENT_ID,
      secret: env.PLAID_SECRET,
      env: plaidEnv,
      tokenKey: env.TOKEN_KEY,
      allowedOrigins: (env.ALLOWED_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean),
    },
    uidOf: (req) => signedInUid(req, projectId),
    plaid: realPlaid,
  })
}

export const POST = handle
export const OPTIONS = handle
export const GET = handle // answers "post only"
