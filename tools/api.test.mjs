import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryD1 } from './sqlite.mjs'
import { site, digest } from '../server/auth.ts'

// Each case gets a fresh Pages isolate, including its per-isolate initialization cache.
// Both GitHub and Cloudflare are stubbed. No outside services or secrets.
async function fixture(t) {
  const { db, sqlite } = memoryD1(t)
  const { onRequest } = await import('../functions/api/[[path]].ts?test=' + crypto.randomUUID())
  const env = { DB: db, GITHUB_CLIENT_SECRET: 'test-only' }
  const mail = {
    requests: [],
    result: {
      delivered: [letter.email],
      queued: [],
      suppressed_recipients: [],
      permanent_bounces: [],
    },
  }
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
    if (
      String(url) ===
      `https://api.cloudflare.com/client/v4/accounts/${mailConfig.CF_EMAIL_ACCOUNT_ID}/email/sending/send`
    ) {
      mail.requests.push(options)
      return Response.json({ success: true, result: mail.result })
    }
    throw new Error('Unexpected provider request')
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
  return { api, env, sqlite, provider, begin, callback, signin, mail }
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
const mailConfig = { CF_EMAIL_ACCOUNT_ID: 'ab'.repeat(16), CF_EMAIL_TOKEN: 'test-only-'.repeat(4) }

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
    assert.equal(session.mailReady, false)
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

test('an authorized acceptance emails one private link that opens without a session until revoked', async (t) => {
  const { api, env, signin, mail, sqlite } = await fixture(t)
  Object.assign(env, mailConfig)
  const name = 'O’Neill <img src=x>'
  const message = 'We would love to see your typesetting.'
  const path = 'letters/' + letter.id
  const decision = {
    method: 'PATCH',
    json: { ...review, message, sendEmail: true, email: 'override@example.test' },
  }
  assert.equal((await api('write', { method: 'POST', json: { ...letter, name } })).status, 201)
  assert.equal((await api(path, decision)).status, 401)
  const former = await signin(197847040)
  sqlite.exec("UPDATE reviewer_sessions SET reviewer='1234'")
  assert.equal((await api(path, { ...decision, cookie: former })).status, 401)
  const cookie = await signin(224192609)
  assert.equal((await api(path, { ...decision, cookie, origin: 'https://other.test' })).status, 403)
  assert.equal(mail.requests.length, 0)

  const session = await (await api('auth/session', { cookie })).json()
  assert.equal(session.mailReady, true)
  assert.ok(!JSON.stringify(session).includes(mailConfig.CF_EMAIL_TOKEN))
  const saved = await api(path, { ...decision, cookie })
  assert.equal(saved.status, 200)
  const inbox = await saved.json()
  assert.equal(inbox.letter.delivery, 'sent')
  assert.equal(mail.requests.length, 1)
  const [request] = mail.requests
  assert.equal(request.method, 'POST')
  assert.equal(
    new Headers(request.headers).get('Authorization'),
    'Bearer ' + mailConfig.CF_EMAIL_TOKEN,
  )
  const email = JSON.parse(request.body)
  assert.deepEqual(email.to, [letter.email])
  assert.deepEqual(email.from, { address: 'letters@risingfounder.net', name: 'Project X' })
  assert.equal(request.redirect, 'error')
  for (const secret of [
    name,
    review.note,
    letter.id,
    letter.made,
    letter.risk,
    letter.ps,
    message,
    mailConfig.CF_EMAIL_TOKEN,
  ]) {
    assert.ok(!request.body.includes(secret))
  }
  const link = email.text.match(/https:\/\/[^\s]+\/letter\/#accept=([\w-]{43})\b/)
  assert.ok(link)
  const [url, token] = link
  assert.equal(url, site + '/letter/#accept=' + token)
  assert.ok(email.html.includes(url))
  assert.ok(!JSON.stringify(inbox).includes(token))
  const open = { method: 'POST', json: { token } }
  assert.equal((await api('acceptance', { ...open, origin: 'https://other.test' })).status, 403)
  assert.equal((await api('acceptance', { ...open, json: { token: letter.id } })).status, 404)
  const publicLetter = await api('acceptance', open)
  assert.equal(publicLetter.status, 200)
  assert.deepEqual(await publicLetter.json(), { name, stamp: letter.stamp, message })
  const revoke = { method: 'PATCH', cookie, json: { ...review, status: 'waitlisted', version: 2 } }
  assert.equal((await api(path, revoke)).status, 200)
  assert.equal((await api('acceptance', open)).status, 404)
  assert.equal(mail.requests.length, 1)
})

test('a stale tab saving a decision without the explicit send action cannot send mail', async (t) => {
  const { api, env, signin, mail } = await fixture(t)
  Object.assign(env, mailConfig)
  const cookie = await signin(224192609)
  await api('write', { method: 'POST', json: letter })
  const saved = await api('letters/' + letter.id, { cookie, method: 'PATCH', json: review })
  assert.equal(saved.status, 200)
  assert.equal((await saved.json()).letter.delivery, 'unavailable')
  assert.equal(mail.requests.length, 0)
})

test('missing credentials and localhost never send, and a suppressed address is not marked sent', async (t) => {
  const { api, env, signin, mail, provider } = await fixture(t)
  await api('write', { method: 'POST', json: letter })
  const cookie = await signin(197847040)
  const calls = provider.mock.callCount()
  async function decide(version, host = site) {
    const response = await api('letters/' + letter.id, {
      method: 'PATCH',
      cookie,
      host,
      origin: host,
      json: { ...review, version, sendEmail: true, retry: version > 1 },
    })
    assert.equal(response.status, 200)
    return (await response.json()).letter.delivery
  }
  assert.equal(await decide(1), 'unavailable')
  Object.assign(env, mailConfig)
  assert.equal(await decide(2, 'http://localhost:8788'), 'unavailable')
  assert.equal(provider.mock.callCount(), calls)
  mail.result.suppressed_recipients = [letter.email]
  assert.equal(await decide(3), 'failed')
  mail.result.suppressed_recipients = []
  mail.result.delivered = ['other@example.test']
  assert.equal(await decide(4), 'failed')
  mail.result.delivered = []
  mail.result.queued = [letter.email]
  assert.equal(await decide(5), 'sent')
  assert.equal(mail.requests.length, 3)
  assert.equal(new Set(mail.requests.map((request) => JSON.parse(request.body).text)).size, 1)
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
