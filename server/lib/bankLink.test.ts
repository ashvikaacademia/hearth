// @vitest-environment node
// Attacks on Hearth's bank endpoint: wrong site, no sign-in, another account's key, a calendar key.

import { expect, test, vi } from 'vitest'
import { type BankDeps, handleBankLink } from './bankLink.js'
import { PlaidRevoked } from './plaid.js'
import { seal, unseal } from './seal.js'

const KEY = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
const HEARTH = 'https://hearth-ashvika.web.app'
const coffee = { id: 't1', date: '2026-11-20', description: 'Coffee', amountCents: 450, direction: 'out' as const, accountId: 'acc1' }

function deps(overrides: Partial<BankDeps['plaid']> = {}, uid: string | null = 'ash'): BankDeps {
  return {
    config: { clientId: 'id', secret: 'secret', env: 'sandbox', tokenKey: KEY, allowedOrigins: [HEARTH] },
    uidOf: () => Promise.resolve(uid),
    plaid: {
      createLinkToken: vi.fn(() => Promise.resolve('link-sandbox-1')),
      exchangePublicToken: vi.fn(() => Promise.resolve('access-sandbox-key')),
      allTransactions: vi.fn(() => Promise.resolve([coffee])),
      removeItem: vi.fn(() => Promise.resolve()),
      ...overrides,
    },
  }
}
const post = (body: unknown, origin = HEARTH) =>
  new Request('https://api.example/api/bank', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) })

test('linking locks the bank key; the key itself is never sent back', async () => {
  const response = await handleBankLink(post({ action: 'connect', publicToken: 'public-sandbox-1' }), deps())
  const body = await response.json()
  expect(JSON.stringify(body)).not.toContain('access-sandbox-key')
  expect(await unseal(body.sealed, 'ash', KEY, 'plaid')).toBe('access-sandbox-key')
})

test('the locked key reads transactions for its own account only', async () => {
  const sealed = await seal('access-sandbox-key', 'ash', KEY, 'plaid')
  const mine = await handleBankLink(post({ action: 'transactions', sealed }), deps())
  expect(await mine.json()).toEqual({ transactions: [coffee] })
  expect((await handleBankLink(post({ action: 'transactions', sealed }), deps({}, 'eve'))).status).toBe(410)
})

test('a Google Calendar key can’t be used as a bank key', async () => {
  const calendarKey = await seal('google-renewal-key', 'ash', KEY) // tied to the calendar, not the bank
  expect((await handleBankLink(post({ action: 'transactions', sealed: calendarKey }), deps())).status).toBe(410)
})

test('other websites and people not signed in are refused before Plaid is asked', async () => {
  const d = deps()
  expect((await handleBankLink(post({ action: 'linkToken' }, 'https://evil.example'), d)).status).toBe(403)
  expect((await handleBankLink(post({ action: 'linkToken' }), deps({}, null))).status).toBe(401)
  expect(d.plaid.createLinkToken).not.toHaveBeenCalled()
})

test('if the bank link was removed at Plaid, Hearth is told to link again', async () => {
  const sealed = await seal('access-sandbox-key', 'ash', KEY, 'plaid')
  const gone = deps({ allTransactions: vi.fn(() => Promise.reject(new PlaidRevoked())) })
  expect((await handleBankLink(post({ action: 'transactions', sealed }), gone)).status).toBe(410)
})

test('unlink asks Plaid to forget the connection', async () => {
  const d = deps()
  await handleBankLink(post({ action: 'unlink', sealed: await seal('access-sandbox-key', 'ash', KEY, 'plaid') }), d)
  expect(d.plaid.removeItem).toHaveBeenCalledWith('access-sandbox-key', expect.objectContaining({ env: 'sandbox' }))
})
