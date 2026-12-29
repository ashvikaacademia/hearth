// "Pay with Venmo / Cash App / PayPal": links that open the app with who and how much filled in.
// Hearth never moves money or sees whether you paid: you confirm in the app, then Mark paid here.
// People add their own handles in Profile (optional); only people in their circles can read them.

export const PAY_APPS = [
  { id: 'venmo', name: 'Venmo', prefix: '@', example: 'sam-jones' },
  { id: 'cashApp', name: 'Cash App', prefix: '$', example: 'samjones' },
  { id: 'paypal', name: 'PayPal', prefix: 'paypal.me/', example: 'samjones' },
] as const
export type PayApp = (typeof PAY_APPS)[number]['id']
export type PayHandles = Partial<Record<PayApp, string>>

// What each app allows in a name; anything else is refused, so a link can't be bent to go somewhere else.
const VALID: Record<PayApp, RegExp> = {
  venmo: /^[A-Za-z0-9_-]{5,30}$/,
  cashApp: /^[A-Za-z][A-Za-z0-9_-]{0,19}$/,
  paypal: /^[A-Za-z0-9]{1,20}$/,
}

/** A typed handle tidied up ("@Sam-J " → "Sam-J"); null if it isn't a possible one; '' if left empty. */
export function cleanHandle(app: PayApp, typed: string): string | null {
  const handle = typed
    .trim()
    .replace(/^https?:\/\/(www\.)?(paypal\.me|cash\.app|venmo\.com)\/(u\/)?/i, '') // a pasted link
    .replace(/^[@$]/, '')
  if (handle === '') return ''
  return VALID[app].test(handle) ? handle : null
}

/** Handles read back from the database, keeping only valid ones. */
export function parsePayHandles(data: unknown): PayHandles {
  const handles: PayHandles = {}
  if (typeof data !== 'object' || data === null) return handles
  for (const { id } of PAY_APPS) {
    const value = (data as Record<string, unknown>)[id]
    const clean = typeof value === 'string' ? cleanHandle(id, value) : null
    if (clean) handles[id] = clean
  }
  return handles
}

/** The link that opens the app, ready to pay this person this much. */
export function payLink(app: PayApp, handle: string, amountCents: number, note: string): string {
  const dollars = (amountCents / 100).toFixed(2)
  const name = encodeURIComponent(handle)
  if (app === 'venmo') {
    const query = new URLSearchParams({ txn: 'pay', recipients: handle, amount: dollars, note: note || 'Hearth' })
    return `https://venmo.com/?${query}`
  }
  if (app === 'cashApp') return `https://cash.app/$${name}/${dollars}`
  return `https://paypal.me/${name}/${dollars}USD`
}
