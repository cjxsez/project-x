import { useLayoutEffect, useRef, useState } from 'react'
import { ArtDefs, EnvelopeFront, EnvelopeBack, LetterheadCrest, EngravedBorder } from './Stationery'
import { ReviewDesk, SignInMark } from './ReviewDesk'
import { Album } from './Album'
import { Reply, SaveCopy } from './Reply'
import { initialEdition, study, TypeStudy } from './TypeStudy'
import { setupGold } from './gold'
import { bindLivingPost, type LivingPost } from './living'
import { captureDraft, closeEnvelope, openEnvelope, type Draft } from './folds'

const pages = ['home', 'invite', 'week', 'write', 'sealed', 'admin'] as const
type Page = (typeof pages)[number]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

function currentPage(sealed: boolean): Page {
  const page = pages.find((name) => location.hash === '#' + name) ?? 'home'
  if (page === 'admin' && study) return 'home'
  return page === 'sealed' && !sealed ? 'write' : page
}
function Header({ page }: { page: Page }) {
  return (
    <header>
      <a className="brand" href="#home" aria-label="Project X home">
        <svg aria-hidden="true">
          <use href="#keys" />
        </svg>
        <span>Project X</span>
      </a>
      <nav aria-label="Explore Project X">
        <a
          className="inv-link"
          href="#invite"
          aria-current={page === 'invite' ? 'page' : undefined}
        >
          Invitation
        </a>
        <a href="#week" aria-current={page === 'week' ? 'page' : undefined}>
          The week
        </a>
        <a href="#write" aria-current={page === 'write' ? 'page' : undefined}>
          Write back
        </a>
      </nav>
    </header>
  )
}
function Invitation({ active }: { active: boolean }) {
  return (
    <section
      id="invite"
      className="invitation"
      aria-label="The invitation"
      tabIndex={-1}
      hidden={!active}
    >
      <article className="sheet stock">
        <EngravedBorder />
        <LetterheadCrest />
        <h1>Dear stranger,</h1>
        <p>
          We’re bringing sixteen exceptionally curious young people under one roof for a week. Left
          to chance, it might take you years to find each other.
        </p>
        <p>
          Bring something you’ve been working on that you’re still a little nervous to show anyone.
          You’ll have the floor after dinner. We’ll do the dishes.
        </p>
        <p>
          The week is how we meet.{' '}
          <span className="years">The next ten years are what we get out of it.</span>
        </p>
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
      <div className="options">
        <a href="#week">Inside the week</a>
        <a href="#write">Write back</a>
      </div>
    </section>
  )
}
function Sealed({ active }: { active: boolean }) {
  return (
    <section id="sealed" hidden={!active} tabIndex={-1} aria-label="Your sealed letter">
      <div className="scene">
        <EnvelopeBack outgoing />
      </div>
      <h1>Sealed.</h1>
      <p>
        {study
          ? 'This is a preview. Your letter stays in this tab.'
          : 'Your letter has reached Project X.'}
      </p>
      <div className="options">
        <a href="#write">Reopen letter</a>
        <SaveCopy />
      </div>
    </section>
  )
}

export default function App() {
  const [page, setPage] = useState<Page>(() => currentPage(false))
  const [opening, setOpening] = useState(false)
  const [motion, setMotion] = useState(!reduced.matches)
  const [edition, setEdition] = useState(initialEdition)
  const [stamp, setStamp] = useState(0)
  const [draft, setDraft] = useState<Draft | null>(null)
  const sealed = useRef(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const ink = useRef<LivingPost | null>(null)
  const previous = useRef<Page | null>(null)
  const arriving = useRef(false)

  useLayoutEffect(() => {
    const dispose = setupGold(canvas.current!)
    const effects = bindLivingPost(() => !reduced.matches)
    ink.current = effects
    function route() {
      const next = currentPage(sealed.current)
      if (next === 'write' && location.hash === '#sealed') history.replaceState(null, '', '#write')
      if (next !== 'sealed') setDraft(null)
      setOpening(false)
      setPage(next)
    }
    function preference() {
      document.documentElement.classList.toggle('still', reduced.matches)
      setMotion(!reduced.matches)
      if (reduced.matches) effects.reset()
    }
    route()
    preference()
    window.addEventListener('hashchange', route)
    reduced.addEventListener('change', preference)
    return () => {
      window.removeEventListener('hashchange', route)
      reduced.removeEventListener('change', preference)
      effects.dispose()
      dispose()
      ink.current = null
    }
  }, [])

  useLayoutEffect(() => {
    const section = document.getElementById(page)!
    const from = previous.current
    previous.current = page
    window.scrollTo(0, 0)
    if (from) section.focus({ preventScroll: true })
    let animation: Animation | undefined
    if (!reduced.matches && page !== 'sealed') {
      animation =
        arriving.current && page === 'invite'
          ? section.querySelector('.options')?.animate(
              [
                { opacity: 0, transform: 'translateY(9px)' },
                { opacity: 1, transform: 'none' },
              ],
              350,
            )
          : section.animate(
              [
                { opacity: 0.2, transform: 'translateY(16px) scale(.98)' },
                { opacity: 1, transform: 'none' },
              ],
              { duration: from ? 480 : 710, easing: 'cubic-bezier(.2,.72,.25,1)' },
            )
    }
    arriving.current = false
    return () => {
      animation?.cancel()
      ink.current?.reset()
    }
  }, [page])

  useLayoutEffect(() => {
    if (page !== 'home' || !opening) return
    function finish() {
      arriving.current = true
      location.hash = 'invite'
    }
    if (!motion) {
      finish()
      return
    }
    const width = innerWidth,
      height = innerHeight
    function resize() {
      if (width !== innerWidth || Math.abs(height - innerHeight) > 90) finish()
    }
    ink.current?.reset()
    const cleanup = openEnvelope(finish)
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('resize', resize)
      cleanup()
    }
  }, [page, opening, motion])

  useLayoutEffect(() => {
    if (page !== 'sealed' || !draft) return
    const finish = () => setDraft(null)
    if (!motion) {
      finish()
      return
    }
    const cleanup = closeEnvelope(draft, finish)
    window.addEventListener('resize', finish)
    return () => {
      window.removeEventListener('resize', finish)
      cleanup()
    }
  }, [page, draft, motion])

  function seal() {
    ink.current?.reset()
    sealed.current = true
    if (motion) setDraft(captureDraft())
    location.hash = 'sealed'
  }
  function edit() {
    sealed.current = false
  }
  function select(n: number) {
    if (sealed.current && !study) return
    edit()
    setStamp(n)
  }

  return (
    <>
      <canvas id="dust" ref={canvas} aria-hidden="true" />
      <ArtDefs />
      <div id="frame">
        <Header page={page} />
        <main id="main">
          <section
            id="home"
            aria-label="Project X invitation"
            tabIndex={-1}
            hidden={page !== 'home'}
          >
            <button
              id="open"
              aria-label="Open the letter"
              onClick={async () => {
                await document.fonts.ready
                if (currentPage(false) === 'home') setOpening(true)
              }}
            >
              <span className="stage">
                <span className="scene">
                  <span className="turn">
                    <EnvelopeFront />
                    <EnvelopeBack />
                  </span>
                </span>
              </span>
              <span className="openline">Open the letter</span>
            </button>
          </section>
          <Invitation active={page === 'invite'} />
          <Album active={page === 'week'} motion={motion} ink={ink} onUseStamp={select} />
          <Reply
            active={page === 'write'}
            motion={motion}
            ink={ink}
            stamp={stamp}
            onStamp={select}
            onEdit={edit}
            onSeal={seal}
            edition={edition}
          />
          <Sealed active={page === 'sealed'} />
          {page === 'admin' && (
            <section id="admin" tabIndex={-1} aria-label="Reviewer mailbox">
              <ReviewDesk />
            </section>
          )}
        </main>
        {!study && page !== 'admin' && !opening && !draft && <SignInMark />}
      </div>
      {study && (
        <TypeStudy edition={edition} onChange={setEdition} busy={opening || draft !== null} />
      )}
    </>
  )
}
