import { useEffect, useRef } from 'react'

const editions = ['original', 'ephesis', 'carattere', 'fell'] as const
export type Edition = (typeof editions)[number]
export const study = document.documentElement.hasAttribute('data-type-study')
export function initialEdition(): Edition {
  const selected = new URLSearchParams(location.search).get('type')
  return (study && editions.find((name) => name === selected)) || 'ephesis'
}
interface Props {
  edition: Edition
  onChange: (edition: Edition) => void
  busy: boolean
}
export function TypeStudy({ edition, onChange, busy }: Props) {
  const modal = useRef<HTMLDialogElement>(null)
  function choose(value: Edition) {
    if (busy) return
    document.documentElement.dataset.cut = value
    onChange(value)
    const url = new URL(location.href)
    url.searchParams.set('type', value)
    history.replaceState(null, '', url)
    modal.current?.close()
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || modal.current?.open)
        return
      if (e.target instanceof Element && e.target.closest('input,textarea,[contenteditable]'))
        return
      const choice = editions[Number(e.key) - 1]
      if (choice) choose(choice)
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  })
  return (
    <>
      <div id="proofBar" aria-label="Compare typefaces" role="group">
        <div className="choices">
          {editions.map((name) => (
            <button
              key={name}
              data-choose={name}
              onClick={() => choose(name)}
              aria-pressed={edition === name}
            >
              {name[0].toUpperCase() + name.slice(1)}
            </button>
          ))}
        </div>
        <button
          id="notesButton"
          aria-haspopup="dialog"
          disabled={busy}
          onClick={() => {
            modal.current?.showModal()
            modal.current?.scrollTo(0, 0)
          }}
        >
          Type notes
        </button>
      </div>
      <dialog
        id="notes"
        aria-labelledby="proofTitle"
        ref={modal}
        onClick={(e) => {
          if (e.target === e.currentTarget) modal.current?.close()
        }}
      >
        <article className="stock">
          <button
            aria-label="Close type notes"
            id="closeNotes"
            onClick={() => modal.current?.close()}
          >
            ×
          </button>
          <h2 id="proofTitle">Four ways to set the letter</h2>
          <p className="lead">
            I’d use Ephesis for the handwriting and keep EB Garamond for the rest. Look at the way
            the pen leaves the <i>t</i>, then starts the <i>X</i> with a fresh stroke.
          </p>
          <div id="specimens">
            <button
              data-choose="original"
              aria-pressed={edition === 'original'}
              onClick={() => choose('original')}
              data-cut="original"
            >
              <span className="hand">Project X</span>
              <span className="combination">Pinyon Script &amp; EB Garamond</span>
              <span className="phrase">The week is how we meet.</span>
              <span className="detail">
                The loops on the P and X look formal. Repeating that hand on the greeting, signature
                and confirmation takes some of the surprise out of opening the letter.
              </span>
            </button>
            <button
              data-choose="ephesis"
              aria-pressed={edition === 'ephesis'}
              onClick={() => choose('ephesis')}
              data-cut="ephesis"
            >
              <span className="hand">Project X</span>
              <span className="combination">Ephesis &amp; EB Garamond</span>
              <span className="phrase">The week is how we meet.</span>
              <span className="detail">
                The long, straight stroke through the X looks quick and deliberate. The little j
                drops below the line without crowding the first paragraph. This is my pick.
              </span>
            </button>
            <button
              data-choose="carattere"
              aria-pressed={edition === 'carattere'}
              onClick={() => choose('carattere')}
              data-cut="carattere"
            >
              <span className="hand">Project X</span>
              <span className="combination">Carattere &amp; Baskervville</span>
              <span className="phrase">The week is how we meet.</span>
              <span className="detail">
                The heavier downstrokes hold up on a small envelope. The wide, open letters in the
                paragraphs take up more space. Try it on the back of the owl stamp.
              </span>
            </button>
            <button
              data-choose="fell"
              aria-pressed={edition === 'fell'}
              onClick={() => choose('fell')}
              data-cut="fell"
            >
              <span className="hand">Project X</span>
              <span className="combination">Mrs Saint Delafield &amp; IM Fell English</span>
              <span className="phrase">The week is how we meet.</span>
              <span className="detail">
                A loose signature against uneven, inky type. It’s the closest match to the old
                engravings. The texture also makes a long question slower to read.
              </span>
            </button>
          </div>
          <h3>Where the type changes</h3>
          <dl>
            <dt>At the top</dt>
            <dd>
              Project X, The week and Write back are all EB Garamond Regular. The capitals in
              Project X get extra space between them. The navigation keeps its natural spacing. That
              stays the same in all four versions.
            </dd>
            <dt>On the envelope</dt>
            <dd>
              Each script is sized and centered by the shape of the ink. Using the same point size
              would make the loose hands look much smaller than Pinyon.
            </dd>
            <dt>In the invitation</dt>
            <dd>
              In the Ephesis version at laptop size, the paragraphs stay at 19 pixels. Each line
              gets about 26 pixels of height instead of 24. The closing sentences each get a line of
              their own.
            </dd>
            <dt>On the stamps</dt>
            <dd>
              The lettering on the front belongs to the engraving. Turn the stamp over to compare
              the chapter title and story. The new settings keep the stamp large enough to read when
              you turn your phone sideways.
            </dd>
            <dt>Writing back</dt>
            <dd>
              At laptop size, the questions in the Ephesis version go from 15.6 pixels in italic to
              18 pixels in upright Garamond. The red ink stays. Your answers appear in dark blue
              Garamond and sit on the ruled lines. The script comes back when you sign. Try a name
              with a long tail, like George or Lucy.
            </dd>
            <dt>Actions</dt>
            <dd>
              Open the letter and Write back now use the same upright type as the navigation. The
              short headings keep the italic in the first two new versions. Sealed uses the book
              face.
            </dd>
          </dl>
          <p className="references">
            Type specimens
            <a
              href="https://googlefonts.github.io/ebgaramond-specimen/"
              target="_blank"
              rel="noreferrer"
            >
              EB Garamond
            </a>
            ,
            <a
              href="https://fonts.google.com/specimen/Pinyon+Script"
              target="_blank"
              rel="noreferrer"
            >
              Pinyon Script
            </a>
            ,
            <a href="https://fonts.google.com/specimen/Ephesis" target="_blank" rel="noreferrer">
              Ephesis
            </a>
            ,
            <a href="https://fonts.google.com/specimen/Carattere" target="_blank" rel="noreferrer">
              Carattere
            </a>
            ,
            <a href="https://anrt-nancy.fr/en/fonts/baskervville" target="_blank" rel="noreferrer">
              Baskervville
            </a>
            ,
            <a
              href="https://fonts.google.com/specimen/Mrs+Saint+Delafield"
              target="_blank"
              rel="noreferrer"
            >
              Mrs Saint Delafield
            </a>{' '}
            and
            <a
              href="https://fonts.google.com/specimen/IM+Fell+English"
              target="_blank"
              rel="noreferrer"
            >
              IM Fell English
            </a>
            .
          </p>
          <button id="doneNotes" onClick={() => modal.current?.close()}>
            Back to the letter
          </button>
        </article>
      </dialog>
    </>
  )
}
