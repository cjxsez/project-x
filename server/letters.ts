import type { D1Database } from '@cloudflare/workers-types'

import { acceptanceSchema, changeAcceptance, deliver, type SendAcceptance } from './acceptances.ts'
export { readAcceptance, type SendAcceptance } from './acceptances.ts'

const statuses = ['unreviewed', 'shortlisted', 'accepted', 'waitlisted', 'declined']
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
// Match the single-address syntax used by the browser's email field.
const address =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i
const windowSeconds = 600
const maxSubmissions = 8

export async function initLetters(db: D1Database): Promise<void> {
  const schema = [
    `CREATE TABLE IF NOT EXISTS letters (
       id TEXT PRIMARY KEY NOT NULL,
       name TEXT NOT NULL,
       email TEXT NOT NULL,
       made TEXT NOT NULL,
       risk TEXT NOT NULL,
       ps TEXT NOT NULL DEFAULT '',
       hometown TEXT NOT NULL DEFAULT '',
       school TEXT NOT NULL DEFAULT '',
       friends_social TEXT NOT NULL DEFAULT '',
       stamp INTEGER NOT NULL CHECK (stamp BETWEEN 0 AND 3),
       created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
       status TEXT NOT NULL DEFAULT 'unreviewed'
           CHECK (status IN ('unreviewed','shortlisted','accepted','waitlisted','declined')),
       version INTEGER NOT NULL DEFAULT 1
     )`,
    ...acceptanceSchema,
    'CREATE INDEX IF NOT EXISTS letters_created ON letters (created_at DESC, id DESC)',
    `CREATE TABLE IF NOT EXISTS reviewer_notes (
       letter_id TEXT NOT NULL REFERENCES letters(id) ON DELETE CASCADE,
       reviewer TEXT NOT NULL,
       note TEXT NOT NULL,
       PRIMARY KEY (letter_id, reviewer)
     )`,
    `CREATE TABLE IF NOT EXISTS write_limits (
       nonce TEXT PRIMARY KEY NOT NULL,
       client_key TEXT NOT NULL,
       expires_at INTEGER NOT NULL
     )`,
    'CREATE INDEX IF NOT EXISTS write_limits_expiry ON write_limits (expires_at)',
    'CREATE INDEX IF NOT EXISTS write_limits_client ON write_limits (client_key)',
  ]
  await db.batch(schema.map((sql) => db.prepare(sql)))
  // Older production databases already have the letters table. Add each
  // optional answer once so new submissions can be stored without resetting it.
  const columns = await db.prepare('PRAGMA table_info(letters)').all<{ name: string }>()
  const existing = new Set(columns.results.map((column) => column.name))
  const additions = [
    ['hometown', "ALTER TABLE letters ADD COLUMN hometown TEXT NOT NULL DEFAULT ''"],
    ['school', "ALTER TABLE letters ADD COLUMN school TEXT NOT NULL DEFAULT ''"],
    ['friends_social', "ALTER TABLE letters ADD COLUMN friends_social TEXT NOT NULL DEFAULT ''"],
  ] as const
  const missing = additions.filter(([name]) => !existing.has(name))
  if (missing.length) await db.batch(missing.map(([, sql]) => db.prepare(sql)))
}

function error(status: number, message: string) {
  return Response.json({ error: message }, { status })
}

async function body(request: Request): Promise<Record<string, unknown>> {
  const data = await request.json().catch(() => null)
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
}

function text(value: unknown, max: number, optional = false): value is string {
  return (
    typeof value === 'string' &&
    value.length <= max &&
    !/[\0\uD800-\uDFFF]/u.test(value) &&
    (optional || value.trim().length > 0)
  )
}

export async function writeLetter(
  db: D1Database,
  request: Request,
  clientKey: string,
): Promise<Response> {
  const {
    id,
    name,
    email,
    made,
    risk,
    ps = '',
    hometown = '',
    school = '',
    friendsSocial = '',
    stamp,
  } = await body(request)
  if (
    typeof id !== 'string' ||
    !uuid.test(id) ||
    !text(name, 56) ||
    /[\r\n]/.test(name) ||
    !text(email, 254) ||
    !address.test(email.trim()) ||
    !email.trim().split('@')[1].includes('.') ||
    !text(made, 1800) ||
    !text(risk, 1800) ||
    !text(ps, 900, true) ||
    !text(hometown, 120, true) ||
    !text(school, 180, true) ||
    !text(friendsSocial, 800, true) ||
    typeof stamp !== 'number' ||
    !Number.isInteger(stamp) ||
    stamp < 0 ||
    stamp > 3
  )
    return error(400, 'Check your signature, email and answers.')
  if (!clientKey) return error(503, 'Please try again later.')

  const values = [
    id.toLowerCase(),
    name.trim(),
    email.trim(),
    made.trim(),
    risk.trim(),
    ps.trim(),
    hometown.trim(),
    school.trim(),
    friendsSocial.trim(),
    stamp,
  ]
  // Reserve a slot and insert the letter in one D1 transaction. The temporary
  // nonce is unrelated to the letter ID and no client key goes in the mailbox.
  const nonce = crypto.randomUUID()
  const [, , inserted, receipt] = await db.batch<Record<string, unknown>>([
    db.prepare('DELETE FROM write_limits WHERE expires_at <= unixepoch()'),
    db
      .prepare(
        `INSERT INTO write_limits (nonce, client_key, expires_at)
      SELECT ?1, ?2, unixepoch() + ?3
      WHERE NOT EXISTS (SELECT 1 FROM letters WHERE id = ?4)
        AND (SELECT count(*) FROM write_limits WHERE client_key = ?2) < ?5`,
      )
      .bind(nonce, clientKey, windowSeconds, values[0], maxSubmissions),
    db
      .prepare(
        `INSERT INTO letters (id,name,email,made,risk,ps,hometown,school,friends_social,stamp)
      SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10
      WHERE EXISTS (SELECT 1 FROM write_limits WHERE nonce = ?11)
      RETURNING id`,
      )
      .bind(...values, nonce),
    // Retrying the same POST after a dropped response is safe even at the limit.
    db
      .prepare(
        `SELECT (name = ?2 AND email = ?3 AND made = ?4 AND risk = ?5
      AND ps = ?6 AND hometown = ?7 AND school = ?8 AND friends_social = ?9 AND stamp = ?10)
      AS matches FROM letters WHERE id = ?1`,
      )
      .bind(...values),
  ])
  const row = receipt.results[0]
  if (!row)
    return Response.json(
      { error: 'Please wait ten minutes before sending another letter.' },
      {
        status: 429,
        headers: { 'Retry-After': String(windowSeconds) },
      },
    )
  if (!row.matches) return error(409, 'This letter has already been sealed.')
  return Response.json({ ok: true }, { status: inserted.results.length ? 201 : 200 })
}

const columns = `l.id, l.name, l.email, l.made, l.risk, l.ps, l.hometown, l.school,
  l.friends_social AS friendsSocial, l.stamp, l.created_at AS createdAt,
  l.status, l.version, coalesce(n.note, '') AS note, a.delivery, coalesce(a.message,'') AS message`
const mailbox = `FROM letters l LEFT JOIN reviewer_notes n ON n.letter_id = l.id AND n.reviewer = ?1
  LEFT JOIN acceptances a ON a.letter_id = l.id`

export async function listLetters(
  db: D1Database,
  request: Request,
  reviewer: string,
): Promise<Response> {
  const params = new URL(request.url).searchParams
  const status = params.get('status') ?? ''
  const query = params.get('q') ?? ''
  const limit = Number(params.get('limit') ?? 50)
  const offset = Number(params.get('offset') ?? 0)
  if (
    (status && !statuses.includes(status)) ||
    !text(query, 200, true) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 50 ||
    !Number.isSafeInteger(offset) ||
    offset < 0
  ) {
    return error(400, 'Invalid search or page.')
  }
  const criteria = `${mailbox} WHERE (?2 = '' OR l.status = ?2)
    AND (?3 = '' OR instr(lower(l.name),lower(?3)) OR instr(lower(l.email),lower(?3))
      OR instr(lower(l.made),lower(?3)) OR instr(lower(l.risk),lower(?3))
      OR instr(lower(l.ps),lower(?3)) OR instr(lower(l.hometown),lower(?3))
      OR instr(lower(l.school),lower(?3)) OR instr(lower(l.friends_social),lower(?3))
      OR instr(lower(n.note),lower(?3)))`
  const filters = [reviewer, status, query.trim()]
  const [count, rows, places] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT count(*) AS total ${criteria}`).bind(...filters),
    db
      .prepare(
        `SELECT ${columns} ${criteria} ORDER BY l.created_at DESC, l.id DESC LIMIT ?4 OFFSET ?5`,
      )
      .bind(...filters, limit, offset),
    db
      .prepare(
        `SELECT min(trim(hometown)) AS place, count(*) AS count FROM letters
         WHERE trim(hometown) <> '' GROUP BY lower(trim(hometown))
         ORDER BY count(*) DESC, lower(trim(hometown)) LIMIT 12`,
      ),
  ])
  return Response.json({
    letters: rows.results,
    total: count.results[0].total,
    places: places.results,
  })
}

export async function updateLetter(
  db: D1Database,
  request: Request,
  reviewer: string,
  id: string,
  send?: SendAcceptance,
): Promise<Response> {
  const {
    status,
    note,
    version,
    message = '',
    retry = false,
    sendEmail = false,
  } = await body(request)
  if (
    !uuid.test(id) ||
    typeof status !== 'string' ||
    !statuses.includes(status) ||
    !text(note, 4000, true) ||
    !text(message, 500, true) ||
    typeof retry !== 'boolean' ||
    typeof sendEmail !== 'boolean' ||
    (retry && status !== 'accepted') ||
    typeof version !== 'number' ||
    !Number.isSafeInteger(version) ||
    version >= Number.MAX_SAFE_INTEGER ||
    version < 1
  ) {
    return error(400, 'Check your status, message and notes.')
  }
  const attempt = crypto.randomUUID()
  // Guard all three writes with the same version. A retry that lost the
  // delivery claim must not change the status, note or version.
  const target = `WHERE id = ?3 AND version = ?4 AND (?5 IS NULL OR EXISTS
    (SELECT 1 FROM acceptances WHERE letter_id = ?3 AND attempt_id = ?5))`
  const guard = retry ? attempt : null
  const read = db.prepare(`SELECT ${columns} ${mailbox} WHERE l.id = ?2`).bind(reviewer, id)
  const [claim, , updated, current] = await db.batch<Record<string, unknown>>([
    changeAcceptance(
      db,
      id,
      version,
      status === 'accepted',
      message.trim().replace(/[\r\n]+/g, ' '),
      retry,
      attempt,
    ),
    db
      .prepare(
        `INSERT INTO reviewer_notes (letter_id,reviewer,note)
      SELECT id, ?1, ?2 FROM letters ${target}
      ON CONFLICT(letter_id,reviewer) DO UPDATE SET note = excluded.note`,
      )
      .bind(reviewer, note, id, version, guard),
    db
      .prepare(`UPDATE letters SET status=?1,version=?2 ${target} RETURNING id`)
      .bind(status, version + 1, id, version, guard),
    read,
  ])
  const letter = current.results[0] as { name: string; email: string } | undefined
  if (!letter) return error(404, 'No such letter.')
  if (!updated.results.length) return Response.json({ letter }, { status: 409 })
  const deliveryId = claim.results[0]?.delivery_id
  if (typeof deliveryId !== 'string') return Response.json({ letter })
  // Older open tabs have a plain Save review button. Only a deliberate send
  // from the new reader may contact an applicant. Legacy decisions are retryable.
  await deliver(db, deliveryId, attempt, letter, sendEmail ? send : undefined)
  const latest = await read.first<{ version: number }>()
  if (!latest) return error(404, 'No such letter.')
  return Response.json({ letter: latest }, { status: latest.version === version + 1 ? 200 : 409 })
}

