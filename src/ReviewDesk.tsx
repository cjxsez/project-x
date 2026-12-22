import { useEffect, useRef, useState } from 'react'
import { EngravedBorder, LetterheadCrest } from './Stationery'
import Mailbox from './Mailbox'
import './review.css'

export function SignInMark() {
  return (
    <a
      className="sign-in-mark"
      aria-label="Reviewer sign in"
      title="Reviewer sign in"
      href="#admin"
    >
      <span aria-hidden="true">&amp;</span>
    </a>
  )
}

type Session = { mailReady: boolean; reviewer: string; expires: number }
const notices: Record<string, string> = {
  denied: 'This GitHub account doesn’t have a key to the mailbox.',
  cancelled: 'Sign-in was cancelled or expired. Please try again.',
  unavailable: 'Sign-in is temporarily unavailable. Please try again later.',
  failed: 'GitHub couldn’t confirm your sign-in. Please try again.',
}

export function ReviewDesk() {
  const [session, setSession] = useState<Session | null>(null)
  const [checking, setChecking] = useState(true)
  const [message, setMessage] = useState(() => {
    const key = new URLSearchParams(location.search).get('signin') ?? ''
    return Object.hasOwn(notices, key) ? notices[key] : ''
  })
  const [offline, setOffline] = useState(false)
  const channel = useRef<BroadcastChannel | null>(null)
  const [attempt, setAttempt] = useState(0)

  function expire() {
    setSession(null)
    setMessage('Please sign in again to read your mail.')
  }

  useEffect(() => {
    if (location.search.includes('signin='))
      history.replaceState(null, '', location.pathname + '#admin')
    const bus = 'BroadcastChannel' in window ? new BroadcastChannel('project-x-mail') : null
    channel.current = bus
    if (bus) bus.onmessage = expire
    const controller = new AbortController()
    let latest = 0
    async function check() {
      const n = ++latest
      try {
        const result = await fetch('/api/auth/session', {
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        })
        if (result.status === 401 || result.status === 403) {
          if (!controller.signal.aborted && n === latest) {
            setSession(null)
            setOffline(false)
          }
          return
        }
        if (!result.ok) throw new Error()
        const current: Session = await result.json()
        if (!current.reviewer || !Number.isFinite(current.expires)) throw new Error()
        if (!controller.signal.aborted && n === latest) {
          setSession(current)
          setOffline(false)
        }
      } catch {
        if (!controller.signal.aborted && n === latest) {
          setSession(null)
          setOffline(true)
        }
      } finally {
        if (!controller.signal.aborted && n === latest) setChecking(false)
      }
    }
    const resume = () => {
      if (!document.hidden) void check()
    }
    const hide = () => {
      latest++
      setSession(null)
      setChecking(true)
    }
    void check()
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', resume)
    return () => {
      controller.abort()
      bus?.close()
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', resume)
    }
  }, [attempt])

  useEffect(() => {
    if (!session) return
    const timeout = window.setTimeout(expire, Math.max(0, session.expires - Date.now()))
    return () => window.clearTimeout(timeout)
  }, [session])

  async function logout() {
    setSession(null)
    setChecking(true)
    try {
      const result = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(12000),
      })
      if (result.status !== 204) throw new Error()
      channel.current?.postMessage('logout')
      setMessage('Signed out.')
    } catch {
      setMessage('Sign-out couldn’t be confirmed. Reconnect and try again.')
      setOffline(true)
    } finally {
      setChecking(false)
    }
  }

  if (session)
    return (
      <Mailbox
        key={session.reviewer}
        mailReady={session.mailReady}
        reviewer={'@' + session.reviewer}
        onLogout={logout}
        onExpire={expire}
      />
    )

  return (
    <>
      <article className="keycard sheet stock">
        <EngravedBorder />
        <LetterheadCrest />
        <h1>The mailbox</h1>
        <p role="status">
          {checking
            ? 'Checking your key…'
            : offline
              ? message.startsWith('Sign-out')
                ? message
                : 'The mailbox is unavailable. Please try again.'
              : message || 'For Project X reviewers only.'}
        </p>
        {!checking &&
          (offline ? (
            <button
              onClick={() => {
                setChecking(true)
                setAttempt((n) => n + 1)
              }}
            >
              Try again
            </button>
          ) : (
            <a href="/api/auth/login">Sign in with GitHub</a>
          ))}
      </article>
      <div className="options">
        <a href="#home">Back to the invitation</a>
      </div>
    </>
  )
}
