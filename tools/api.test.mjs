import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryD1 } from './sqlite.mjs'
import { site, digest } from '../server/auth.ts'

// Each case gets a fresh Pages isolate, including its per-isolate initialization cache.
// GitHub responses come exclusively from this stub. No outside services or secrets.
async function fixture(t) {
  const { db, sqlite } = memoryD1(t)
  const { onRequest } = await import('../functions/api/[[path]].ts?test=' + crypto.randomUUID())
  const env = { DB: db, GITHUB_CLIENT_SECRET: 'test-only' }
  const provider = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://github.com/login/oauth/access_token') {
      const exchange = JSON.parse(options.body)
      if (exchange.code === 'invalid') return Response.json({ error: 'bad_verification_code' })
      return Response.json({ access_token: 'mock-' + exchange.code })
    }
    if (url === 'https://api.github.com/user') {
      // A name matching an allowed user must not authorize a different numeric ID.
      const id = Number(options.headers.Authorization.replace('Bearer mock-', ''))
      return Response.json({ id, login: 'cjxsez' })
    }
    throw new Error('Unexpected OAuth request')
  })

  async function api(
    path,
    { method = 'GET', cookie = '', headers = {}, json, origin = site, host = site } = {},
  ) {
    const request = new Request(host + '/api/' + path, {
      method,
      headers: {
        ...(origin ? { Origin: origin } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: JSON.stringify(json),
    })
    const response = await onRequest({ env, request })
    assert.match(response.headers.get('Cache-Control'), /no-store/)
    assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer')
    return response
  }

  async function begin() {
    const response = await api('auth/login')
    assert.equal(response.status, 303)
    const target = new URL(response.headers.get('Location'))
    assert.equal(target.origin + target.pathname, 'https://github.com/login/oauth/authorize')
    const state = target.searchParams.get('state')
    const cookie = findCookie(response, 'login')
    const [stored, verifier] = cookie.split('=')[1].split('.')
    assert.ok(state && verifier)
    assert.equal(state, stored)
    assert.equal(target.searchParams.get('redirect_uri'), site + '/api/auth/callback')
    assert.equal(target.searchParams.get('code_challenge'), await digest(verifier))
    assert.equal(target.searchParams.get('code_challenge_method'), 'S256')
    assert.equal(target.searchParams.get('scope'), '')
    return { state, cookie, verifier }
  }

  const callback = (login, code) =>
    api('auth/callback?' + new URLSearchParams({ state: login.state, code }), {
      cookie: login.cookie,
      origin: null,
      headers: { 'Sec-Fetch-Site': 'cross-site' },
    })
  async function signin(id, previous = '') {
    const login = await begin()
    if (previous) login.cookie += '; ' + previous
    const response = await callback(login, id)
    assert.equal(response.status, 303)
    assert.equal(response.headers.get('Location'), '/letter/#admin')
    const exchange = JSON.parse(provider.mock.calls.at(-2).arguments[1].body)
    assert.equal(exchange.code_verifier, login.verifier)
    assert.equal(exchange.client_secret, env.GITHUB_CLIENT_SECRET)
    assert.equal(exchange.redirect_uri, site + '/api/auth/callback')
    assert.equal(findCookie(response, 'login'), '__Host-px-login=')
    return findCookie(response, 'session')
  }
  return { api, env, sqlite, provider, begin, callback, signin }
}

function findCookie(response, kind) {
  const entry = response.headers
    .getSetCookie()
    .find((value) => value.startsWith('__Host-px-' + kind + '='))
  assert.ok(entry)
  for (const flag of ['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/']) {
    assert.ok(entry.split('; ').includes(flag))
  }
  return entry.split(';')[0]
}

const letter = {
  id: crypto.randomUUID(),
  name: 'Sample',
  email: 'writer@example.test',
  made: 'A printing press',
  risk: 'We opened a print shop',
  stamp: 3,
  ps: 'A friend.',
}
const review = { status: 'accepted', note: 'Call next week', version: 1 }

test('only valid same-origin writes are accepted, and anonymous sessions cannot read or edit', async (t) => {
  const { api, env } = await fixture(t)
  const write = { method: 'POST', json: letter }
  for (const options of [
    { origin: null },
    { origin: 'https://example.test' },
    { headers: { 'Sec-Fetch-Site': 'cross-site' } },
    {
      host: 'https://preview.project-x-society.pages.dev',
      origin: 'https://preview.project-x-society.pages.dev',
    },
  ]) {
    assert.equal((await api('write', { ...write, ...options })).status, 403)
  }
  assert.equal(
    (await api('write', { ...write, headers: { 'Content-Type': 'text/plain' } })).status,
    415,
  )
  assert.equal((await api('write', { ...write, json: 'x'.repeat(33000) })).status, 413)
  assert.equal((await api('write', write)).status, 201)
  for (const route of ['letters', 'auth/session']) assert.equal((await api(route)).status, 401)
  assert.equal((await api('letters', { method: 'POST', json: { q: 'press' } })).status, 401)
  assert.equal((await api('letters/' + letter.id, { method: 'PATCH', json: review })).status, 401)
  delete env.DB
  assert.equal((await api('write', write)).status, 503)
})

test('login rejects missing configuration, invalid state, bad exchange and a non-reviewer ID', async (t) => {
  const { api, env, provider, sqlite, begin, callback } = await fixture(t)
  const first = await begin()
  const other = await begin()
  assert.notEqual(first.state, other.state)
  for (const login of [
    { ...first, state: other.state },
    { ...other, cookie: '' },
  ]) {
    const denied = await callback(login, 224192609)
    assert.equal(denied.headers.get('Location'), '/letter/?signin=cancelled#admin')
  }
  assert.equal(provider.mock.callCount(), 0)
  const failure = await callback(await begin(), 'invalid')
  assert.equal(failure.headers.get('Location'), '/letter/?signin=failed#admin')
  const unknown = await callback(await begin(), 1234)
  assert.equal(unknown.headers.get('Location'), '/letter/?signin=denied#admin')
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM reviewer_sessions').get().n, 0)
  delete env.GITHUB_CLIENT_SECRET
  assert.equal(
    (await api('auth/login')).headers.get('Location'),
    '/letter/?signin=unavailable#admin',
  )
})

test('both allowed GitHub IDs can review, sharing decisions but keeping notes separate', async (t) => {
  const { api, signin } = await fixture(t)
  const receipt = await api('write', { method: 'POST', json: letter })
  assert.deepEqual(await receipt.json(), { ok: true })
  const a = await signin(224192609),
    b = await signin(197847040)
  for (const [cookie, login] of [
    [a, 'cjxsez'],
    [b, 'henryhudy'],
  ]) {
    const session = await (await api('auth/session', { cookie })).json()
    assert.equal(session.reviewer, login)
    assert.ok(session.expires > Date.now())
  }
  const path = 'letters/' + letter.id
  const patch = { method: 'PATCH', json: review, cookie: a }
  assert.equal((await api(path, { ...patch, origin: 'https://example.test' })).status, 403)
  const saved = await api(path, patch)
  assert.equal(saved.status, 200)
  assert.equal((await saved.json()).letter.note, review.note)
  const conflict = await api(path, { ...patch, cookie: b })
  assert.equal(conflict.status, 409)
  assert.equal((await conflict.json()).letter.note, '')
  const search = await api('letters', {
    cookie: b,
    method: 'POST',
    json: { q: 'press', status: 'accepted' },
  })
  const { letters, total } = await search.json()
  assert.equal(total, 1)
  assert.equal(letters[0].email, letter.email)
  assert.equal(letters[0].note, '')
  assert.equal(letters[0].status, 'accepted')
})

test('session tokens stay hashed and are revoked on rotation, logout or expiry', async (t) => {
  const { api, signin, sqlite } = await fixture(t)
  const previous = await signin(224192609)
  const stored = sqlite.prepare('SELECT token_hash FROM reviewer_sessions').get()
  assert.equal(stored.token_hash, await digest(previous.split('=')[1]))
  const cookie = await signin(224192609, previous)
  assert.notEqual(cookie, previous)
  assert.equal((await api('letters', { cookie: previous })).status, 401)
  const logout = { method: 'POST', cookie, json: {} }
  assert.equal((await api('auth/logout', { ...logout, origin: null })).status, 403)
  assert.equal((await api('letters', { cookie })).status, 200)
  const ended = await api('auth/logout', logout)
  assert.equal(ended.status, 204)
  assert.equal(findCookie(ended, 'session'), '__Host-px-session=')
  assert.equal((await api('letters', { cookie })).status, 401)
  const expired = await signin(197847040)
  sqlite.exec('UPDATE reviewer_sessions SET expires_at=unixepoch()-1')
  assert.equal((await api('auth/session', { cookie: expired })).status, 401)
  assert.equal((await api('letters', { cookie: expired })).status, 401)
})
