// Hearth's one server endpoint: keep Google Calendar connected.
//   connect    { code }   → lock the renewal key for this person; give back the locked copy and a 1-hour key
//   token      { sealed } → a fresh 1-hour key from the locked copy
//   disconnect { sealed } → cancel the renewal key at Google
// Every request goes through handleHearthRequest first: Hearth's own sites, signed in, a JSON object.
// Nothing is stored here, and no key is ever logged.

import { exchangeCode, refreshAccess, revoke } from './google.js'
import { handleHearthRequest, shortString } from './hearthRequest.js'
import { seal, unseal } from './seal.js'

export interface Config {
  clientId: string
  clientSecret: string
  tokenKey: string // TOKEN_KEY: 32 random bytes, base64
  allowedOrigins: string[]
}

export interface Deps {
  config: Config
  uidOf: (request: Request) => Promise<string | null>
  google: {
    exchangeCode: typeof exchangeCode
    refreshAccess: typeof refreshAccess
    revoke: typeof revoke
  }
}

export const realGoogle = { exchangeCode, refreshAccess, revoke }

export async function handleCalendarLink(request: Request, deps: Deps): Promise<Response> {
  const { clientId, clientSecret, tokenKey, allowedOrigins } = deps.config
  const google = { clientId, clientSecret }
  return handleHearthRequest(request, { allowedOrigins, uidOf: deps.uidOf }, async (uid, body, reply) => {
    if (body.action === 'connect' && shortString(body.code, 1024)) {
      const answer = await deps.google.exchangeCode(body.code, google)
      // Google gives the renewal key only the first time; without it Hearth can't stay connected.
      if (!answer.refreshToken) return reply({ error: 'no_refresh' }, 409)
      const sealed = await seal(answer.refreshToken, uid, tokenKey)
      return reply({ sealed, accessToken: answer.accessToken, expiresIn: answer.expiresIn })
    }
    if ((body.action === 'token' || body.action === 'disconnect') && shortString(body.sealed, 4096)) {
      const refreshToken = await unseal(body.sealed, uid, tokenKey)
      if (!refreshToken) return reply({ error: 'revoked' }, 410) // changed, or another account's copy
      if (body.action === 'disconnect') {
        await deps.google.revoke(refreshToken).catch(() => {}) // gone either way once Hearth forgets it
        return reply({ ok: true })
      }
      const answer = await deps.google.refreshAccess(refreshToken, google)
      if (answer === 'revoked') return reply({ error: 'revoked' }, 410)
      return reply(answer)
    }
    return reply({ error: 'bad_request' }, 400)
  })
}
