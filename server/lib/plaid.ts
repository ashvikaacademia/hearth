// Talking to Plaid with Hearth's secret. Only this server knows the secret; read-only (Transactions).

export interface PlaidConfig {
  clientId: string
  secret: string
  env: 'sandbox' | 'production'
}

export class PlaidRevoked extends Error {} // the bank link was removed or needs signing in again

async function plaid<T>(path: string, body: Record<string, unknown>, config: PlaidConfig): Promise<T> {
  const response = await fetch(`https://${config.env}.plaid.com${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: config.clientId, secret: config.secret, ...body }),
  })
  const answer = (await response.json().catch(() => ({}))) as T & { error_code?: string }
  if (answer.error_code === 'ITEM_LOGIN_REQUIRED' || answer.error_code === 'ITEM_NOT_FOUND') throw new PlaidRevoked()
  if (!response.ok) throw new Error(`Plaid answered ${response.status}`)
  return answer
}

/** A short-lived token that opens Plaid's bank window for this person. */
export async function createLinkToken(uid: string, config: PlaidConfig): Promise<string> {
  const answer = await plaid<{ link_token: string }>(
    '/link/token/create',
    {
      client_name: 'Hearth',
      user: { client_user_id: uid },
      products: ['transactions'],
      transactions: { days_requested: 90 },
      country_codes: ['US'],
      language: 'en',
    },
    config,
  )
  return answer.link_token
}

/** After the person signs in to their bank: the one-time token → the lasting read-only key. */
export async function exchangePublicToken(publicToken: string, config: PlaidConfig): Promise<string> {
  const answer = await plaid<{ access_token: string }>('/item/public_token/exchange', { public_token: publicToken }, config)
  return answer.access_token
}

export interface BankTransaction {
  id: string
  date: string // YYYY-MM-DD
  description: string
  amountCents: number // always positive
  direction: 'in' | 'out'
  accountId: string // which account at the bank (checking, savings…)
}

interface PlaidTransaction {
  transaction_id: string
  account_id: string
  date: string
  name?: string
  merchant_name?: string | null
  amount: number // Plaid: positive = money out of the account
  pending: boolean
}

/** Every settled transaction so far (pending ones change id when they settle, so they wait). */
export async function allTransactions(accessToken: string, config: PlaidConfig): Promise<BankTransaction[]> {
  const found: BankTransaction[] = []
  let cursor: string | undefined
  for (let page = 0; page < 20; page++) {
    const answer = await plaid<{ added: PlaidTransaction[]; next_cursor: string; has_more: boolean }>(
      '/transactions/sync',
      { access_token: accessToken, count: 500, ...(cursor ? { cursor } : {}) },
      config,
    )
    for (const item of answer.added) {
      if (item.pending) continue
      found.push({
        id: item.transaction_id,
        date: item.date,
        description: (item.merchant_name || item.name || '').slice(0, 80),
        amountCents: Math.round(Math.abs(item.amount) * 100),
        direction: item.amount > 0 ? 'out' : 'in',
        accountId: item.account_id,
      })
    }
    cursor = answer.next_cursor
    if (!answer.has_more) break
  }
  return found
}

/** Unlink: Plaid forgets the connection, so the key never works again. */
export async function removeItem(accessToken: string, config: PlaidConfig): Promise<void> {
  await plaid('/item/remove', { access_token: accessToken }, config)
}
