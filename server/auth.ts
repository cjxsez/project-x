import type { D1Database } from '@cloudflare/workers-types'

export const site = 'https://project-x-society.pages.dev'
const clientId = 'Ov23liSZwhQNpwBxSLJC'
const callback = site + '/api/auth/callback'
// Numeric GitHub IDs are immutable. Repository access and usernames alone grant nothing.
const reviewers = new Map([
  ['224192609', 'cjxsez'],
  ['197847040', 'henryhudy'],
])
const lifetime = 8 * 3600
const sessionCookie = '__Host-px-session'
const loginCookie = '__Host-px-login'

function encoded(data: Uint8Array) {
  return btoa(String.fromCharCode(...data))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}
function random() {
  return encoded(crypto.getRandomValues(new Uint8Array(32)))
}
export async function digest(value: string) {
  return encoded(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))),
  )
}
function cookie(request: Request, key: string) {
  return (request.headers.get('Cookie') || '')
    .split(';')
    .map((v) => v.trim())
    .find((v) => v.startsWith(key + '='))
    ?.slice(key.length + 1)
}
function setCookie(key: string, value: string, age: number) {
  return key + '=' + value + '; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + age
}
function redirect(destination: string, ...cookies: string[]) {
  const response = new Response(null, { status: 303, headers: { Location: destination } })
  for (const entry of cookies) response.headers.append('Set-Cookie', entry)
  return response
}

export async function startLogin(secret?: string) {
  if (!secret) return redirect('/letter/?signin=unavailable#admin')
  const state = random(),
    verifier = random()
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callback,
    state,
    code_challenge: await digest(verifier),
    code_challenge_method: 'S256',
    scope: '',
  })
  return redirect(
    'https://github.com/login/oauth/authorize?' + query,
    setCookie(loginCookie, state + '.' + verifier, 600),
  )
}

export async function finishLogin(db: D1Database, request: Request, secret?: string) {
  const params = new URL(request.url).searchParams
  const [state, verifier] = cookie(request, loginCookie)?.split('.') ?? []
  const cleared = setCookie(loginCookie, '', 0)
  const problem = (error: string) => redirect('/letter/?signin=' + error + '#admin', cleared)
  const code = params.get('code')
  if (!secret || !state || !verifier || state !== params.get('state') || !code || code.length > 512)
    return problem('cancelled')
  // Never forward the GitHub token to the client, write it to D1, or use it for repo access.
  try {
    const exchange = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: secret,
        code,
        redirect_uri: callback,
        code_verifier: verifier,
      }),
    })
    if (!exchange.ok) return problem('failed')
    const token = (await exchange.json()) as { access_token?: string }
    if (!token.access_token) return problem('failed')
    const identity = await fetch('https://api.github.com/user', {
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Project-X-Letterbox',
        Authorization: 'Bearer ' + token.access_token,
      },
    })
    if (!identity.ok) return problem('failed')
    const user = (await identity.json()) as { id?: number }
    const id = String(user.id)
    if (!reviewers.has(id)) return problem('denied')
    const session = random()
    const previous = cookie(request, sessionCookie)
    await db.batch([
      db
        .prepare('DELETE FROM reviewer_sessions WHERE expires_at <= unixepoch() OR token_hash = ?1')
        .bind(previous ? await digest(previous) : ''),
      db
        .prepare(
          'INSERT INTO reviewer_sessions (token_hash, reviewer, expires_at) VALUES (?1,?2,unixepoch()+?3)',
        )
        .bind(await digest(session), id, lifetime),
    ])
    return redirect('/letter/#admin', cleared, setCookie(sessionCookie, session, lifetime))
  } catch {
    return problem('failed')
  }
}

export async function sessionFor(db: D1Database, request: Request) {
  const token = cookie(request, sessionCookie)
  if (!token || !/^[a-zA-Z0-9_-]{43}$/.test(token)) return null
  const row = await db
    .prepare(
      'SELECT reviewer, expires_at FROM reviewer_sessions WHERE token_hash=?1 AND expires_at>unixepoch()',
    )
    .bind(await digest(token))
    .first<{ reviewer: string; expires_at: number }>()
  const login = row && reviewers.get(row.reviewer)
  if (!login || !row) return null
  return { id: row.reviewer, login, expires: row.expires_at * 1000 }
}

export async function logout(db: D1Database, request: Request) {
  const token = cookie(request, sessionCookie)
  if (token)
    await db
      .prepare('DELETE FROM reviewer_sessions WHERE token_hash=?1')
      .bind(await digest(token))
      .run()
  return new Response(null, {
    status: 204,
    headers: { 'Set-Cookie': setCookie(sessionCookie, '', 0) },
  })
}
