// @vitest-environment node
// Attacks on Hearth's server: wrong site, no sign-in, a fake token, someone else's locked key.

import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose'
import { beforeAll, describe, expect, test, vi } from 'vitest'
import { type Deps, handleCalendarLink } from './calendarLink.js'
import { signedInUid } from './firebaseUser.js'
import { seal, unseal } from './seal.js'

const KEY = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
const HEARTH = 'https://hearth-ashvika.web.app'

function deps(overrides: Partial<Deps['google']> = {}, uid: string | null = 'ash'): Deps {
  return {
    config: { clientId: 'id', clientSecret: 'secret', tokenKey: KEY, allowedOrigins: [HEARTH] },
    uidOf: () => Promise.resolve(uid),
    google: {
      exchangeCode: vi.fn(() => Promise.resolve({ accessToken: 'hour-key', refreshToken: 'renew-key', expiresIn: 3600 })),
      refreshAccess: vi.fn(() => Promise.resolve({ accessToken: 'new-hour-key', expiresIn: 3600 })),
      revoke: vi.fn(() => Promise.resolve()),
      ...overrides,
    },
  }
}
const post = (body: unknown, origin = HEARTH) =>
  new Request('https://api.example/api/google-calendar', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) })

test('the locked renewal key opens only with the server key, for the same account', async () => {
  const sealed = await seal('renew-key', 'ash', KEY)
  expect(sealed).not.toContain('renew-key')
  expect(await unseal(sealed, 'ash', KEY)).toBe('renew-key')
  expect(await unseal(sealed, 'eve', KEY)).toBeNull() // stolen by another account
  const otherKey = btoa(String.fromCharCode(...new Uint8Array(32)))
  expect(await unseal(sealed, 'ash', otherKey)).toBeNull()
  expect(await unseal(`${sealed.slice(0, -2)}AA`, 'ash', KEY)).toBeNull() // changed
})

test('connect locks the renewal key and never sends it back as it is', async () => {
  const response = await handleCalendarLink(post({ action: 'connect', code: 'one-time' }), deps())
  const body = await response.json()
  expect(response.status).toBe(200)
  expect(body.accessToken).toBe('hour-key')
  expect(JSON.stringify(body)).not.toContain('renew-key')
  expect(await unseal(body.sealed, 'ash', KEY)).toBe('renew-key')
})

test('a locked key gives a fresh hour key; one from another account gets nothing', async () => {
  const sealed = await seal('renew-key', 'ash', KEY)
  const mine = await handleCalendarLink(post({ action: 'token', sealed }), deps())
  expect(await mine.json()).toEqual({ accessToken: 'new-hour-key', expiresIn: 3600 })
  const eves = await handleCalendarLink(post({ action: 'token', sealed }), deps({}, 'eve'))
  expect(eves.status).toBe(410)
})

test('other websites, people not signed in, and odd requests are refused', async () => {
  expect((await handleCalendarLink(post({ action: 'connect', code: 'x' }, 'https://evil.example'), deps())).status).toBe(403)
  expect((await handleCalendarLink(post({ action: 'connect', code: 'x' }), deps({}, null))).status).toBe(401)
  expect((await handleCalendarLink(post({ action: 'delete-everything' }), deps())).status).toBe(400)
  expect((await handleCalendarLink(post({ action: 'connect', code: 'x'.repeat(5000) }), deps())).status).toBe(400)
})

test('if Google says access was removed, Hearth is told to reconnect', async () => {
  const sealed = await seal('renew-key', 'ash', KEY)
  const response = await handleCalendarLink(post({ action: 'token', sealed }), deps({ refreshAccess: vi.fn(() => Promise.resolve('revoked' as const)) }))
  expect(response.status).toBe(410)
})

test('disconnect cancels the renewal key at Google', async () => {
  const d = deps()
  await handleCalendarLink(post({ action: 'disconnect', sealed: await seal('renew-key', 'ash', KEY) }), d)
  expect(d.google.revoke).toHaveBeenCalledWith('renew-key')
})

describe('who is asking', () => {
  let keys: ReturnType<typeof createLocalJWKSet>
  let privateKey: CryptoKey
  beforeAll(async () => {
    const pair = await generateKeyPair('RS256')
    privateKey = pair.privateKey as CryptoKey
    keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), alg: 'RS256' }] })
  })
  const token = (claims: { iss?: string; aud?: string; exp?: string }) =>
    new SignJWT({})
      .setProtectedHeader({ alg: 'RS256' })
      .setSubject('ash')
      .setIssuer(claims.iss ?? 'https://securetoken.google.com/hearth-ashvika')
      .setAudience(claims.aud ?? 'hearth-ashvika')
      .setIssuedAt()
      .setExpirationTime(claims.exp ?? '1h')
      .sign(privateKey)
  const asking = (bearer: string) => new Request('https://api.example', { headers: { authorization: `Bearer ${bearer}` } })

  test('a real Hearth sign-in passes; another project, an expired or a made-up token doesn’t', async () => {
    expect(await signedInUid(asking(await token({})), 'hearth-ashvika', keys)).toBe('ash')
    expect(await signedInUid(asking(await token({ aud: 'other-app' })), 'hearth-ashvika', keys)).toBeNull()
    expect(await signedInUid(asking(await token({ exp: '-1m' })), 'hearth-ashvika', keys)).toBeNull()
    expect(await signedInUid(asking('made.up.token'), 'hearth-ashvika', keys)).toBeNull()
    expect(await signedInUid(new Request('https://api.example'), 'hearth-ashvika', keys)).toBeNull()
  })
})
