import { test } from 'node:test'
import assert from 'node:assert/strict'
import { memoryD1 } from './sqlite.mjs'
import {
  initLetters,
  writeLetter,
  listLetters,
  readAcceptance,
  updateLetter,
} from '../server/letters.ts'

async function fixture(t) {
  const { sqlite, db } = memoryD1(t)
  await initLetters(db)
  const site = 'https://example.test/api/'
  const sample = {
    id: crypto.randomUUID(),
    name: "T. O'Brien",
    email: 't@example.test',
    stamp: 2,
    made: 'Built a loom 🧵',
    risk: 'Opened a workshop',
    ps: 'My friend, June.',
  }
  return {
    sqlite,
    db,
    sample,
    open: (token) =>
      readAcceptance(
        db,
        new Request(site + 'acceptance', { method: 'POST', body: JSON.stringify({ token }) }),
      ),
    write: (overrides = {}, client = 'client') =>
      writeLetter(
        db,
        new Request(site + 'write', {
          method: 'POST',
          body: JSON.stringify({ ...sample, ...overrides }),
        }),
        client,
      ),
    list: (reviewer = 'one', params = {}) =>
      listLetters(db, new Request(site + 'letters?' + new URLSearchParams(params)), reviewer),
    update: (reviewer, changes = {}, id = sample.id, send) =>
      updateLetter(
        db,
        new Request(site + 'letters/' + id, {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'shortlisted',
            note: 'Read after dinner',
            version: 1,
            ...changes,
          }),
        }),
        reviewer,
        id,
        send,
      ),
  }
}

test('sealing is idempotent and responses omit applicant details', async (t) => {
  const { write, list, sample } = await fixture(t)
  const first = await write({ status: 'accepted', note: 'spoofed' })
  assert.equal(first.status, 201)
  assert.deepEqual(await first.json(), { ok: true })
  assert.equal((await write()).status, 200)
  assert.equal((await write({ name: 'different' })).status, 409)
  const { letters, total } = await (await list()).json()
  assert.equal(total, 1)
  assert.equal(letters.length, 1)
  assert.deepEqual(letters[0], {
    ...sample,
    hometown: '',
    school: '',
    friendsSocial: '',
    createdAt: new Date(letters[0].createdAt).toISOString(),
    status: 'unreviewed',
    version: 1,
    note: '',
    message: '',
    delivery: null,
  })
})

test('invalid requests fail before they touch the mailbox', async (t) => {
  const { write, list, update } = await fixture(t)
  for (const override of [
    { id: 'x' },
    { name: ' ' },
    { name: 'x'.repeat(57) },
    { email: 'a@b@c' },
    { risk: '\n' },
    { stamp: 4 },
    { stamp: '3' },
    { made: 'x'.repeat(1801) },
    { ps: 'x'.repeat(901) },
    { hometown: 'x'.repeat(121) },
    { school: 'x'.repeat(181) },
    { friendsSocial: 'x'.repeat(801) },
  ]) {
    assert.equal((await write(override)).status, 400)
  }
  assert.equal((await list('one', { limit: '250' })).status, 400)
  assert.equal((await update('one', { note: 'a'.repeat(4001) })).status, 400)
  assert.equal((await update('one')).status, 404)
  assert.deepEqual(await (await list()).json(), { letters: [], total: 0, places: [] })
})

test('the extra write-back fields survive reopening and matching retries', async (t) => {
  const { write, list } = await fixture(t)
  const details = { hometown: 'Miami, FL', school: 'Sample Academy', friendsSocial: '@sample' }
  assert.equal((await write(details)).status, 201)
  assert.equal((await write(details)).status, 200)
  assert.equal((await write({ ...details, school: '' })).status, 409)
  const { letters, places } = await (await list('one', { q: 'academy' })).json()
  for (const [field, value] of Object.entries(details)) assert.equal(letters[0][field], value)
  assert.deepEqual(places, [{ place: details.hometown, count: 1 }])
})

test('only new submissions count against a rolling per-client limit', async (t) => {
  const { write, list, sqlite } = await fixture(t)
  assert.equal((await write()).status, 201)
  assert.equal((await write()).status, 200)
  for (let i = 0; i < 7; i++) assert.equal((await write({ id: crypto.randomUUID() })).status, 201)
  assert.equal((await write({ id: crypto.randomUUID() })).status, 429)
  assert.equal((await write()).status, 200)
  assert.equal((await write({ id: crypto.randomUUID() }, 'second')).status, 201)
  sqlite.exec("UPDATE write_limits SET expires_at=0 WHERE client_key='client'")
  assert.equal((await write({ id: crypto.randomUUID() })).status, 201)
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM write_limits').get().n, 2)
  const page = await (await list('one', { offset: 9, limit: 3 })).json()
  assert.equal(page.total, 10)
  assert.equal(page.letters.length, 1)
})

test('reviewers share status, keep separate notes and cannot overwrite stale versions', async (t) => {
  const { write, list, update } = await fixture(t)
  await write()
  const first = await (await update('one')).json()
  assert.equal(first.letter.version, 2)
  const conflict = await update('two', { note: 'Not committed' })
  assert.equal(conflict.status, 409)
  assert.deepEqual((await conflict.json()).letter, { ...first.letter, note: '' })
  const second = await (
    await update('two', { version: 2, note: 'Other note', status: 'accepted' })
  ).json()
  assert.equal(second.letter.version, 3)
  assert.equal(second.letter.note, 'Other note')
  const { letters } = await (await list('one', { status: 'accepted' })).json()
  assert.deepEqual(letters[0], { ...second.letter, note: 'Read after dinner' })
  for (const [q, count] of [
    ['workshop', 1],
    ['after DINNER', 1],
    ["O'Brien", 1],
    ['Other note', 0],
    ['%', 0],
  ]) {
    assert.equal((await (await list('one', { q })).json()).total, count)
  }
})

const accept = {
  status: 'accepted',
  message: '  Bring the loom.  ',
  sendEmail: true,
  note: 'Private to the reviewer.',
}

test('only the winner of an acceptance race sends, and the private URL reveals only the addressed letter', async (t) => {
  const { sqlite, write, sample, update, list, open } = await fixture(t)
  await write()
  const calls = []
  const send = async (mail) => {
    calls.push(mail)
    return 'sent'
  }
  const results = await Promise.all(
    ['one', 'two'].map((reviewer) => update(reviewer, accept, sample.id, send)),
  )
  assert.deepEqual(results.map((response) => response.status).sort(), [200, 409])
  assert.equal(calls.length, 1)
  const [mail] = calls
  assert.deepEqual(Object.keys(mail).sort(), ['email', 'id', 'name', 'token'])
  assert.equal(mail.email, sample.email)
  assert.equal(mail.name, sample.name)
  assert.notEqual(mail.id, sample.id)
  assert.match(mail.token, /^[A-Za-z0-9_-]{43}$/)
  const stored = sqlite.prepare('SELECT * FROM acceptances').get()
  assert.ok(stored.token_hash)
  assert.equal(JSON.stringify(stored).includes(mail.token), false)
  const { letter } = await results.find((r) => r.ok).json()
  assert.equal(letter.note, accept.note)
  assert.equal(letter.delivery, 'sent')
  assert.equal(letter.message, accept.message.trim())
  const inbox = await (await list()).text()
  for (const secret of [mail.id, mail.token, stored.token_hash, stored.attempt_id].filter(
    Boolean,
  )) {
    assert.equal(inbox.includes(secret), false)
    assert.equal(JSON.stringify(letter).includes(secret), false)
  }
  for (const token of [
    undefined,
    null,
    '',
    42,
    mail.id,
    'A'.repeat(43),
    stored.token_hash,
    mail.token + '#',
  ]) {
    const denied = await open(token)
    assert.equal(denied.status, 404)
    assert.deepEqual(await denied.json(), { ok: false })
  }
  const publicLetter = { name: sample.name, stamp: sample.stamp, message: 'Bring the loom.' }
  assert.deepEqual(await (await open(mail.token)).json(), publicLetter)
  const edited = await update(
    'one',
    { ...accept, version: 2, note: 'New note', message: 'Ignore this' },
    sample.id,
    send,
  )
  assert.equal(edited.status, 200)
  assert.equal((await edited.json()).letter.version, 3)
  assert.equal(
    (await update('two', { ...accept, version: 3, retry: true }, sample.id, send)).status,
    409,
  )
  assert.equal(
    (await update('two', { status: 'declined', version: 1 }, sample.id, send)).status,
    409,
  )
  assert.deepEqual(await (await open(mail.token)).json(), publicLetter)
  assert.equal(calls.length, 1)
})

test('a decision against acceptance permanently revokes its link, and a later acceptance starts fresh', async (t) => {
  const { sample, update, write, open, sqlite } = await fixture(t)
  await write()
  const calls = []
  const send = async (mail) => {
    calls.push(mail)
    return 'sent'
  }
  await update('one', accept, sample.id, send)
  const old = calls[0]
  assert.equal((await open(old.token)).status, 200)
  const revoked = await update('two', { status: 'waitlisted', version: 2 }, sample.id, send)
  assert.equal(revoked.status, 200)
  const { letter } = await revoked.json()
  assert.equal(letter.message, '')
  assert.equal(letter.delivery, null)
  assert.equal((await open(old.token)).status, 404)
  await update('one', { ...accept, message: '', version: 3 }, sample.id, send)
  assert.equal(calls.length, 2)
  const next = calls[1]
  assert.notEqual(next.token, old.token)
  assert.notEqual(next.id, old.id)
  assert.equal((await open(old.token)).status, 404)
  assert.deepEqual(await (await open(next.token)).json(), {
    name: sample.name,
    stamp: sample.stamp,
    message: '',
  })
  sqlite.prepare('DELETE FROM letters WHERE id=?').run(sample.id)
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM acceptances').get().n, 0)
  assert.equal((await open(next.token)).status, 404)
})

test('missing provider and failures keep the decision and allow explicit idempotent retries', async (t) => {
  const { sample, write, open, update, db } = await fixture(t)
  await write()
  const initial = await (await update('one', accept)).json()
  assert.equal(initial.letter.status, 'accepted')
  assert.equal(initial.letter.delivery, 'unavailable')
  const calls = []
  const deliver = async (mail) => {
    calls.push(mail)
    if (calls.length === 1) throw new Error('Private provider detail')
    return calls.length === 2 ? 'failed' : 'sent'
  }
  for (const [index, expected] of ['failed', 'failed', 'sent'].entries()) {
    // Reinitialization must preserve the link when another isolate takes over.
    await initLetters(db)
    const response = await update(
      'two',
      {
        status: 'accepted',
        version: 2 + index,
        message: 'Changed on retry',
        retry: true,
        sendEmail: true,
      },
      sample.id,
      deliver,
    )
    assert.equal(response.status, 200)
    const { letter } = await response.json()
    assert.equal(letter.delivery, expected)
    assert.equal(letter.message, accept.message.trim())
    assert.equal(JSON.stringify(letter).includes('Private provider detail'), false)
    assert.deepEqual(calls[index], calls[0])
    assert.equal((await open(calls[index].token)).status, expected === 'sent' ? 200 : 404)
  }
  assert.equal(calls.length, 3)
})

test('an abandoned delivery can be retried after its lease, and late callbacks are fenced out', async (t) => {
  const { sample, write, open, update, sqlite } = await fixture(t)
  await write()
  const started = Promise.withResolvers()
  const done = Promise.withResolvers()
  const first = update('one', accept, sample.id, async (mail) => {
    started.resolve(mail)
    return done.promise
  })
  const original = await started.promise
  const retry = { status: 'accepted', version: 2, retry: true, sendEmail: true, note: 'Retry note' }
  let tries = 0
  const complete = async (mail) => {
    tries++
    assert.deepEqual(mail, original)
    return 'sent'
  }
  const busy = await update('two', retry, sample.id, complete)
  assert.equal(busy.status, 409)
  const { letter } = await busy.json()
  assert.equal(letter.delivery, 'pending')
  assert.equal(letter.note, '')
  assert.equal(tries, 0)
  sqlite.exec('UPDATE acceptances SET lease_until = unixepoch()-1')
  const retried = await update('two', retry, sample.id, complete)
  assert.equal((await retried.json()).letter.delivery, 'sent')
  assert.equal(tries, 1)
  done.resolve('failed')
  const stale = await first
  assert.equal(stale.status, 409)
  assert.equal((await stale.json()).letter.delivery, 'sent')
  assert.equal((await open(original.token)).status, 200)
})

test('invalid review actions cannot initiate email or skip the acceptance step', async (t) => {
  const { sample, write, update, sqlite, list } = await fixture(t)
  await write()
  const calls = []
  const send = async (mail) => {
    calls.push(mail)
    return 'sent'
  }
  for (const change of [
    { status: 'Accepted' },
    { status: 'no' },
    { status: 'shortlisted', retry: true },
    { message: 123 },
    { message: 'a'.repeat(501) },
    { message: 'x\u0000y' },
    { retry: 1 },
    { retry: 'true' },
    { sendEmail: 'true' },
    { version: 2.1 },
  ]) {
    assert.equal((await update('one', { ...accept, ...change }, sample.id, send)).status, 400)
  }
  assert.equal((await update('one', { ...accept, retry: true }, sample.id, send)).status, 409)
  assert.equal((await (await list()).json()).letters[0].version, 1)
  // Previously accepted records predate the delivery table.
  sqlite.exec("UPDATE letters SET status='accepted'")
  const save = await update('one', accept, sample.id, send)
  assert.equal((await save.json()).letter.delivery, null)
  assert.equal(calls.length, 0)
  const explicit = await update('one', { ...accept, retry: true, version: 2 }, sample.id, send)
  assert.equal((await explicit.json()).letter.delivery, 'sent')
  assert.equal(calls.length, 1)
})
