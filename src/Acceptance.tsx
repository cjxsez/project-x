import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArtDefs, EnvelopeFront, EnvelopeBack, EngravedBorder, LetterheadCrest } from './Stationery'
import { openEnvelope } from './folds'
import { setupGold } from './gold'
import { bindLivingPost, type LivingPost } from './living'
import './acceptance.css'

export interface AcceptanceLetter {
  name: string
  stamp: number
  message: string
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)')

function Stationery({ children }: { children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => setupGold(canvas.current!), [])
  return (
    <>
      <canvas id="dust" ref={canvas} aria-hidden="true" />
      <ArtDefs />
      <div id="frame" className="correspondence">
        <header>
          <div className="brand">
            <svg aria-hidden="true">
              <use href="#keys" />
            </svg>
            <span>Project X</span>
          </div>
        </header>
        <main id="main">{children}</main>
      </div>
    </>
  )
}

// Fit the actual handwriting between the postmark and the engraved flourish.
// Long names can take a second line before the lettering gets any smaller.
function fitRecipient(front: HTMLElement) {
  const title = front.querySelector<HTMLElement>('.title')!
  if (!front.clientWidth) return
  const width = front.clientWidth
  const height = front.clientHeight * 0.33
  const size = (px: number) => {
    title.style.fontSize = px + 'px'
  }
  title.style.whiteSpace = 'nowrap'
  size(width * 0.162)
  // A centered overflowing name extends to *both* sides of its box, so
  // scrollWidth alone misses some of the overhang on the left.
  const written = title.querySelector('bdi')!.offsetWidth
  if (written <= title.clientWidth) return
  const oneLine = ((width * 0.162 * title.clientWidth) / written) * 0.98
  if (oneLine >= width * 0.09) {
    size(oneLine)
    return
  }
  title.style.whiteSpace = 'normal'
  let low = width * 0.013,
    high = height / 2.38
  for (let i = 0; i < 8; i++) {
    const test = (low + high) / 2
    size(test)
    if (title.offsetHeight <= height && title.scrollWidth <= title.clientWidth) low = test
    else high = test
  }
  size(low)
}

function Letter({ name, message }: { name: string; message: string }) {
  return (
    <article className="sheet stock">
      <EngravedBorder />
      <LetterheadCrest />
      <h1 className={name.length > 22 ? 'long-salutation' : undefined}>
        Dear <bdi>{name}</bdi>,
      </h1>
      <p>You’ve been accepted to Project X. One of the sixteen seats at our table is yours.</p>
      {message.trim() && (
        <p className="personal-line" dir="auto">
          {message.trim()}
        </p>
      )}
      <p>
        Bring something you’re still a little nervous to show anyone. After our first dinner, we’ll
        clear the plates and make room for it.
      </p>
      <p>We’re glad you wrote back.</p>
      <div className="signed">
        Yours,{' '}
        <span>
          Project X
          <svg viewBox="0 0 600 64" aria-hidden="true" fill="none" stroke="currentColor">
            <use href="#flourish" />
          </svg>
        </span>
      </div>
    </article>
  )
}

// The reviewer preview renders this same view with local data in a separate tab.
export function AcceptanceExperience({ name, stamp, message }: AcceptanceLetter) {
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'open'>('sealed')
  const envelope = useRef<HTMLButtonElement>(null)
  const letter = useRef<HTMLElement>(null)
  const ink = useRef<LivingPost | null>(null)
  const isOpen = phase === 'open'

  useLayoutEffect(() => {
    const front = envelope.current!.querySelector<HTMLElement>('.front')!
    const resize = () => fitRecipient(front)
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(front)
    document.fonts.addEventListener('loadingdone', resize)
    const effects = bindLivingPost(() => !reduced.matches)
    ink.current = effects
    const preference = () => {
      document.documentElement.classList.toggle('still', reduced.matches)
      if (reduced.matches) effects.reset()
    }
    preference()
    reduced.addEventListener('change', preference)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', resize)
      reduced.removeEventListener('change', preference)
      effects.dispose()
      ink.current = null
    }
  }, [name, stamp])

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    if (phase === 'sealed') {
      ink.current?.play(envelope.current!.querySelector('#big'), 450)
      return
    }
    ink.current?.reset()
    if (phase === 'open') {
      letter.current!.focus({ preventScroll: true })
      if (!reduced.matches)
        letter.current!.querySelector('.options')?.animate([{ opacity: 0 }, { opacity: 1 }], 350)
      return
    }
    const finish = () => setPhase('open')
    if (reduced.matches) {
      finish()
      return
    }
    const width = innerWidth,
      height = innerHeight
    const resize = () => {
      if (width !== innerWidth || Math.abs(height - innerHeight) > 90) finish()
    }
    const cleanup = openEnvelope(finish)
    window.addEventListener('resize', resize)
    reduced.addEventListener('change', finish)
    return () => {
      window.removeEventListener('resize', resize)
      reduced.removeEventListener('change', finish)
      cleanup()
    }
  }, [phase])

  async function open() {
    if (phase !== 'sealed') return
    await document.fonts.ready
    if (!envelope.current) return
    fitRecipient(envelope.current.querySelector<HTMLElement>('.front')!)
    setPhase('opening')
  }

  return (
    <Stationery>
      <section id="home" aria-label="A letter from Project X" hidden={isOpen}>
        <button
          id="open"
          ref={envelope}
          aria-label={'Open the letter for ' + name}
          aria-disabled={phase === 'opening'}
          onClick={open}
        >
          <span className="stage">
            <span className="scene">
              <span className="turn">
                <EnvelopeFront recipient={name} stamp={stamp} />
                <EnvelopeBack />
              </span>
            </span>
          </span>
          <span className="openline">Open the letter</span>
        </button>
      </section>
      <section
        id="invite"
        className="invitation"
        ref={letter}
        tabIndex={-1}
        aria-label="Your acceptance letter"
        hidden={!isOpen}
      >
        <Letter name={name} message={message} />
        <div className="options">
          <button onClick={() => setPhase('opening')}>Open again</button>
        </div>
      </section>
    </Stationery>
  )
}

type Result = AcceptanceLetter | 'loading' | 'unavailable' | 'retry'

function Delivery({ token }: { token: string }) {
  const [result, setResult] = useState<Result>('loading')
  const [attempt, setAttempt] = useState(0)
  function retry() {
    setResult('loading')
    setAttempt((n) => n + 1)
  }
  useEffect(() => {
    if (!/^[\w-]{43}$/.test(token)) {
      setResult('unavailable')
      return
    }
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
    async function receive() {
      try {
        const response = await fetch('/api/acceptance', {
          method: 'POST',
          mode: 'same-origin',
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
          signal,
        })
        if (controller.signal.aborted) return
        if ([400, 403, 404, 410].includes(response.status)) {
          setResult('unavailable')
          return
        }
        if (!response.ok) throw new Error()
        const letter: AcceptanceLetter = await response.json()
        if (
          typeof letter.name !== 'string' ||
          !letter.name.trim() ||
          typeof letter.message !== 'string' ||
          ![0, 1, 2, 3].includes(letter.stamp)
        )
          throw new Error()
        if (!controller.signal.aborted) setResult(letter)
      } catch {
        if (!controller.signal.aborted) setResult('retry')
      }
    }
    void receive()
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) retry()
    }
    window.addEventListener('pageshow', restored)
    return () => {
      controller.abort()
      window.removeEventListener('pageshow', restored)
    }
  }, [token, attempt])
  if (typeof result === 'object') return <AcceptanceExperience {...result} />
  return (
    <Stationery>
      <section className="delivery-status" aria-live="polite">
        {result === 'loading' ? (
          <p>Finding your letter…</p>
        ) : (
          <article className="sheet stock">
            <EngravedBorder />
            <LetterheadCrest />
            {result === 'unavailable' ? (
              <p>This link is no longer valid. Please open the latest email from Project X.</p>
            ) : (
              <>
                <p>We couldn’t reach the mailbox.</p>
                <button onClick={retry}>Try again</button>
              </>
            )}
          </article>
        )}
      </section>
    </Stationery>
  )
}

function currentToken() {
  return location.hash.match(/^#accept=([\w-]{43})$/)?.[1] ?? ''
}

export default function Acceptance() {
  const [token, setToken] = useState(currentToken)
  useEffect(() => {
    const change = () => setToken(currentToken())
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  return <Delivery token={token} key={token} />
}
