// Who is asking? Hearth sends the signed-in person's Firebase ID token; we check Google signed it,
// for this Firebase project, and that it hasn't expired. No password or service key needed.

import { type JWTVerifyGetKey, createRemoteJWKSet, jwtVerify } from 'jose'

const GOOGLE_KEYS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
)

/** The signed-in person's uid, or null if the token is missing, fake, expired or for another project. */
export async function signedInUid(request: Request, projectId: string, keys: JWTVerifyGetKey = GOOGLE_KEYS): Promise<string | null> {
  const match = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '')
  if (!match) return null
  try {
    const { payload } = await jwtVerify(match[1], keys, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      algorithms: ['RS256'],
    })
    return typeof payload.sub === 'string' && payload.sub.length > 0 ? payload.sub : null
  } catch {
    return null
  }
}
