import { test } from 'node:test'
import assert from 'node:assert/strict'
import { memoryD1 } from './sqlite.mjs'
import { initLetters, writeLetter, listLetters, updateLetter } from '../server/letters.ts'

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
    sample,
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
    update: (reviewer, changes = {}, id = sample.id) =>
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
    createdAt: new Date(letters[0].createdAt).toISOString(),
    status: 'unreviewed',
    version: 1,
    note: '',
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
  ]) {
    assert.equal((await write(override)).status, 400)
  }
  assert.equal((await list('one', { limit: '250' })).status, 400)
  assert.equal((await update('one', { note: 'a'.repeat(4001) })).status, 400)
  assert.equal((await update('one')).status, 404)
  assert.deepEqual(await (await list()).json(), { letters: [], total: 0 })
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
