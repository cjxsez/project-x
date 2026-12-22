import { useEffect, useState } from 'react'
import { AcceptanceExperience, type AcceptanceLetter } from './Acceptance'

// Send the draft to just this preview window. No URL parameters or browser storage.
export function previewAcceptance({ name, stamp, message }: AcceptanceLetter): boolean {
  const child = window.open('/letter/#preview', '_blank')
  if (!child) return false
  const dispose = () => {
    window.removeEventListener('message', ready)
    clearTimeout(timeout)
  }
  const ready = (event: MessageEvent) => {
    if (
      event.source !== child ||
      event.origin !== location.origin ||
      event.data !== 'preview-ready'
    )
      return
    child.postMessage({ type: 'preview', name, stamp, message }, location.origin)
    dispose()
  }
  const timeout = setTimeout(dispose, 30000)
  window.addEventListener('message', ready)
  return true
}

export function AcceptancePreview() {
  const [draft, setDraft] = useState<AcceptanceLetter>()
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (
        !window.opener ||
        event.source !== window.opener ||
        event.origin !== location.origin ||
        event.data?.type !== 'preview'
      )
        return
      const { name, stamp, message } = event.data
      if (typeof name !== 'string' || typeof message !== 'string' || ![0, 1, 2, 3].includes(stamp))
        return
      setDraft({ name, stamp, message })
      window.removeEventListener('message', receive)
      window.opener = null
    }
    window.addEventListener('message', receive)
    window.opener?.postMessage('preview-ready', location.origin)
    return () => window.removeEventListener('message', receive)
  }, [])
  if (!draft)
    return (
      <main style={{ minHeight: '90vh', display: 'grid', placeItems: 'center' }}>
        <p>
          Open a preview from the <a href="#admin">mailbox</a>.
        </p>
      </main>
    )
  return (
    <>
      <AcceptanceExperience {...draft} />
      <button
        style={{
          position: 'fixed',
          bottom: 12,
          right: 14,
          zIndex: 80,
          background: '#161414',
          color: '#f4e5c7',
          padding: '8px 14px',
          font: 'italic 17px Georgia, serif',
          border: '1px solid #77654d',
        }}
        onClick={() => window.close()}
      >
        Close preview
      </button>
    </>
  )
}
