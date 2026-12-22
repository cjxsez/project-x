import type { D1Database } from '@cloudflare/workers-types'
import { digest, finishLogin, logout, sessionFor, site, startLogin } from '../../server/auth.ts'
import { sendAcceptance, mailConfigured, type MailEnv } from '../../server/email.ts'
import {
  readAcceptance,
  initLetters,
  writeLetter,
  listLetters,
  updateLetter,
} from '../../server/letters.ts'

interface Env extends MailEnv {
  DB?: D1Database
  GITHUB_CLIENT_SECRET?: string
}
interface Context {
  env: Env
  request: Request
}
const error = (status: number) => Response.json({ ok: false }, { status })
// Only cache the completed setup value. In-flight D1 work belongs to a single request.
let salt: string | undefined
async function prepare(db: D1Database) {
  if (salt) return salt
  await initLetters(db)
  const setup = await db.batch<{ value: string }>([
    db.prepare(
      'CREATE TABLE IF NOT EXISTS reviewer_sessions (token_hash TEXT PRIMARY KEY NOT NULL, reviewer TEXT NOT NULL, expires_at INTEGER NOT NULL)',
    ),
    db.prepare(
      "INSERT OR IGNORE INTO mailbox_config (key,value) VALUES ('rate_salt',lower(hex(randomblob(32))))",
    ),
    db.prepare("SELECT value FROM mailbox_config WHERE key='rate_salt'"),
  ])
  salt = setup[2].results[0].value
  return salt
}

const maxBytes = 32768
// Limit chunked payloads as well as requests that announce their content length.
async function limited(request: Request) {
  if (Number(request.headers.get('Content-Length')) > maxBytes || !request.body) return null
  const input = request.body.getReader()
  const data = new Uint8Array(maxBytes)
  let offset = 0
  while (true) {
    const { value, done } = await input.read()
    if (done) break
    if (offset + value.length > maxBytes) {
      await input.cancel()
      return null
    }
    data.set(value, offset)
    offset += value.length
  }
  return new Request(request.url, { method: request.method, body: data.subarray(0, offset) })
}

async function route({ env, request }: Context) {
  const url = new URL(request.url),
    path = url.pathname
  const db = env.DB
  const production = url.origin === site
  if (!production && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return error(403)
  if (!db) return error(503)
  const method = request.method
  if (production && method === 'GET' && path === '/api/auth/login')
    return startLogin(env.GITHUB_CLIENT_SECRET)
  if (production && method === 'GET' && path === '/api/auth/callback') {
    await prepare(db)
    return finishLogin(db, request, env.GITHUB_CLIENT_SECRET)
  }
  const read = method === 'GET'
  if (!read && method !== 'POST' && method !== 'PATCH') return error(405)
  const source = request.headers.get('Origin')
  const context = request.headers.get('Sec-Fetch-Site')
  if ((!read || source) && source !== url.origin) return error(403)
  if (context && context !== 'same-origin' && context !== 'none') return error(403)
  if (
    !read &&
    request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
  )
    return error(415)

  if (path === '/api/write' && method === 'POST') {
    const data = await limited(request)
    if (!data) return error(413)
    const ip = request.headers.get('CF-Connecting-IP') || 'local'
    return writeLetter(db, data, await digest((await prepare(db)) + ':' + ip))
  }

  await prepare(db)
  if (path === '/api/acceptance' && method === 'POST') {
    const data = await limited(request)
    return data ? readAcceptance(db, data) : error(413)
  }
  if (path === '/api/auth/logout' && method === 'POST') return logout(db, request)
  const user = await sessionFor(db, request)
  if (!user) return error(401)
  if (path === '/api/auth/session' && read)
    return Response.json({
      reviewer: user.login,
      expires: user.expires,
      mailReady: production && mailConfigured(env),
    })
  if (path === '/api/letters' && (read || method === 'POST')) {
    if (read) return listLetters(db, request, user.id)
    // Keep search terms out of URLs and web server request logs.
    const data = await limited(request)
    if (!data) return error(413)
    const filters = (await data.json().catch(() => null)) as Record<string, unknown> | null
    if (!filters || typeof filters !== 'object') return error(400)
    const search = new URL(url.origin + path)
    for (const key of ['limit', 'offset', 'status', 'q']) {
      if (filters[key] != null) search.searchParams.set(key, String(filters[key]))
    }
    return listLetters(db, new Request(search), user.id)
  }
  const letter = path.match(/^\/api\/letters\/([\da-f-]{36})$/i)
  if (letter && method === 'PATCH') {
    const data = await limited(request)
    return data
      ? updateLetter(
          db,
          data,
          user.id,
          letter[1],
          production ? (mail) => sendAcceptance(env, mail) : undefined,
        )
      : error(413)
  }
  return error(404)
}

export async function onRequest(context: Context) {
  let response: Response
  try {
    response = await route(context)
  } catch {
    response = error(503)
  }
  response.headers.set('Cache-Control', 'private, no-store')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.set('X-Robots-Tag', 'noindex')
  response.headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  return response
}
