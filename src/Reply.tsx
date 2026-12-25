import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Tray, flyStamp, type Ink } from './Album'
import { EngravedBorder, LetterheadCrest } from './Stationery'
import { downloadLetter } from './download'
import { study } from './TypeStudy'
import './reply.css'

export function SaveCopy() {
  const [label, setLabel] = useState('Download a copy')
  useEffect(() => {
    if (label !== 'Copy ready' && label !== 'Try again') return
    const timer = window.setTimeout(() => setLabel('Download a copy'), 1900)
    return () => clearTimeout(timer)
  }, [label])
  async function save() {
    setLabel('Preparing…')
    try {
      await downloadLetter()
      setLabel('Copy ready')
    } catch {
      setLabel('Try again')
    }
  }
  return (
    <button
      type="button"
      className="save"
      aria-live="polite"
      onClick={save}
      disabled={label === 'Preparing…'}
    >
      {label}
    </button>
  )
}

function fit(field: HTMLTextAreaElement) {
  // A long answer can scroll inside the writing area on a phone. Collapsing
  // it on each keystroke would reset its scroll position under the caret.
  if (field.scrollHeight <= field.clientHeight) field.style.height = '0'
  field.style.height = field.scrollHeight + 'px'
}

function letterContents(form: HTMLFormElement, stamp: number) {
  const read = (id: string) =>
    form.querySelector<HTMLInputElement | HTMLTextAreaElement>('#' + id)!.value.trim()
  return {
    name: read('name'),
    email: read('email'),
    made: read('made'),
    risk: read('risk'),
    ps: read('ps'),
    hometown: read('hometown'),
    school: read('school'),
    friendsSocial: read('friends-social'),
    stamp,
  }
}

const unconfirmed = 'We couldn’t confirm delivery. Your letter is still here. Please try again.'

async function deliver(body: string): Promise<string | null> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 20000)
  try {
    const response = await fetch('/api/write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal: controller.signal,
      mode: 'same-origin',
      redirect: 'error',
      cache: 'no-store',
    })
    if (response.status === 429) return 'Please wait a few minutes before sending again.'
    if (response.status === 400 || response.status === 422)
      return 'Check your answers, signature and email, then try again.'
    if (!response.ok || (await response.json())?.ok !== true) return unconfirmed
    return null
  } catch {
    return unconfirmed
  } finally {
    window.clearTimeout(timeout)
  }
}

interface Props {
  active: boolean
  motion: boolean
  ink: Ink
  stamp: number
  onStamp: (index: number) => void
  onEdit: () => void
  onSeal: () => void
  edition: string
}
export function Reply({ active, motion, ink, stamp, onStamp, onEdit, onSeal, edition }: Props) {
  const form = useRef<HTMLFormElement>(null)
  const target = useRef<HTMLSpanElement>(null)
  const flight = useRef<(() => void) | undefined>(undefined)
  const attempt = useRef<{ contents: string; id: string } | null>(null)
  const locked = useRef(false)
  const [fixedStamp, setFixedStamp] = useState<number | null>(null)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const readOnly = fixedStamp !== null
  const pending = readOnly && !sent
  useLayoutEffect(() => {
    if (!active) return
    let width = window.innerWidth
    function reflow() {
      form.current?.querySelectorAll('textarea').forEach(fit)
    }
    function onResize() {
      // On phones the writing lines depend on width alone. Opening the
      // keyboard or hiding the address bar shouldn't remeasure the letter.
      if (width === window.innerWidth && width < 850) return
      width = window.innerWidth
      reflow()
    }
    reflow()
    document.fonts.addEventListener('loadingdone', reflow)
    window.addEventListener('resize', onResize)
    return () => {
      document.fonts.removeEventListener('loadingdone', reflow)
      window.removeEventListener('resize', onResize)
      flight.current?.()
    }
  }, [active, edition, motion])

  function choose(i: number, source: HTMLButtonElement) {
    if (locked.current) return
    flight.current?.()
    if (motion && target.current) flight.current = flyStamp(source, target.current, i, ink)
    onStamp(i)
  }

  async function send(sheet: HTMLFormElement) {
    if (locked.current || !active) return
    if (study) {
      onSeal()
      return
    }

    const letter = letterContents(sheet, stamp)
    const contents = JSON.stringify(letter)
    // A lost acknowledgement may mean the letter already reached D1. Reuse
    // its original identifier for retries, even after an offline timeout.
    if (attempt.current?.contents !== contents)
      attempt.current = { contents, id: crypto.randomUUID() }
    locked.current = true
    setFixedStamp(stamp)
    setError('')
    const problem = await deliver(JSON.stringify({ ...letter, id: attempt.current.id }))
    if (problem) {
      locked.current = false
      setFixedStamp(null)
      setError(problem)
      return
    }
    attempt.current = null
    setSent(true)
    // The writer may have left this section while the server was responding.
    if (sheet.isConnected && location.hash === '#write' && !sheet.closest('[hidden]')) onSeal()
  }

  return (
    <section id="write" aria-label="Write to Project X" tabIndex={-1} hidden={!active}>
      <h1 className="sr">Write to Project X</h1>
      <form
        id="reply"
        ref={form}
        method="post"
        autoComplete="off"
        aria-busy={pending}
        onSubmit={(event) => {
          event.preventDefault()
          void send(event.currentTarget)
        }}
        onKeyDown={(event) => {
          // Keep the keyboard's Next key from sealing a letter while the
          // writer is still entering their address or choosing postage.
          if (
            event.key !== 'Enter' ||
            event.nativeEvent.isComposing ||
            !(event.target instanceof HTMLInputElement) ||
            !matchMedia('(pointer: coarse)').matches
          )
            return
          event.preventDefault()
          const next = event.target.id === 'name' && !study ? '#email' : '#ps'
          event.currentTarget.querySelector<HTMLElement>(next)?.focus()
        }}
        onInput={(event) => {
          if (locked.current) return
          setError('')
          const field = event.target
          if (field instanceof HTMLTextAreaElement) {
            fit(field)
            field.setCustomValidity(
              field.required && !field.value.trim() ? 'Please add a few words.' : '',
            )
          }
          onEdit()
        }}
      >
        <article className="stock sheet">
          <EngravedBorder />
          <div className="letterhead">
            <LetterheadCrest />
            <div className="postage">
              <span className="stamp" data-n={fixedStamp ?? stamp} ref={target} />
            </div>
          </div>
          <div className="salute">Dear Project X,</div>
          <label>
            What’s the hardest thing you’ve made that no one asked you to make?
            <textarea id="made" rows={2} maxLength={1800} readOnly={readOnly} required />
          </label>
          <label>
            What’s a risk you talked a friend into taking with you? How did it turn out?
            <textarea id="risk" rows={2} maxLength={1800} readOnly={readOnly} required />
          </label>
          {!study && (
            <>
              <label>
                Where are you from? City and state or country is plenty; please don’t include a
                street address. <em>(optional)</em>
                <textarea id="hometown" rows={2} maxLength={120} readOnly={readOnly} />
              </label>
              <label>
                What school are you attending? <em>(optional)</em>
                <textarea id="school" rows={2} maxLength={180} readOnly={readOnly} />
              </label>
              <label>
                Which social media do your friends use? If a friend referred you, you can share
                their public handle or profile link, with their permission. <em>(optional)</em>
                <textarea id="friends-social" rows={2} maxLength={800} readOnly={readOnly} />
              </label>
            </>
          )}
          <label className="signature">
            Yours,{' '}
            <input
              required
              readOnly={readOnly}
              id="name"
              aria-label="Your signature"
              type="text"
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="next"
              placeholder="Sign your name"
              maxLength={56}
              pattern=".*\S.*"
            />
          </label>
          {!study && (
            <label className="return-address">
              Email
              <input
                type="email"
                id="email"
                autoComplete="email"
                autoCapitalize="none"
                enterKeyHint="next"
                spellCheck={false}
                placeholder="Where can we write back?"
                maxLength={254}
                pattern=".+@.+\..+"
                readOnly={readOnly}
                required
              />
            </label>
          )}
          <label>
            P.S. Who would you give the next seat to? What have you seen them do that we’d never
            find online? <em>(optional)</em>
            <textarea id="ps" rows={2} maxLength={900} readOnly={readOnly} />
          </label>
        </article>
        <aside>
          {sent ? (
            <h2 role="status">Letter received.</h2>
          ) : (
            <>
              <h2>Choose a stamp</h2>
              <div className="postage-options" inert={pending}>
                <Tray label="Postage" selected={fixedStamp ?? stamp} choose={choose} />
              </div>
              <p className="delivery-note" id="delivery-note">
                {study
                  ? 'This is a preview. Your letter stays in this tab.'
                  : 'Only the Project X reviewers will read your letter.'}
              </p>
              <button
                className="seal"
                type="submit"
                disabled={pending}
                aria-describedby="delivery-note"
              >
                <img src="media/seal.webp" alt="" />
                {pending ? 'Sending…' : study ? 'Seal letter' : 'Seal and send'}
              </button>
              {error && (
                <p className="delivery-error" role="alert">
                  {error}
                </p>
              )}
            </>
          )}
          <SaveCopy />
        </aside>
      </form>
    </section>
  )
}
