// Shared artwork for the envelope, letterhead, and the standalone download.
export function ArtDefs() {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      style={{ position: 'absolute', overflow: 'hidden' }}
    >
      <defs>
        <g id="key" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" fill="none">
          <path strokeWidth="2.9" d="M-2.8-22h5.6v64h-5.6zM3 28h12v5h-4v4h4v5H3M-5-20H5M-6-16H6" />
          <path
            strokeWidth="3.1"
            d="M0-21q-3.5-3-7-4c-12 2-14-14-3-14-2-13 22-13 20 0 11 0 9 16-3 14q-3.5 1-7 4Z"
          />
          <path d="M-8-36c4-3 6 1 8 5 2-4 4-8 8-5M0-43l2.3 4L0-35l-2.3-4Z" strokeWidth="1.6" />
        </g>
        <symbol id="keys" viewBox="-43 -50 86 98">
          <use href="#key" transform="rotate(-44)" />
          <use href="#key" transform="scale(-1 1) rotate(-44)" />
        </symbol>
        <g id="scrollwork" fill="currentColor">
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="1.35"
            d="M0 73V24Q24 24 24 0H175M5 98V31Q28 28 31 5H213M-4 43V-4H74"
          />
          <path d="M1 19Q4 11 16 2Q13 14 1 19M5 5l2-5 2 5-2 4Z" />
          <g id="sprig">
            <path
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              d="M14 46Q28 13 62 15C99 17 86 47 69 39C58 33 69 21 74 29Q76 34 71 33M80 20Q95 26 112 17T149 12"
            />
            <path d="M14 47C18 13 44 9 57 12Q28 14 14 47M23 39Q39 13 66 20C48 20 55 33 39 31Q33 31 23 39M21 45C35 29 41 37 52 32C44 44 35 36 21 45M83 13Q92 22 111 12Q96 12 83 13M94 25Q107 27 126 17C114 31 101 32 94 25M133 15Q142 11 164 15Q150 19 133 15" />
            <circle cx="57" cy="37" r="2" />
            <circle cx="172" cy="15" r="1.7" />
          </g>
          <use href="#sprig" transform="matrix(0 1 1 0 0 0) scale(.74)" />
        </g>
        <g id="arms">
          <g id="bough" transform="scale(.96 1.08)">
            {[-8, 5, 18, 31, 44, 57, 70, 83, 96].map((angle) => (
              <path
                key={angle}
                transform={`rotate(${angle})`}
                d="M-2 64Q-18 67 -24 57Q-9 57 -2 64M-6 65Q-18 73 -27 68Q-22 65 -6 65"
                fill="currentColor"
              />
            ))}
            <path
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              d="M19 70C-82 50 -86 -18 -38 -56"
            />
          </g>
          <use href="#bough" transform="scale(-1 1)" />
          <ellipse rx="47" ry="54" stroke="currentColor" fill="none" strokeWidth="1.5" />
          <ellipse
            rx="43"
            ry="50"
            stroke="currentColor"
            fill="none"
            strokeDasharray="1.6 3"
            strokeWidth="2"
          />
          <use href="#keys" x="-34" y="-38" width="68" height="78" />
          <path fill="currentColor" d="M-20-78L-10-70 0-84 10-70 20-78 15-61H-15Z" />
        </g>
        <g id="flourish">
          <path
            strokeWidth="1.55"
            d="M4 38C107 11 324 52 370 19C392 2 277 4 215 34C146 69 296 54 343 36S440 13 598 25"
          />
          <path
            strokeWidth=".95"
            d="M67 42C197 19 293 59 417 33Q473 21 547 29M254 20C217 10 234 45 318 47S415 16 370 14"
          />
        </g>
      </defs>
    </svg>
  )
}

export function EngravedBorder() {
  return (
    <div className="engraved" aria-hidden="true">
      {[0, 1, 2, 3].map((corner) => (
        <svg key={corner} aria-hidden="true" viewBox="0 0 180 134">
          <use href="#scrollwork" />
        </svg>
      ))}
    </div>
  )
}

export function LetterheadCrest() {
  return (
    <div className="mast" aria-hidden="true">
      <svg viewBox="-90 -89 180 178">
        <use href="#arms" />
      </svg>
    </div>
  )
}

export function EnvelopeFront({ recipient, stamp }: { recipient?: string; stamp?: number } = {}) {
  return (
    <span className="front stock">
      <svg className="fillet" aria-hidden="true" viewBox="0 0 1000 556" preserveAspectRatio="none">
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          d="M29 80V476M34 89V467M971 80V476M966 89V467M132 29H868M132 34H868M132 527H868M132 522H868"
        />
        <use href="#scrollwork" transform="translate(29 29)" />
        <use href="#scrollwork" transform="translate(971 29) scale(-1 1)" />
        <use href="#scrollwork" transform="translate(29 527) scale(1 -1)" />
        <use href="#scrollwork" transform="translate(971 527) scale(-1 -1)" />
      </svg>
      <svg className="armorial" viewBox="-90 -89 180 178" aria-hidden="true">
        <use href="#arms" />
      </svg>
      <span className="postage">
        <span className="stamp companion" data-n={stamp === 1 ? 0 : 1}></span>
        <span className="stamp" id={recipient ? 'big' : undefined} data-n={stamp}></span>
      </span>
      <svg className="cancel" viewBox="0 0 300 80" aria-hidden="true">
        <path
          id="wave"
          d="M0 10C28 -4 45 28 77 12S123 3 151 12S200 -3 220 6S263 23 299 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        />
        <use href="#wave" y="13" />
        <use href="#wave" y="26" />
        <use href="#wave" y="39" />
        <use href="#wave" y="52" />
      </svg>
      <span className="title">{recipient ? <bdi>{recipient}</bdi> : 'Project X'}</span>
      <svg
        className="swash"
        aria-hidden="true"
        viewBox="0 0 600 64"
        fill="none"
        stroke="currentColor"
      >
        <use href="#flourish" />
      </svg>
    </span>
  )
}

function WaxPiece({ piece }: { piece: 'cap' | 'broken' }) {
  return (
    <span className={`wax-piece ${piece}`}>
      <img alt="" src="media/seal.webp" />
    </span>
  )
}

// Separate hinges keep the lining behind the paper as it slides through the pocket.
export function EnvelopeBack({ outgoing = false }: { outgoing?: boolean }) {
  return (
    <span className="reverse mail" aria-hidden="true">
      <span className="backwall stock">
        <span className="lining"></span>
      </span>
      <span className="hinge rear">
        <span className="leaf">
          <span className="inner stock">
            <span className="silk">
              <svg viewBox="0 0 500 178" preserveAspectRatio="none" aria-hidden="true">
                <use href="#arms" transform="translate(250 60) rotate(180) scale(.56)" />
                <path
                  d="M11 0L244 168Q250 172 256 168L489 0M21 0L244 161Q250 165 256 161L479 0"
                  stroke="currentColor"
                  fill="none"
                  strokeWidth=".85"
                />
              </svg>
            </span>
          </span>
        </span>
      </span>
      <span className="insert"></span>
      <span className="pocket">
        <span className="wings">
          <span className="sides"></span>
        </span>
        <span className="fold">
          <span className="bottom">
            <svg className="fold-ink" viewBox="0 0 1000 556" preserveAspectRatio="none">
              <path
                d="M0 574L500 241L1000 574"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          </span>
        </span>
        <svg className="fold-ink" viewBox="0 0 1000 556" preserveAspectRatio="none">
          <path d="M24 102V532H976V102M29 110V527H971V110" fill="none" stroke="currentColor" />
          <use href="#scrollwork" transform="translate(24 532) scale(1 -1)" />
          <use href="#scrollwork" transform="translate(976 532) scale(-1)" />
        </svg>
        {!outgoing && (
          <>
            <WaxPiece piece="broken" />
            <i className="chip" />
            <i className="chip" />
            <i className="chip" />
          </>
        )}
      </span>
      <span className="hinge">
        <span className="leaf">
          <span className="outer">
            <span className="flap stock">
              <svg className="fold-ink" viewBox="0 0 1000 356" preserveAspectRatio="none">
                <path
                  d="M48 16H952L500 327ZM63 21H937L500 320Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  fill="none"
                />
                <use
                  href="#flourish"
                  x="0"
                  y="0"
                  transform="translate(330 72) scale(.57)"
                  fill="none"
                  stroke="currentColor"
                />
              </svg>
            </span>
            {outgoing ? (
              <img className="wax" alt="Crossed keys in red wax" src="media/seal.webp" />
            ) : (
              <>
                <WaxPiece piece="cap" />
                <WaxPiece piece="broken" />
              </>
            )}
          </span>
        </span>
      </span>
    </span>
  )
}
