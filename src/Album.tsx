import {
  useRef,
  useEffect,
  useState,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
} from 'react'
import type { bindLivingPost } from './living'
import './album.css'

export type Ink = RefObject<ReturnType<typeof bindLivingPost> | null>
const stories = [
  {
    name: 'Craigievar Castle',
    title: 'Move in',
    text: 'The first night, put something unfinished on the dinner table. A reel of film. A radio in pieces. The page you keep rewriting.',
    tilt: -2,
  },
  {
    name: 'The locomotive',
    title: 'Two visits',
    text: 'Eight of us spend the morning in a workshop. Eight visit a lab. Whoever built the thing opens the door and shows us what broke.',
    tilt: 4,
  },
  {
    name: 'The owl',
    title: 'After dark',
    text: 'A guest joins us for dinner. They bring an idea they’re having second thoughts about. When the plates are clear, we play Impostor.',
    tilt: 2,
  },
  {
    name: 'The voyage',
    title: 'After the week',
    text: 'A dinner every month wherever two of us live. A reunion every year in a different city. Fifteen people who’ll pick up the phone.',
    tilt: -4,
  },
]

interface TrayProps {
  label: string
  selected: number
  choose: (index: number, button: HTMLButtonElement) => void
}
export function Tray({ label, selected, choose }: TrayProps) {
  return (
    <div className="tray" role="group" aria-label={label}>
      {stories.map(({ name, tilt }, n) => (
        <button
          type="button"
          key={name}
          aria-label={name}
          aria-pressed={selected === n}
          style={{ '--tilt': tilt + 'deg' } as CSSProperties}
          onClick={(e) => choose(n, e.currentTarget)}
        >
          <span className="stamp" data-n={n} />
        </button>
      ))}
    </div>
  )
}

interface AlbumProps {
  active: boolean
  ink: Ink
  motion: boolean
  onUseStamp: (index: number) => void
}
export function Album({ active, ink, motion, onUseStamp }: AlbumProps) {
  const [index, setIndex] = useState(0)
  const [turned, setTurned] = useState(false)
  const plate = useRef<HTMLButtonElement>(null)
  const face = useRef<HTMLSpanElement>(null)
  const story = stories[index]
  const label = turned
    ? story.title + '. ' + story.text + ' See the stamp.'
    : story.name + '. Turn the stamp over.'
  const previewDelay = useRef<number | null>(null)
  const touch = useRef<{ id: number; x: number; y: number } | null>(null)
  const swiped = useRef(false)

  useEffect(() => {
    if (!active) {
      setTurned(false)
      previewDelay.current = null
      return
    }
    const target = face.current
    if (!turned && motion) {
      const delay = previewDelay.current ?? (matchMedia('(hover:none)').matches ? 80 : null)
      if (delay !== null) ink.current?.play(target, delay)
    }
    return () => ink.current?.stop(target)
  }, [active, index, turned, ink, motion])

  function flip() {
    previewDelay.current = 420
    setTurned(!turned)
  }
  function move(n: number, byStep: boolean) {
    if (!byStep && n === index) return flip()
    previewDelay.current = turned ? 420 : 80
    if (!byStep) setTurned(false)
    const dx = n - index
    setIndex((n + stories.length) % stories.length)
    if (motion)
      plate.current?.animate(
        [
          {
            opacity: 0.55,
            transform:
              'translateX(' +
              dx * (byStep ? 26 : 8) +
              'px) rotate(' +
              (byStep ? dx * 4 : 3) +
              'deg)',
          },
          { opacity: 1, transform: 'none' },
        ],
        { duration: byStep ? 390 : 340, easing: 'cubic-bezier(.2,.72,.25,1)' },
      )
  }
  // A swipe browses the same side of the next stamp. Leave vertical scrolling
  // and pinch zoom to the browser, and keep a tap (or keyboard click) for flipping.
  function beginSwipe(e: PointerEvent<HTMLButtonElement>) {
    swiped.current = !e.isPrimary
    touch.current = null
    if (e.pointerType !== 'touch' || !e.isPrimary) return
    touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function endSwipe(e: PointerEvent<HTMLButtonElement>) {
    const start = touch.current
    touch.current = null
    if (!start || e.pointerId !== start.id) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    swiped.current = Math.hypot(dx, dy) > 12
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    move(index + (dx < 0 ? 1 : -1), true)
  }

  useEffect(() => {
    if (!active) return
    function browse(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]') || e.altKey || e.metaKey || e.ctrlKey) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        move(index + (e.key === 'ArrowLeft' ? -1 : 1), true)
      }
    }
    window.addEventListener('keydown', browse)
    return () => window.removeEventListener('keydown', browse)
  })

  return (
    <section id="week" aria-label="Inside the week" hidden={!active} tabIndex={-1}>
      <h1>Inside the week</h1>
      <div className="album">
        <button
          className="step prev"
          aria-label="Previous stamp"
          onClick={() => move(index - 1, true)}
        >
          ←
        </button>
        <button
          ref={plate}
          className={turned ? 'plate read' : 'plate'}
          aria-label={label}
          onPointerDown={beginSwipe}
          onPointerUp={endSwipe}
          onPointerCancel={() => {
            swiped.current = true
            touch.current = null
          }}
          onClick={(event) => {
            if (!swiped.current || !event.detail) flip()
          }}
        >
          <span className="turn">
            <span className="stamp" id="big" data-n={index} ref={face} />
            <span className="story stock" data-n={index}>
              <span className="border" />
              <span id="chapter">{story.title}</span>
              <span id="anecdote">{story.text}</span>
            </span>
          </span>
        </button>
        <button className="step next" aria-label="Next stamp" onClick={() => move(index + 1, true)}>
          →
        </button>
      </div>
      <div className="albumNav">
        <button id="flip" onClick={flip}>
          {turned ? 'See the stamp' : 'Turn it over'}
        </button>
        <a id="use" href="#write" onClick={() => onUseStamp(index)}>
          Write with this stamp
        </a>
      </div>
      <Tray label="Stories from the week" selected={index} choose={(n) => move(n, false)} />
      <span className="sr" role="status">
        {label}
      </span>
    </section>
  )
}

// Fly a temporary impression to the sheet while the real stamp changes in place.
export function flyStamp(
  source: HTMLButtonElement,
  target: HTMLSpanElement,
  index: number,
  ink: Ink,
) {
  const start = source.getBoundingClientRect(),
    end = target.getBoundingClientRect()
  ink.current?.stop(target)
  ink.current?.play(source.querySelector('.stamp'))
  if (end.top < 0 || end.bottom > innerHeight) {
    source.animate([{ transform: 'scale(.85)' }, { transform: 'scale(1)' }], 300)
    return
  }
  const paper = target.cloneNode(false) as HTMLSpanElement
  paper.dataset.n = String(index)
  Object.assign(paper.style, {
    position: 'fixed',
    pointerEvents: 'none',
    zIndex: '6',
    top: start.top + 'px',
    left: start.left + 'px',
    width: start.width + 'px',
    transformOrigin: 'center',
  })
  document.body.append(paper)
  target.style.opacity = '0'
  const dx = end.left + end.width / 2 - start.left - start.width / 2,
    dy = end.top + end.height / 2 - start.top - start.height / 2
  const flight = paper.animate(
    [
      { transform: 'translate(0,0)' },
      {
        transform:
          'translate(' + dx * 0.6 + 'px,' + (dy * 0.55 - 55) + 'px) rotate(-13deg) scale(1.2)',
      },
      {
        transform:
          'translate(' +
          dx +
          'px,' +
          dy +
          'px) rotate(6deg) scale(' +
          target.offsetWidth / start.width +
          ')',
      },
    ],
    { duration: 510, easing: 'cubic-bezier(.2,.72,.25,1)' },
  )
  const clear = () => {
    paper.remove()
    target.style.opacity = ''
  }
  flight.onfinish = () => {
    clear()
    ink.current?.play(target)
  }
  return () => {
    flight.onfinish = null
    flight.cancel()
    clear()
  }
}
