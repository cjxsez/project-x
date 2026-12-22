import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Tray, flyStamp, type Ink } from './Album'
import { EngravedBorder, LetterheadCrest } from './Stationery'
import { downloadLetter } from './download'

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
  field.style.height = '0'
  field.style.height = field.scrollHeight + 'px'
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
  useLayoutEffect(() => {
    if (!active) return
    function reflow() {
      form.current?.querySelectorAll('textarea').forEach(fit)
    }
    reflow()
    document.fonts.addEventListener('loadingdone', reflow)
    window.addEventListener('resize', reflow)
    return () => {
      document.fonts.removeEventListener('loadingdone', reflow)
      window.removeEventListener('resize', reflow)
      flight.current?.()
    }
  }, [active, edition, motion])

  function choose(i: number, source: HTMLButtonElement) {
    flight.current?.()
    if (motion && target.current) flight.current = flyStamp(source, target.current, i, ink)
    onStamp(i)
  }

  return (
    <section id="write" aria-label="Write to Project X" tabIndex={-1} hidden={!active}>
      <h1 className="sr">Write to Project X</h1>
      <form
        id="reply"
        ref={form}
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault()
          onSeal()
        }}
        onInput={(event) => {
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
              <span className="stamp" data-n={stamp} ref={target} />
            </div>
          </div>
          <div className="salute">Dear Project X,</div>
          <label>
            What’s the hardest thing you’ve made that no one asked you to make?
            <textarea id="made" rows={2} maxLength={1800} required />
          </label>
          <label>
            What’s a risk you talked a friend into taking with you? How did it turn out?
            <textarea id="risk" rows={2} maxLength={1800} required />
          </label>
          <label className="signature">
            Yours,{' '}
            <input
              required
              id="name"
              aria-label="Your signature"
              type="text"
              placeholder="Sign your name"
              maxLength={56}
              pattern=".*\S.*"
            />
          </label>
          <label>
            P.S. Who would you give the next seat to? What have you seen them do that we’d never
            find online? <em>(optional)</em>
            <textarea id="ps" rows={2} maxLength={900} />
          </label>
        </article>
        <aside>
          <h2>Choose a stamp</h2>
          <Tray label="Postage" selected={stamp} choose={choose} />
          <button className="seal" type="submit">
            <img src="media/seal.webp" alt="" />
            Seal letter
          </button>
          <SaveCopy />
        </aside>
      </form>
    </section>
  )
}
