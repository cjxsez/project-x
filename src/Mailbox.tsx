import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { EngravedBorder, EnvelopeBack, LetterheadCrest } from './Stationery'
import './mailbox.css'

const pageSize = 50
const labels = {
  unreviewed: 'Unreviewed',
  shortlisted: 'Shortlisted',
  accepted: 'Accepted',
  waitlisted: 'Waitlisted',
  declined: 'Declined',
}
type Status = keyof typeof labels
interface Letter {
  id: string
  name: string
  email: string
  made: string
  risk: string
  ps: string
  stamp: number
  createdAt: string
  status: Status
  note: string
  version: number
}
type Results = { letters: Letter[]; total: number }
type Props = { reviewer: string; onLogout: () => void; onExpire: () => void }
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

function letterCount({ letters, total }: Results, offset: number) {
  if (!total) return ''
  if (total <= pageSize) return total === 1 ? '1 letter' : total + ' letters'
  return offset + 1 + '–' + (offset + letters.length) + ' of ' + total + ' letters'
}

function Choices() {
  return Object.entries(labels).map(([value, name]) => (
    <option key={value} value={value}>
      {name}
    </option>
  ))
}

function LetterPaper({ letter }: { letter: Letter }) {
  return (
    <article className="stock sheet" aria-label={'Letter from ' + letter.name}>
      <EngravedBorder />
      <div className="letterhead">
        <LetterheadCrest />
        <div className="postage" aria-hidden="true">
          <span className="stamp" data-n={letter.stamp} />
        </div>
      </div>
      <p className="salute">Dear Project X,</p>
      <p>What’s the hardest thing you’ve made that no one asked you to make?</p>
      <p className="mb-answer" dir="auto">
        {letter.made}
      </p>
      <p>What’s a risk you talked a friend into taking with you? How did it turn out?</p>
      <p className="mb-answer" dir="auto">
        {letter.risk}
      </p>
      <p className="mb-signature">
        Yours, <bdi>{letter.name}</bdi>
      </p>
      {letter.ps && (
        <>
          <p>
            P.S. Who would you give the next seat to? What have you seen them do that we’d never
            find online?
          </p>
          <p className="mb-answer" dir="auto">
            {letter.ps}
          </p>
        </>
      )}
    </article>
  )
}

interface ReaderProps {
  letter: Letter
  onUpdate: (letter: Letter) => void
  onExpire: () => void
  onClose: () => void
}
function Reader({ letter, onUpdate, onExpire, onClose }: ReaderProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [status, setStatus] = useState(letter.status)
  const [note, setNote] = useState(letter.note)
  const [conflict, setConflict] = useState<Letter | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const dirty = status !== letter.status || note !== letter.note
  const request = useRef<AbortController | null>(null)
  const review = useRef<HTMLSelectElement>(null)

  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => {
      request.current?.abort()
      element.close()
    }
  }, [])

  function close() {
    if (saving) return
    if (dirty && !window.confirm('Discard your unsaved changes to this review?')) return
    onClose()
  }

  // Keep both versions visible until the reviewer decides how to reconcile them.
  // If only the note changed here, keep the other reviewer's updated status.
  function resolve(latest: Letter, keepEdits: boolean) {
    if (!keepEdits || letter.status === status) setStatus(latest.status)
    if (!keepEdits || letter.note === note) setNote(latest.note)
    onUpdate(latest)
    setConflict(null)
    review.current?.focus()
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!dirty || conflict || request.current) return
    const controller = new AbortController()
    request.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 20000)
    setSaving(true)
    setSaved(false)
    setError('')
    try {
      const res = await fetch('/api/letters/' + encodeURIComponent(letter.id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, note, version: letter.version }),
        cache: 'no-store',
        signal: controller.signal,
      })
      if (res.status === 401 || res.status === 403) return onExpire()
      if (res.status === 404) return setError('This letter is no longer in the mailbox.')
      if (!res.ok && res.status !== 409) throw new Error()
      const { letter: fresh }: { letter: Letter } = await res.json()
      if (fresh.id !== letter.id) throw new Error()
      if (res.status === 409) {
        setConflict(fresh)
        return
      }
      onUpdate(fresh)
      setStatus(fresh.status)
      setNote(fresh.note)
      setSaved(true)
    } catch {
      setError('Couldn’t confirm your changes. Please try saving again.')
    } finally {
      window.clearTimeout(timeout)
      request.current = null
      setSaving(false)
    }
  }

  return (
    <dialog
      className="mb-reader"
      ref={dialog}
      aria-labelledby="mb-writer"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <div className="mb-desk">
        <div className="mb-tools">
          <button type="button" onClick={close} disabled={saving}>
            ← Mailbox
          </button>
          <button type="button" className="mb-jump" onClick={() => review.current?.focus()}>
            Review ↓
          </button>
        </div>
        <LetterPaper letter={letter} />
        <form
          className="mb-review"
          onSubmit={save}
          onChange={() => {
            setSaved(false)
            setError('')
          }}
        >
          <h2 id="mb-writer">
            <bdi>{letter.name}</bdi>
          </h2>
          <a href={'mailto:' + encodeURIComponent(letter.email).replace('%40', '@')}>
            {letter.email}
          </a>
          <time dateTime={letter.createdAt}>
            {new Date(letter.createdAt).toLocaleString(undefined, {
              dateStyle: 'long',
              timeStyle: 'short',
            })}
          </time>
          <label>
            Review status
            <select
              value={status}
              ref={review}
              onChange={(e) => setStatus(e.target.value as Status)}
              disabled={saving}
            >
              <Choices />
            </select>
          </label>
          <label>
            Private notes
            <textarea
              value={note}
              rows={4}
              maxLength={4000}
              spellCheck={false}
              autoComplete="off"
              readOnly={saving}
              onChange={(e) => setNote(e.target.value)}
              aria-describedby="mb-note-help"
            />
          </label>
          <small id="mb-note-help">Hidden from other reviewers.</small>
          {conflict && (
            <div className="mb-conflict" role="alert">
              <p>
                This review changed while you were reading. The latest status is{' '}
                {labels[conflict.status].toLowerCase()}.
              </p>
              {conflict.note !== note && (
                <details>
                  <summary>Your last saved note</summary>
                  <p>{conflict.note || 'No note saved.'}</p>
                </details>
              )}
              <button type="button" onClick={() => resolve(conflict, false)}>
                Use latest review
              </button>
              <button type="button" onClick={() => resolve(conflict, true)}>
                Keep my edits
              </button>
            </div>
          )}
          <button type="submit" className="mb-submit" disabled={!dirty || saving || !!conflict}>
            {saving ? 'Saving…' : 'Save review'}
          </button>
          <div role="status">{error || (saved && !dirty ? 'Review saved.' : '')}</div>
        </form>
      </div>
    </dialog>
  )
}

export default function Mailbox({ reviewer, onLogout, onExpire }: Props) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const [revision, setRevision] = useState(0)
  const [results, setResults] = useState<Results | null>(null)
  const [error, setError] = useState(false)
  const [active, setActive] = useState<Letter | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const refocus = useRef(false)
  const expired = useEffectEvent(onExpire)
  const searching = !!query.trim() || !!filter
  const loading = !results && !error

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ limit: String(pageSize), offset: String(offset) })
    if (query.trim()) params.set('q', query.trim())
    if (filter) params.set('status', filter)
    setError(false)
    setResults(null)
    let timedOut = false
    let deadline: number
    async function load() {
      deadline = window.setTimeout(() => {
        timedOut = true
        controller.abort()
      }, 20000)
      try {
        const response = await fetch('/api/letters', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(params)),
          cache: 'no-store',
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        if (response.status === 401 || response.status === 403) return expired()
        if (!response.ok) throw new Error()
        const page: Results = await response.json()
        if (controller.signal.aborted) return
        if (offset && !page.letters.length) setOffset(0)
        else setResults(page)
      } catch {
        if (!controller.signal.aborted || timedOut) setError(true)
      } finally {
        window.clearTimeout(deadline)
      }
    }
    const timer = window.setTimeout(load, query ? 300 : 0)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(deadline)
      controller.abort()
    }
  }, [query, filter, offset, revision])

  function update(letter: Letter) {
    setActive(letter)
    setResults(
      (page) =>
        page && {
          ...page,
          letters: page.letters.map((item) => (item.id === letter.id ? letter : item)),
        },
    )
  }
  function close() {
    if ((filter && active?.status !== filter) || query.trim()) {
      setRevision((n) => n + 1)
      refocus.current = true
    }
    setActive(null)
  }
  useLayoutEffect(() => {
    if (!active && refocus.current) {
      title.current?.focus()
      refocus.current = false
    }
  }, [active])

  function changePage(start: number) {
    setOffset(start)
    title.current?.focus()
    title.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="postbox">
      <div className="mb-top">
        <h1 ref={title} tabIndex={-1}>
          Mailbox
        </h1>
        <div className="mb-account">
          <bdi>{reviewer}</bdi>
          <button onClick={onLogout}>Sign out</button>
        </div>
      </div>
      <div className="mb-filters" role="search">
        <input
          type="search"
          aria-label="Search letters"
          placeholder="Search letters"
          value={query}
          maxLength={200}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setQuery(e.target.value)
            setOffset(0)
          }}
        />
        <select
          aria-label="Filter by status"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value)
            setOffset(0)
          }}
        >
          <option value="">All letters</option>
          <Choices />
        </select>
        <button onClick={() => setRevision((n) => n + 1)} disabled={loading}>
          Refresh
        </button>
      </div>
      <div role="status" className="mb-count">
        {error
          ? 'Couldn’t open the mailbox. Refresh to try again.'
          : loading
            ? 'Checking the mail…'
            : results && letterCount(results, offset)}
      </div>
      {results &&
        (results.letters.length === 0 ? (
          <div className="mb-empty" role="status">
            <span className="mb-envelope" aria-hidden="true">
              <EnvelopeBack outgoing />
            </span>
            <h2>{searching ? 'No matching letters.' : 'No letters yet.'}</h2>
            {searching && (
              <button
                onClick={() => {
                  setQuery('')
                  setFilter('')
                  setOffset(0)
                }}
              >
                Show all letters
              </button>
            )}
          </div>
        ) : (
          <ul className="mb-list">
            {results.letters.map((letter) => (
              <li key={letter.id}>
                <button className="mb-row" aria-haspopup="dialog" onClick={() => setActive(letter)}>
                  <span className="mb-bundle" aria-hidden="true">
                    <span className="mb-envelope">
                      <EnvelopeBack outgoing />
                    </span>
                    <span className="stamp" data-n={letter.stamp} />
                  </span>
                  <span className="mb-sender">
                    <bdi>{letter.name}</bdi>
                    <span>{letter.email}</span>
                  </span>
                  <span className="mb-details">
                    <time dateTime={letter.createdAt}>
                      {dateFormat.format(new Date(letter.createdAt))}
                    </time>
                    <span className="mb-status">{labels[letter.status]}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ))}
      {results && results.total > pageSize && (
        <div className="mb-pages">
          <button disabled={!offset} onClick={() => changePage(offset - pageSize)}>
            ← Newer
          </button>
          <button
            disabled={offset + pageSize >= results.total}
            onClick={() => changePage(offset + pageSize)}
          >
            Older →
          </button>
        </div>
      )}
      {active && <Reader letter={active} onUpdate={update} onClose={close} onExpire={onExpire} />}
    </div>
  )
}
