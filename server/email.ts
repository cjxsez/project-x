import { site } from './auth.ts'
import type { SendAcceptance } from './acceptances.ts'

export interface MailEnv {
  CF_EMAIL_TOKEN?: string
  CF_EMAIL_ACCOUNT_ID?: string
}

// Only expose readiness to reviewers. Credentials never leave the server.
export function mailConfigured(env: MailEnv) {
  return Boolean(
    env.CF_EMAIL_TOKEN?.trim() && /^[a-f0-9]{32}$/i.test(env.CF_EMAIL_ACCOUNT_ID?.trim() ?? ''),
  )
}

type Outcome = {
  delivered?: string[]
  queued?: string[]
  suppressed_recipients?: string[]
  permanent_bounces?: string[]
}

function envelope(token: string) {
  // Only the link travels by email. Keep the letter behind it, including the personal note.
  const link = site + '/letter/#accept=' + token
  const invitation = 'We read your letter and wrote one back. It’s sealed and addressed to you.'
  const privacy = 'Keep this link private. Anyone who has it can open your letter.'
  return {
    subject: 'A letter from Project X',
    text: `${invitation}\n\nOpen your letter\n${link}\n\nYours,\nProject X\n\n${privacy}`,
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#f9f6ee;color:#17263b">
      <div style="max-width:460px;margin:30px auto;padding:34px 28px;border:1px solid #cdb998;font:19px/1.5 Georgia,serif">
      <p style="margin:0 0 28px;color:#702e22;font-size:15px;letter-spacing:3px">PROJECT X</p>
      <p>${invitation}</p>
      <p style="margin:30px 0"><a href="${link}" style="color:#fff8e6;background:#702e22;padding:12px 18px;display:inline-block;text-decoration:none">Open your letter</a></p>
      <p style="font-style:italic">Yours,<br>Project X</p>
      <p style="border-top:1px solid #cdb998;padding-top:16px;margin:32px 0 0;font-size:14px">${privacy}</p>
      </div></body></html>`,
  }
}

export async function sendAcceptance(
  env: MailEnv,
  { email, token }: Parameters<SendAcceptance>[0],
): ReturnType<SendAcceptance> {
  const account = env.CF_EMAIL_ACCOUNT_ID?.trim()
  const key = env.CF_EMAIL_TOKEN?.trim()
  if (!mailConfigured(env)) return 'unavailable'
  if (!/^[\w-]{43}$/.test(token)) return 'failed'
  const result = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/email/sending/send`,
    {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({
        from: { address: 'letters@risingfounder.net', name: 'Project X' },
        to: [email],
        ...envelope(token),
      }),
    },
  )
  if (!result.ok) return 'failed'
  const data = (await result.json()) as Outcome & { success?: boolean; result?: Outcome }
  const outcome = data.result ?? data
  const includes = (addresses?: string[]) =>
    addresses?.some((a) => a.toLowerCase() === email.toLowerCase())
  if (
    data.success === false ||
    includes(outcome.permanent_bounces) ||
    includes(outcome.suppressed_recipients)
  )
    return 'failed'
  return includes(outcome.delivered) || includes(outcome.queued) ? 'sent' : 'failed'
}
