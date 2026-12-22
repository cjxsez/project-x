import type { D1Database } from '@cloudflare/workers-types'
import { digest } from './auth.ts'

export type SendAcceptance = (mail: {
  id: string
  email: string
  name: string
  token: string
}) => Promise<'sent' | 'failed' | 'unavailable'>

export const acceptanceSchema = [
  `CREATE TABLE IF NOT EXISTS acceptances (
    letter_id TEXT PRIMARY KEY NOT NULL REFERENCES letters(id) ON DELETE CASCADE,
    delivery_id TEXT NOT NULL UNIQUE,
    message TEXT NOT NULL,
    token_hash TEXT UNIQUE,
    delivery TEXT NOT NULL DEFAULT 'pending' CHECK(delivery IN ('pending','failed','unavailable','sent')),
    attempt_id TEXT,
    lease_until INTEGER NOT NULL DEFAULT 0
  )`,
  'CREATE TABLE IF NOT EXISTS mailbox_config (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)',
  "INSERT OR IGNORE INTO mailbox_config (key,value) VALUES ('acceptance_key',lower(hex(randomblob(32))))",
]

// This runs in the same D1 batch as the decision. A retry reserves the existing
// delivery, keeping its original delivery ID, message and link.
export function changeAcceptance(
  db: D1Database,
  id: string,
  version: number,
  accepted: boolean,
  message: string,
  retry: boolean,
  attempt: string,
) {
  if (!accepted)
    return db
      .prepare(
        `DELETE FROM acceptances
    WHERE letter_id = ?1 AND EXISTS (SELECT 1 FROM letters WHERE id = ?1 AND version = ?2)`,
      )
      .bind(id, version)

  return db
    .prepare(
      `
    INSERT INTO acceptances (letter_id,delivery_id,message,attempt_id,lease_until)
    SELECT id, ?3, ?4, ?5, unixepoch()+60 FROM letters
    WHERE id = ?1 AND version = ?2 AND (status = 'accepted') = ?6
    ON CONFLICT(letter_id) DO UPDATE SET
      delivery='pending', attempt_id=excluded.attempt_id, lease_until=excluded.lease_until
    WHERE delivery <> 'sent' AND lease_until <= unixepoch()
    RETURNING delivery_id
  `,
    )
    .bind(id, version, crypto.randomUUID(), message, attempt, Number(retry))
}

// The same acceptance can be retried after a timeout without storing a readable
// link. A later re-acceptance has a fresh delivery ID and a completely new link.
async function tokenFor(db: D1Database, id: string) {
  const row = await db
    .prepare("SELECT value FROM mailbox_config WHERE key='acceptance_key'")
    .first<{ value: string }>()
  if (!row) throw new Error('Missing acceptance configuration')
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(row.value),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const bytes = await crypto.subtle.sign('HMAC', key, encoder.encode(id))
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

export async function deliver(
  db: D1Database,
  id: string,
  attempt: string,
  recipient: { name: string; email: string },
  send?: SendAcceptance,
) {
  let delivery: Awaited<ReturnType<SendAcceptance>> = 'unavailable'
  if (send) {
    try {
      const token = await tokenFor(db, id)
      const active = await db
        .prepare(
          `UPDATE acceptances SET token_hash=?1
        WHERE delivery_id=?2 AND attempt_id=?3 AND lease_until>unixepoch() RETURNING delivery_id`,
        )
        .bind(await digest(token), id, attempt)
        .first()
      if (!active) return
      delivery = await send({ id, name: recipient.name, email: recipient.email, token })
    } catch {
      // An ambiguous mail response may have reached the provider. A manual
      // retry must reuse this delivery ID, and no provider data may leak.
      delivery = 'failed'
    }
  }
  // A late provider callback cannot restore revoked access or overwrite a new lease.
  await db
    .prepare(
      `UPDATE acceptances SET delivery=?1,attempt_id=NULL,lease_until=0
    WHERE delivery_id=?2 AND attempt_id=?3`,
    )
    .bind(delivery, id, attempt)
    .run()
}

export async function readAcceptance(db: D1Database, request: Request): Promise<Response> {
  const unavailable = () => Response.json({ ok: false }, { status: 404 })
  const data = (await request.json().catch(() => null)) as { token?: unknown } | null
  if (typeof data?.token !== 'string' || !/^[a-zA-Z0-9_-]{43}$/.test(data.token))
    return unavailable()
  // Deliberately exclude the submitted answers, email, IDs, and all notes.
  const letter = await db
    .prepare(
      `SELECT l.name, l.stamp, a.message FROM acceptances a
    JOIN letters l ON l.id=a.letter_id WHERE a.token_hash=?1 AND l.status='accepted' AND a.delivery='sent'`,
    )
    .bind(await digest(data.token))
    .first()
  return letter ? Response.json(letter) : unavailable()
}
