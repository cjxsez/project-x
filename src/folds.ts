import { goldTurn } from './gold'

type Cleanup = () => void

/** Snapshot before navigating away from the reply. All dimensions are CSS pixels. */
export interface Draft {
  sheet: HTMLElement
  box: DOMRect
  line: string
}

function element(root: ParentNode, selector: string): HTMLElement {
  const node = root.querySelector<HTMLElement>(selector)
  if (!node) throw new Error(`Missing stationery element: ${selector}`)
  return node
}

function clone(source: HTMLElement): HTMLElement {
  return source.cloneNode(true) as HTMLElement
}

/** Give each transition its own animations so cleanup cannot affect a later replay. */
function timeline(defaultEase: string) {
  const animations: Animation[] = []
  let disposed = false

  function cue(
    node: Element,
    frames: Keyframe[],
    delay: number,
    duration: number,
    easing = defaultEase,
  ) {
    const animation = node.animate(frames, { delay, duration, easing, fill: 'both' })
    animations.push(animation)
    return animation
  }

  function watch(last: Animation, onComplete: Cleanup, restore: Cleanup): Cleanup {
    // A route change or React's development remount can interrupt any frame.
    const cleanup = () => {
      if (disposed) return
      disposed = true
      for (const animation of animations) animation.cancel()
      restore()
    }
    last.finished.then(() => {
      if (!disposed) onComplete()
    }, cleanup)
    return cleanup
  }

  return { cue, watch }
}

// Address bars and touch keyboards can resize the viewport mid-fold.
// Finish early only when the stationery itself needs a different layout.
export function onPaperResize(finish: Cleanup): Cleanup {
  const width = innerWidth
  const height = innerHeight
  const touch = matchMedia('(pointer: coarse)').matches
  function resize() {
    if (width !== innerWidth || (!touch && Math.abs(height - innerHeight) > 90)) finish()
  }
  window.addEventListener('resize', resize)
  return () => window.removeEventListener('resize', resize)
}

const hingeEase = 'cubic-bezier(.42,0,.58,1)'

export function openEnvelope(onComplete: Cleanup): Cleanup {
  const { cue, watch } = timeline('cubic-bezier(.44,0,.24,1)')
  const home = element(document, '#home')
  const stage = element(home, '#open .stage')
  const scene = element(stage, '.scene')
  const mail = element(scene, '.mail')
  const insert = element(mail, '.insert')
  const outer = element(mail, '.outer')

  for (const animation of home.getAnimations()) animation.finish()
  const box = home.getBoundingClientRect()
  const startPose = getComputedStyle(scene).transform
  const { top, left, width } = home.style
  Object.assign(home.style, { top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px` })
  home.classList.add('play')

  // Measure the final layout, including its links, without showing the real
  // invitation early or changing React's hidden attribute on the next page.
  const invitation = element(document, '#invite')
  const target = clone(invitation)
  target.removeAttribute('id')
  target.inert = true
  target.hidden = false
  target.style.visibility = 'hidden'
  invitation.after(target)
  const dest = target.getBoundingClientRect()
  const base = stage.getBoundingClientRect()
  const h = base.height
  const shrink = 0.835
  const down = innerHeight * 0.5 - base.top - h * 0.5 + h * shrink * 0.3
  const openTop = base.top + down + (h * (1 - shrink)) / 2
  const paper = document.createElement('div')
  paper.className = 'invitation'
  paper.inert = true
  paper.style.width = `${dest.width}px`
  paper.append(clone(element(target, '.sheet')))
  insert.append(paper)
  goldTurn(base)

  const lift = 1340
  const pull = 2110
  const slide = 875
  cue(
    scene,
    [
      { transform: startPose },
      { transform: 'translateY(2%) scale(.94)', offset: 0.22 },
      { transform: 'translateY(4%) scale(1.035)', offset: 0.43 },
      { transform: 'translateY(4%) scale(1.035)', offset: 0.7 },
      { transform: `translateY(${down}px) scale(${shrink})` },
    ],
    0,
    1840,
    'ease-in-out',
  )
  cue(
    element(scene, '.turn'),
    [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }],
    0,
    720,
    'cubic-bezier(.44,0,.2,1)',
  )

  // The two pieces separate on the flap, then the lower fragment stays
  // on the pocket as the upper fragment rotates out of view.
  const heel = element(outer, '.broken')
  cue(
    element(mail, '.cap'),
    [
      { transform: 'translateY(0)' },
      { transform: 'translateY(2%)', offset: 0.28 },
      { transform: 'translateY(-7%)', offset: 0.55 },
      { transform: 'translateY(-4%)' },
    ],
    965,
    256,
    'linear',
  )
  cue(
    heel,
    [
      { transform: 'translateY(0)' },
      { transform: 'translateY(6%)', offset: 0.55 },
      { transform: 'translateY(3%)' },
    ],
    1040,
    181,
  )
  cue(heel, [{ opacity: 1 }, { opacity: 0 }], lift - 45, 45, 'linear')
  cue(element(mail, '.pocket .broken'), [{ opacity: 0 }, { opacity: 1 }], lift - 45, 45, 'linear')
  const chips = mail.querySelectorAll('.chip')
  const paths = [
    [-3, 7],
    [1.8, 11],
    [4, 6],
  ] as const
  paths.forEach(([dx, dy], i) => {
    const chip = chips[i]
    if (!chip) return
    cue(
      chip,
      [
        { opacity: 0, transform: 'translate(0,0)' },
        { opacity: 1, offset: 0.12 },
        { transform: `translate(${dx * 0.63}cqw,-1cqw) rotate(80deg)`, offset: 0.34 },
        { opacity: 1, transform: `translate(${dx}cqw,${dy}cqw) rotate(253deg)` },
      ],
      1070 + 24 * i,
      415,
      'linear',
    )
  })

  // Keep the lining behind the sheet and the outer face in front, even
  // on browsers that composite the two 3D layers on different frames.
  for (const leaf of mail.querySelectorAll('.leaf')) {
    cue(
      leaf,
      [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(180deg)' }],
      lift,
      760,
      hingeEase,
    )
  }
  cue(
    outer,
    [
      { filter: getComputedStyle(outer).filter },
      { filter: 'drop-shadow(0 18px 14px #542e1255) brightness(.82)' },
    ],
    lift,
    380,
  )
  cue(
    element(mail, '.inner'),
    [{ filter: 'brightness(.53)' }, { filter: 'brightness(1)' }],
    lift + 380,
    380,
  )

  // The bottom of the clip tracks the envelope while the sheet slides free.
  const drop = Math.max(2.1 * h, (innerHeight - openTop) / shrink + 0.7 * h)
  const depart = 'cubic-bezier(.56,.01,.52,1)'
  for (const layer of mail.querySelectorAll('.backwall, .pocket, .hinge.rear')) {
    cue(
      layer,
      [{ transform: 'translateY(0)' }, { transform: `translateY(${drop}px)` }],
      pull,
      slide,
      depart,
    )
  }
  cue(
    insert,
    [{ clipPath: 'inset(-400% -300% 0px)' }, { clipPath: `inset(-400% -300% -${drop}px)` }],
    pull,
    slide,
    depart,
  )
  const pose = (y: number, scale: number) => `translate(-50%,${y}px) scale(${scale})`
  const startScale = (base.width * 0.926) / dest.width
  const rest = Math.max(0.055 * h, 0.418 * h - element(paper, 'h1').offsetTop * startScale)
  const endY = (dest.top - openTop) / shrink
  const reveal = cue(
    paper,
    [
      { transform: pose(rest, startScale), easing: 'cubic-bezier(.36,0,.25,1)' },
      {
        transform: pose(Math.max(endY * 0.7, -0.46 * h), startScale),
        offset: 0.44,
        easing: 'cubic-bezier(.28,.12,.18,1)',
      },
      { transform: pose(endY, 1 / shrink) },
    ],
    2010,
    1130,
    'linear',
  )
  return watch(reveal, onComplete, () => {
    target.remove()
    paper.remove()
    home.classList.remove('play')
    Object.assign(home.style, { top, left, width })
  })
}

export function captureDraft(): Draft {
  const original = element(document, '#reply .sheet')
  const sheet = clone(original)
  sheet.querySelectorAll('.moving-ink').forEach((node) => node.remove())
  element(sheet, '.stamp').style.opacity = '1'
  type Field = HTMLTextAreaElement | HTMLInputElement
  const fields = original.querySelectorAll<Field>('textarea, input')
  sheet.querySelectorAll<Field>('textarea, input').forEach((input, index) => {
    const field = fields[index]
    if (field) input.value = field.value
    input.removeAttribute('id')
    input.readOnly = true
  })
  return {
    sheet,
    box: original.getBoundingClientRect(),
    line: getComputedStyle(original).getPropertyValue('--line'),
  }
}

export function closeEnvelope({ sheet, box, line }: Draft, onComplete: Cleanup): Cleanup {
  const { cue, watch } = timeline('cubic-bezier(.4,0,.23,1)')
  const sealed = element(document, '#sealed')
  const scene = element(sealed, '.scene')
  const outgoing = element(scene, '.mail')
  const insert = element(outgoing, '.insert')
  const bounds = scene.getBoundingClientRect()
  const { width: w, height: h } = bounds
  const third = box.height / 3
  const group = document.createElement('div')
  group.className = 'foldCopy'
  group.style.setProperty('--line', line)
  group.style.setProperty('--form', `${box.width}px`)
  group.inert = true
  group.setAttribute('aria-hidden', 'true')
  Object.assign(group.style, { width: `${box.width}px`, height: `${third}px` })
  insert.append(group)

  // Clip three identical copies to avoid reflowing the user's handwriting
  // as the paper rotates about each crease. Only the outside panels turn.
  function part(index: 0 | 1 | 2) {
    const panel = document.createElement('div')
    panel.className = 'panel'
    const face = document.createElement('div')
    face.className = 'paper-face'
    const copy = clone(sheet)
    copy.style.top = `${-index * third}px`
    face.append(copy)
    panel.append(face)
    group.append(panel)
    if (index === 1) return

    const top = index === 0
    const back = document.createElement('div')
    back.className = 'paper-back stock'
    if (top) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      svg.setAttribute('viewBox', '-90 -89 180 178')
      const crest = document.createElementNS('http://www.w3.org/2000/svg', 'use')
      crest.setAttribute('href', '#arms')
      svg.append(crest)
      back.append(svg)
    }
    panel.append(back)
    panel.style.top = top ? '-100%' : '100%'
    panel.style.transformOrigin = top ? 'bottom' : 'top'
    const start = top ? 1000 : 460
    cue(
      panel,
      [{ transform: 'rotateX(0deg)' }, { transform: `rotateX(${top ? -180 : 180}deg)` }],
      start,
      610,
      'cubic-bezier(.42,0,.5,1)',
    )
    cue(face, [{ filter: 'brightness(1)' }, { filter: 'brightness(.7)' }], start, 305)
    cue(back, [{ filter: 'brightness(.67)' }, { filter: 'brightness(1)' }], start + 305, 305)
  }
  part(1)
  part(2)
  part(0)

  const pose = (x: number, y: number, s: number) => `translate(${x}px,${y}px) scale(${s})`
  const center = (w - box.width) / 2
  const fit = Math.min((0.91 * w) / box.width, (0.77 * h) / third)
  const reading = Math.min((0.95 * w) / box.width, (0.78 * innerHeight) / box.height)
  const offset = Math.max(0, 0.64 * h + 74 - bounds.top)
  const lift = Math.min(0.86 * h, innerHeight * 0.27)
  const stageY = innerHeight * 0.465 - bounds.top - third / 2
  const seat = offset + h * 0.5 - third / 2
  const startY = box.top + box.height / 2 - bounds.top - third / 2
  const ease = 'cubic-bezier(.38,0,.24,1)'
  cue(
    group,
    [
      { transform: pose(box.left - bounds.left, startY, 1), easing: ease },
      { transform: pose(center, stageY, reading), offset: 450 / 2600 },
      { transform: pose(center, stageY, reading), offset: 1450 / 2600, easing: ease },
      {
        transform: pose(center, offset - lift * 0.55 - third / 2, fit),
        offset: 1920 / 2600,
        easing: ease,
      },
      { transform: pose(center, seat, fit) },
    ],
    0,
    2600,
    'linear',
  )

  const below = innerHeight - bounds.top + 0.69 * h
  for (const layer of outgoing.querySelectorAll('.hinge, .backwall, .pocket, .insert')) {
    const shift = layer === insert ? offset : 0
    cue(
      layer,
      [
        { transform: pose(0, layer === insert ? 0 : below, 1), easing: ease },
        { transform: pose(0, offset - shift, 1), offset: 900 / 2110 },
        { transform: pose(0, offset - shift, 1), offset: 1330 / 2110, easing: ease },
        { transform: pose(0, -shift, 1) },
      ],
      1370,
      2110,
      'linear',
    )
  }
  for (const leaf of outgoing.querySelectorAll('.leaf')) {
    cue(
      leaf,
      [{ transform: 'rotateX(180deg)' }, { transform: 'rotateX(0deg)' }],
      2560,
      760,
      hingeEase,
    )
  }
  cue(group, [{ opacity: 1 }, { opacity: 0 }], 3310, 10)
  const die = document.createElement('span')
  die.className = 'die'
  scene.append(die)
  cue(
    die,
    [
      { opacity: 0, transform: 'translateY(-170%) scale(1.65)' },
      { opacity: 1, transform: 'translateY(-27%) scale(1.18)', offset: 0.28 },
      { opacity: 1, transform: 'scale(.97)', offset: 0.41 },
      { opacity: 1, transform: 'scale(.97) rotate(-6deg)', offset: 0.62 },
      { opacity: 0, transform: 'translateY(-105%) scale(1.55) rotate(-8deg)' },
    ],
    3300,
    870,
    'linear',
  )
  cue(
    element(outgoing, '.wax'),
    [
      { opacity: 0, transform: 'scale(.46)' },
      { opacity: 1, transform: 'scale(.68)', offset: 0.14 },
      { opacity: 1, transform: 'scale(1.055)', offset: 0.65 },
      { opacity: 1, transform: 'scale(1)' },
    ],
    3600,
    240,
  )
  cue(
    scene,
    [
      { transform: 'scale(1)' },
      { transform: 'scale(.981)', offset: 0.25 },
      { transform: 'scale(1)' },
    ],
    3650,
    275,
  )
  const captions = sealed.querySelectorAll(':scope > :not(.scene)')
  let last: Animation | undefined
  for (const caption of captions) {
    last = cue(
      caption,
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'none' },
      ],
      4010,
      320,
    )
  }
  if (!last) throw new Error('The sealed reply needs a caption')
  return watch(last, onComplete, () => {
    group.remove()
    die.remove()
  })
}
