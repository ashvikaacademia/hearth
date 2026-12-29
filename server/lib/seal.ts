// Locks Google's long-lasting renewal key ("refresh token") so Hearth can keep a copy without it being
// usable by anyone else. AES-GCM with a key only the server knows (TOKEN_KEY in Vercel's settings),
// tied to one person's account: a copy taken from one account doesn't open for another.

const encoder = new TextEncoder()
const decoder = new TextDecoder()

const toBase64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromBase64Url = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

async function importKey(keyBase64: string): Promise<CryptoKey> {
  const raw = Uint8Array.from(atob(keyBase64), (c) => c.charCodeAt(0))
  if (raw.length !== 32) throw new Error('TOKEN_KEY must be 32 random bytes, base64')
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

// What a locked copy is tied to: the account, and what it's for, so a bank key can't be passed off as
// a calendar key or the other way round. (Calendar copies predate "purpose", so theirs is just the uid.)
const tiedTo = (uid: string, purpose: string) => encoder.encode(purpose ? `${uid}|${purpose}` : uid)

/** "v1.<iv>.<locked>": safe to store; only this server can open it, only for this uid and purpose. */
export async function seal(secret: string, uid: string, keyBase64: string, purpose = ''): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12)) // new every time
  const locked = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: tiedTo(uid, purpose) },
    await importKey(keyBase64),
    encoder.encode(secret),
  )
  return `v1.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(locked))}`
}

/** The secret again, or null if the copy was changed, is from another account, or isn't ours. */
export async function unseal(sealed: string, uid: string, keyBase64: string, purpose = ''): Promise<string | null> {
  const [version, iv, locked] = sealed.split('.')
  if (version !== 'v1' || !iv || !locked) return null
  try {
    const opened = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64Url(iv), additionalData: tiedTo(uid, purpose) },
      await importKey(keyBase64),
      fromBase64Url(locked),
    )
    return decoder.decode(opened)
  } catch {
    return null
  }
}
