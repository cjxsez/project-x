import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { EngravedBorder, EnvelopeBack, LetterheadCrest } from './Stationery'
import { previewAcceptance } from './preview'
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
  hometown: string
  school: string
  friendsSocial: string
  stamp: number
  createdAt: string
  status: Status
  note: string
  message: string
  delivery: 'sent' | 'pending' | 'failed' | 'unavailable' | null
  version: number
}
type Place = { place: string; count: number }
type Results = { letters: Letter[]; total: number; places: Place[] }
type Props = { mailReady: boolean; reviewer: string; onLogout: () => void; onExpire: () => void }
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
      {letter.hometown && (
        <>
          <p>Where are you from?</p>
          <p className="mb-answer" dir="auto">
            {letter.hometown}
          </p>
        </>
      )}
      {letter.school && (
        <>
          <p>What school are you attending?</p>
          <p className="mb-answer" dir="auto">
            {letter.school}
          </p>
        </>
      )}
      {letter.friendsSocial && (
        <>
          <p>Which social media do your friends use?</p>
          <p className="mb-answer" dir="auto">
            {letter.friendsSocial}
          </p>
        </>
      )}
    </article>
  )
}

interface ReaderProps {
  mailReady: boolean
  letter: Letter
  onUpdate: (letter: Letter) => void
  onExpire: () => void
  onClose: () => void
}

function deliveryText(letter: Letter, accepting: boolean, sending: boolean, pending: boolean) {
  if (sending) return 'Sending the link to '
  if (accepting) return 'We’ll email a link to '
  if (letter.delivery === 'sent') return 'Acceptance email sent to '
  if (pending) return 'Sending the link to '
  if (letter.delivery === 'pending') return 'Delivery unconfirmed for '
  return 'Email not sent to '
}

function Reader({ mailReady, letter, onUpdate, onExpire, onClose }: ReaderProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [status, setStatus] = useState(letter.status)
  const [note, setNote] = useState(letter.note)
  const [message, setMessage] = useState('')
  const [blocked, setBlocked] = useState(false)
  const [pendingExpired, setPendingExpired] = useState<number | null>(null)
  const [conflict, setConflict] = useState<Letter | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState<'save' | 'retry' | null>(null)
  const [saved, setSaved] = useState(false)
  const dirty = status !== letter.status || note !== letter.note
  const accepting = status === 'accepted' && letter.status !== 'accepted'
  const revoking = status !== 'accepted' && letter.status === 'accepted'
  const pending = letter.delivery === 'pending' && pendingExpired !== letter.version
  const canRetry = status === 'accepted' && !accepting && !pending && letter.delivery !== 'sent'
  const busy = saving !== null
  const sending = mailReady && (saving === 'retry' || (accepting && busy))
  const locked = busy || !!conflict
  // The acceptance is typeset as one paragraph, including in the preview.
  const outgoing = accepting ? message.trim().replace(/[\r\n]+/g, ' ') : letter.message || ''
  const submitLabel = accepting
    ? mailReady
      ? 'Accept & send letter'
      : 'Save acceptance without email'
    : status === 'accepted'
      ? 'Save private notes'
      : 'Save review'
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

  useEffect(() => {
    if (letter.delivery !== 'pending') return
    const timer = window.setTimeout(() => setPendingExpired(letter.version), 60000)
    return () => window.clearTimeout(timer)
  }, [letter.delivery, letter.version])

  function preview() {
    setBlocked(!previewAcceptance({ name: letter.name, stamp: letter.stamp, message: outgoing }))
  }

  function close() {
    if (saving) return
    if (
      (dirty || message.trim()) &&
      !window.confirm('Discard your unsaved changes to this review?')
    )
      return
    onClose()
  }

  // Keep both versions visible until the reviewer decides how to reconcile them.
  // If only the note changed here, keep the other reviewer's updated status.
  function resolve(latest: Letter, keepEdits: boolean) {
    if (!keepEdits || letter.status === status) setStatus(latest.status)
    if (!keepEdits || letter.note === note) setNote(latest.note)
    if (!keepEdits || latest.status === 'accepted') setMessage('')
    setBlocked(false)
    onUpdate(latest)
    setConflict(null)
    review.current?.focus()
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    void save(false)
  }

  async function save(retry: boolean) {
    if (conflict || request.current || (retry ? !canRetry || dirty : !dirty)) return
    const controller = new AbortController()
    request.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 20000)
    setSaving(retry ? 'retry' : 'save')
    setSaved(false)
    setError('')
    try {
      const res = await fetch('/api/letters/' + encodeURIComponent(letter.id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          note,
          version: letter.version,
          ...(accepting || retry ? { message: outgoing, sendEmail: mailReady } : {}),
          ...(retry ? { retry: true } : {}),
        }),
        cache: 'no-store',
        signal: controller.signal,
      })
      if (res.status === 401 || res.status === 403) return onExpire()
      if (res.status === 404) return setError('This letter is no longer in the mailbox.')
      if (res.status === 400) return setError('Check the review fields and try again.')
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
      setMessage('')
      setBlocked(false)
      setSaved(!accepting && !retry)
    } catch {
      setError(
        accepting || retry
          ? 'Couldn’t confirm delivery. Refresh the mailbox before trying again.'
          : 'Couldn’t confirm your changes. Refresh the mailbox to check.',
      )
    } finally {
      window.clearTimeout(timeout)
      if (request.current === controller) request.current = null
      setSaving(null)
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
          <button type="button" onClick={close} disabled={busy}>
            ← Mailbox
          </button>
          <button
            type="button"
            className="mb-jump"
            disabled={busy}
            onClick={() => {
              const status = review.current
              if (!status) return
              status.focus({ preventScroll: true })
              // Keep the name in view unless a long address pushes the select off screen.
              status.form?.scrollIntoView({ block: 'start' })
              status.scrollIntoView({ block: 'nearest' })
            }}
          >
            Review ↓
          </button>
        </div>
        <LetterPaper letter={letter} />
        <form
          className={status === 'accepted' ? 'mb-review mb-accept' : 'mb-review'}
          onSubmit={submit}
          onChange={() => {
            setSaved(false)
            setError('')
            setBlocked(false)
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
              disabled={busy}
            >
              <Choices />
            </select>
          </label>
          <label>
            Private notes
            <textarea
              value={note}
              rows={status === 'accepted' ? 3 : 4}
              maxLength={4000}
              spellCheck={false}
              autoComplete="off"
              readOnly={busy}
              onChange={(e) => setNote(e.target.value)}
              aria-describedby="mb-note-help"
            />
          </label>
          <small id="mb-note-help">Only visible to you in the mailbox.</small>
          {status === 'accepted' && (
            <div className="mb-outgoing">
              {accepting && (
                <>
                  <label>
                    Personal message <span>(optional)</span>
                    <textarea
                      className="mb-message"
                      rows={4}
                      value={message}
                      maxLength={500}
                      readOnly={busy}
                      autoComplete="off"
                      onChange={(e) => setMessage(e.target.value)}
                      aria-describedby="mb-message-help"
                    />
                  </label>
                  <small id="mb-message-help">Appears in their letter. {message.length}/500</small>
                </>
              )}
              <button
                type="button"
                className="mb-preview"
                onClick={preview}
                title="Opens in a new tab"
                disabled={locked}
              >
                Preview letter <span aria-hidden="true">↗</span>
              </button>
              {blocked && <p role="alert">Allow pop-ups to preview the letter.</p>}
              <div role="status" className="mb-delivery" id="mb-delivery">
                {!mailReady && (accepting || letter.delivery !== 'sent') ? (
                  'Email is off. You can save the decision now and send the letter once email is connected.'
                ) : (
                  <>
                    {deliveryText(letter, accepting, sending, pending)}
                    <bdi>{letter.email}</bdi>.
                  </>
                )}
              </div>
              {canRetry && mailReady && (
                <button
                  className="mb-submit"
                  type="button"
                  onClick={() => void save(true)}
                  aria-describedby="mb-delivery"
                  disabled={locked || dirty}
                >
                  {saving === 'retry'
                    ? 'Sending…'
                    : letter.delivery
                      ? 'Retry email'
                      : 'Send acceptance email'}
                </button>
              )}
              {canRetry && mailReady && dirty && <small>Save your notes before sending.</small>}
            </div>
          )}
          {revoking && (
            <p className="mb-revoke" role="alert" id="mb-revoke">
              Saving this change will disable the link to their letter.
              {mailReady && ' Accepting them again sends a new email.'}
            </p>
          )}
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
          {(dirty || status !== 'accepted') && (
            <button
              type="submit"
              className="mb-submit"
              disabled={!dirty || locked}
              aria-describedby={accepting ? 'mb-delivery' : revoking ? 'mb-revoke' : undefined}
            >
              {saving === 'save' ? (accepting && mailReady ? 'Sending…' : 'Saving…') : submitLabel}
            </button>
          )}
          <div role="status">{error || (saved && !dirty ? 'Review saved.' : '')}</div>
        </form>
      </div>
    </dialog>
  )
}

export default function Mailbox({ mailReady, reviewer, onLogout, onExpire }: Props) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const [revision, setRevision] = useState(0)
  const [showPlaces, setShowPlaces] = useState(false)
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
      {results && (
        <button
          className="mb-places-toggle"
          type="button"
          aria-expanded={showPlaces}
          aria-controls="mb-locations"
          onClick={() => setShowPlaces((shown) => !shown)}
        >
          Where applicants are from
        </button>
      )}
      {results && (
        <section id="mb-locations" className="mb-locations" aria-labelledby="mb-locations-title">
          <div className="mb-locations-heading">
            <div>
              <h2 id="mb-locations-title">Where applicants are from</h2>
              <p>Most common places shared by applicants. No street addresses are requested.</p>
            </div>
            {results.places.length > 1 && <span>Top {results.places.length} locations</span>}
          </div>
          {results.places.length ? (
            <ol className="mb-location-list">
              {results.places.map((place) => {
                const peak = results.places[0].count
                return (
                  <li key={place.place}>
                    <bdi>{place.place}</bdi>
                    <span className="mb-location-track" aria-hidden="true">
                      <span style={{ width: `${Math.max(8, (place.count / peak) * 100)}%` }} />
                    </span>
                    <span className="mb-location-count">
                      {place.count} {place.count === 1 ? 'applicant' : 'applicants'}
                    </span>
                    <a
                      href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(place.place)}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open map for ${place.place}`}
                    >
                      Map ↗
                    </a>
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="mb-locations-empty">No applicants have shared a location yet.</p>
          )}
        </section>
      )}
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
                    <span className="mb-status">
                      {labels[letter.status]}
                      {letter.status === 'accepted' && letter.delivery !== 'sent' && (
                        <small>
                          {letter.delivery === 'pending' ? 'Email pending' : 'Email not sent'}
                        </small>
                      )}
                    </span>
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
      {active && (
        <Reader
          mailReady={mailReady}
          letter={active}
          onUpdate={update}
          onClose={close}
          onExpire={onExpire}
        />
      )}
    </div>
  )
}
