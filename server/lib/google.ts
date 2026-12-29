// Talking to Google's sign-in server with Hearth's secret. Only this server knows the secret.

export interface GoogleConfig {
  clientId: string
  clientSecret: string
}

interface TokenAnswer {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  error?: string
}

async function tokenRequest(fields: Record<string, string>): Promise<{ ok: boolean; answer: TokenAnswer }> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields),
  })
  return { ok: response.ok, answer: (await response.json().catch(() => ({}))) as TokenAnswer }
}

/** The one-time code from Google's pop-up → a 1-hour key and the long-lasting renewal key. */
export async function exchangeCode(code: string, config: GoogleConfig) {
  const { ok, answer } = await tokenRequest({
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: 'postmessage', // Google's pop-up flow
    grant_type: 'authorization_code',
  })
  if (!ok || !answer.access_token) throw new Error('Google refused the code')
  return { accessToken: answer.access_token, refreshToken: answer.refresh_token ?? null, expiresIn: answer.expires_in ?? 3600 }
}

/** A fresh 1-hour key, or 'revoked' if the person removed Hearth's access in their Google account. */
export async function refreshAccess(refreshToken: string, config: GoogleConfig) {
  const { ok, answer } = await tokenRequest({
    refresh_token: refreshToken,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: 'refresh_token',
  })
  if (answer.error === 'invalid_grant') return 'revoked' as const
  if (!ok || !answer.access_token) throw new Error('Google refused to renew')
  return { accessToken: answer.access_token, expiresIn: answer.expires_in ?? 3600 }
}

/** Disconnect: tell Google to cancel the renewal key, so it never works again. */
export async function revoke(refreshToken: string): Promise<void> {
  await fetch('https://oauth2.googleapis.com/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: refreshToken }),
  })
}
