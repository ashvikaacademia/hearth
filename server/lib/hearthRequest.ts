// The checks every request to Hearth's server goes through, before any work:
// it comes from one of Hearth's own sites (CORS), it's a POST, the person is signed in to Hearth,
// and the body is a JSON object. Then the endpoint's own work runs; any surprise becomes a plain 502.

export interface RequestChecks {
  allowedOrigins: string[]
  uidOf: (request: Request) => Promise<string | null>
}

export type Reply = (body: unknown, status?: number) => Response
type Work = (uid: string, body: Record<string, unknown>, reply: Reply) => Promise<Response>

export const shortString = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max

export async function handleHearthRequest(request: Request, checks: RequestChecks, work: Work): Promise<Response> {
  const origin = request.headers.get('origin')
  const allowed = origin !== null && checks.allowedOrigins.includes(origin)
  const cors: Record<string, string> = allowed
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, content-type',
        Vary: 'Origin',
      }
    : {}
  const reply: Reply = (body, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

  if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers: cors })
  if (!allowed) return reply({ error: 'not_allowed' }, 403)
  if (request.method !== 'POST') return reply({ error: 'post_only' }, 405)

  const uid = await checks.uidOf(request)
  if (!uid) return reply({ error: 'sign_in' }, 401)

  let body: Record<string, unknown>
  try {
    const parsed: unknown = await request.json()
    if (typeof parsed !== 'object' || parsed === null) throw new Error('not an object')
    body = parsed as Record<string, unknown>
  } catch {
    return reply({ error: 'bad_request' }, 400)
  }
  try {
    return await work(uid, body, reply)
  } catch {
    return reply({ error: 'upstream_unavailable' }, 502) // Google or Plaid didn't answer; nothing is logged
  }
}
