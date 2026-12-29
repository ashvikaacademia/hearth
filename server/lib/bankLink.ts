// Hearth's bank endpoint, read-only through Plaid:
//   linkToken                      → a token that opens Plaid's bank window
//   connect      { publicToken }   → lock the lasting key for this person; give back the locked copy
//   transactions { sealed }        → the bank's settled transactions
//   unlink       { sealed }        → Plaid forgets the connection
// The same checks as every request first (Hearth's sites, signed in). Nothing is stored here or logged.

import { handleHearthRequest, shortString } from './hearthRequest.js'
import { PlaidRevoked, allTransactions, createLinkToken, exchangePublicToken, removeItem } from './plaid.js'
import type { PlaidConfig } from './plaid.js'
import { seal, unseal } from './seal.js'

const PURPOSE = 'plaid' // locked copies are tied to "this account, for the bank"

export interface BankDeps {
  config: PlaidConfig & { tokenKey: string; allowedOrigins: string[] }
  uidOf: (request: Request) => Promise<string | null>
  plaid: {
    createLinkToken: typeof createLinkToken
    exchangePublicToken: typeof exchangePublicToken
    allTransactions: typeof allTransactions
    removeItem: typeof removeItem
  }
}

export const realPlaid = { createLinkToken, exchangePublicToken, allTransactions, removeItem }

export function handleBankLink(request: Request, deps: BankDeps): Promise<Response> {
  const { tokenKey, allowedOrigins, ...plaidConfig } = deps.config
  return handleHearthRequest(request, { allowedOrigins, uidOf: deps.uidOf }, async (uid, body, reply) => {
    if (body.action === 'linkToken') {
      return reply({ linkToken: await deps.plaid.createLinkToken(uid, plaidConfig) })
    }
    if (body.action === 'connect' && shortString(body.publicToken, 512)) {
      const accessToken = await deps.plaid.exchangePublicToken(body.publicToken, plaidConfig)
      return reply({ sealed: await seal(accessToken, uid, tokenKey, PURPOSE) })
    }
    if ((body.action === 'transactions' || body.action === 'unlink') && shortString(body.sealed, 4096)) {
      const accessToken = await unseal(body.sealed, uid, tokenKey, PURPOSE)
      if (!accessToken) return reply({ error: 'revoked' }, 410) // changed, another account's, or not a bank key
      try {
        if (body.action === 'unlink') {
          await deps.plaid.removeItem(accessToken, plaidConfig)
          return reply({ ok: true })
        }
        return reply({ transactions: await deps.plaid.allTransactions(accessToken, plaidConfig) })
      } catch (caught) {
        if (caught instanceof PlaidRevoked) return reply({ error: 'revoked' }, 410)
        throw caught
      }
    }
    return reply({ error: 'bad_request' }, 400)
  })
}
