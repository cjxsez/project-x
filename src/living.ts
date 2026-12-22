// All coordinates refer to the original 910 × 1120 impressions. Only the
// little rectangle containing the moving ink is composited over the print.

type Ink = CanvasRenderingContext2D
type Brush = (g: Ink) => void
type Blink = (g: Ink, time: number) => void
type Print = ReturnType<typeof prepare>
type Player = { play(delay?: number): void; stop(): void; reset(): void }

function create(w: number, h: number): HTMLCanvasElement {
  return Object.assign(document.createElement('canvas'), { width: w, height: h })
}

function context(canvas: HTMLCanvasElement): Ink {
  const g = canvas.getContext('2d')
  if (!g) throw new Error('A 2D canvas is required to paint a stamp')
  return g
}
const boxes = [
  [109, 204, 681, 697],
  [115, 219, 672, 706],
  [110, 222, 685, 580],
  [300, 291, 330, 606],
]
const { sin, cos, PI } = Math
const ease = (v: number) => 0.5 - 0.5 * cos(PI * Math.min(1, Math.max(v, 0)))
const pulse = (t: number, start: number, rise: number, end: number, fall: number) =>
  ease((t - start) / rise) * (1 - ease((t - end) / fall))
function line(
  g: Ink,
  ink: string,
  width: number,
  x: number,
  y: number,
  cx: number,
  cy: number,
  u: number,
  v: number,
) {
  g.beginPath()
  g.strokeStyle = ink
  g.lineWidth = width
  g.moveTo(x, y)
  g.quadraticCurveTo(cx, cy, u, v)
  g.stroke()
}

function prepareOwl(paper: HTMLImageElement) {
  // Registration in the 3d green plate. The held tips and shorter coverts
  // move on separate pivots. Keep the grass and the surrounding type fixed.
  function impression(
    x: number,
    y: number,
    w: number,
    h: number,
    path: [number, number][],
    feather: number,
  ): Brush {
    const sheet = create(w, h),
      c = context(sheet)
    c.translate(-x, -y)
    c.drawImage(paper, x, 1120 + y, w, h, x, y, w, h)
    const mask = create(w, h),
      m = context(mask)
    m.translate(-x, -y)
    m.beginPath()
    m.moveTo(path[0][0], path[0][1])
    for (const [a, b] of path) m.lineTo(a, b)
    m.closePath()
    m.lineJoin = 'round'
    m.fill()
    for (let k = 1; k <= 6; k++) {
      m.lineWidth = (k * feather) / 3
      m.globalAlpha = 0.25
      m.stroke()
    }
    m.resetTransform()
    c.resetTransform()
    c.globalCompositeOperation = 'destination-in'
    c.drawImage(mask, 0, 0)
    return (g) => g.drawImage(sheet, x, y)
  }
  const face = impression(
    320,
    455,
    247,
    223,
    [
      [362, 540],
      [377, 534],
      [386, 520],
      [390, 500],
      [402, 489],
      [410, 513],
      [429, 512],
      [451, 514],
      [472, 516],
      [478, 488],
      [495, 505],
      [502, 529],
      [519, 548],
      [533, 562],
      [533, 596],
      [514, 624],
      [493, 641],
      [460, 651],
      [438, 651],
      [411, 643],
      [381, 632],
      [364, 616],
      [351, 598],
      [349, 576],
    ],
    14,
  )
  const breast = impression(
    277,
    603,
    309,
    193,
    [
      [312, 737],
      [342, 701],
      [373, 673],
      [398, 649],
      [437, 644],
      [490, 642],
      [534, 665],
      [551, 726],
      [544, 755],
      [505, 745],
      [418, 740],
      [333, 756],
    ],
    27,
  )
  const left = impression(
    119,
    263,
    355,
    327,
    [
      [131, 518],
      [146, 482],
      [155, 430],
      [177, 417],
      [186, 389],
      [202, 382],
      [221, 356],
      [251, 335],
      [276, 327],
      [297, 330],
      [302, 347],
      [313, 319],
      [339, 301],
      [355, 303],
      [396, 333],
      [416, 357],
      [426, 405],
      [438, 445],
      [431, 481],
      [374, 497],
      [326, 533],
      [257, 542],
      [184, 538],
    ],
    13,
  )
  const right = impression(
    433,
    264,
    360,
    337,
    [
      [449, 447],
      [462, 393],
      [472, 352],
      [501, 332],
      [539, 303],
      [567, 295],
      [589, 301],
      [606, 320],
      [622, 323],
      [639, 339],
      [657, 352],
      [667, 365],
      [683, 370],
      [700, 394],
      [712, 397],
      [735, 437],
      [758, 456],
      [765, 448],
      [782, 486],
      [776, 538],
      [692, 548],
      [595, 534],
      [535, 502],
      [493, 486],
      [453, 483],
    ],
    13,
  )
  const feathers = [
    impression(
      128,
      407,
      260,
      286,
      [
        [160, 458],
        [207, 437],
        [264, 455],
        [323, 483],
        [336, 541],
        [331, 616],
        [301, 655],
        [235, 649],
        [193, 621],
        [154, 540],
      ],
      26,
    ),
    impression(
      500,
      422,
      287,
      284,
      [
        [569, 472],
        [647, 449],
        [702, 451],
        [749, 481],
        [758, 555],
        [713, 622],
        [639, 668],
        [561, 649],
        [550, 607],
        [563, 541],
      ],
      28,
    ),
  ]
  // Sky exposed between the primary feathers, sampled above them.
  const sky = create(140, 252),
    s = context(sky)
  for (let j = 0; j < 4; j++) {
    s.save()
    s.translate(0, 63 * (j + (j % 2)))
    s.scale(1, j % 2 ? -1 : 1)
    s.drawImage(paper, 374, 1359, 140, 63, 0, 0, 140, 63)
    s.restore()
  }
  s.globalCompositeOperation = 'destination-in'
  const shade = s.createRadialGradient(70, 132, 10, 70, 132, 65)
  shade.addColorStop(0, 'black')
  shade.addColorStop(0.58, 'black')
  shade.addColorStop(1, 'transparent')
  s.translate(0, -151)
  s.scale(1, 2)
  s.fillStyle = shade
  s.fillRect(0, 63, 140, 150)
  return function (g: Ink, time: number, blink: Blink) {
    const t = time % 6.1,
      gate = (u: number, a: number, d: number) =>
        0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (u - a) / d)))
    const lift = (u: number) =>
      gate(u, 0, 0.69) -
      0.78 * gate(u, 0.74, 0.9) +
      0.44 * gate(u, 1.7, 0.81) -
      0.66 * gate(u, 2.58, 0.58) +
      0.88 * gate(u, 3.15, 0.6) -
      0.88 * gate(u, 3.82, 1.08) +
      0.29 * (gate(u, 4.98, 0.4) - gate(u, 5.4, 0.43))
    const a = lift(t),
      b = lift(t - 0.095)
    g.save()
    g.beginPath()
    g.moveTo(120, 565)
    g.bezierCurveTo(120, 375, 270, 226, 455, 226)
    g.bezierCurveTo(634, 226, 782, 377, 785, 554)
    g.bezierCurveTo(783, 749, 621, 891, 454, 897)
    g.bezierCurveTo(279, 898, 120, 744, 120, 565)
    g.clip()
    function joint(
      print: Brush,
      x: number,
      y: number,
      rad: number,
      dx: number,
      dy: number,
      scale = 1,
    ) {
      g.save()
      g.translate(x + dx, y + dy)
      g.rotate(rad)
      g.scale(scale, scale)
      g.translate(-x, -y)
      print(g)
      g.restore()
    }
    g.save()
    g.globalAlpha = Math.min(1, (a + b) * 1.9)
    g.drawImage(sky, 371, 229)
    g.restore()
    joint(left, 342, 590, -0.082 * a, -3 * a, -29 * a)
    joint(right, 551, 590, 0.074 * b, 1 * b, -27 * b)
    for (let i = 0; i < 2; i++) {
      const k = i === 0 ? -1 : 1,
        soft = lift(t - 0.165 - i * 0.055)
      joint(feathers[i], 445 + 104 * k, 635, k * 0.055 * soft, 4 * k * soft, -9 * soft)
    }
    const look = gate(t, 0.12, 0.49) - 0.16 * gate(t, 0.67, 0.28) - 0.84 * gate(t, 1.9, 0.47)
    const back = gate(t, 2.76, 0.37) - gate(t, 4.19, 0.54)
    const breath = 0.5 - 0.5 * Math.cos((t * 4 * Math.PI) / 6.1)
    const settle = gate(t, 0, 0.36) - gate(t, 0.36, 0.36) + gate(t, 2.8, 0.3) - gate(t, 3.1, 0.41)
    joint(breast, 443, 745, 0, 0, -5 * breath, 1 + 0.026 * breath)
    joint(
      (ctx) => {
        face(ctx)
        blink(ctx, t)
      },
      445,
      586,
      -0.312 * look + 0.216 * back,
      -10 * look + 8 * back,
      6 * settle - 6 * breath - 3 * look,
      1 + 0.038 * breath,
    )
    g.restore()
  }
}

// Preserve the hairline arch of the blue plate as the evening shadow passes.
function evening(g: Ink, t: number) {
  const phase = t % 6.1,
    twilight = pulse(phase, 0, 1.45, 4.85, 1.25)
  g.save()
  g.beginPath()
  g.moveTo(117, 374)
  g.quadraticCurveTo(117, 355, 137, 342)
  g.lineTo(170, 316)
  g.bezierCurveTo(331, 184, 552, 181, 721, 317)
  g.lineTo(775, 351)
  g.lineTo(779, 836)
  g.quadraticCurveTo(779, 858, 758, 876)
  g.lineTo(134, 876)
  g.quadraticCurveTo(118, 864, 117, 839)
  g.closePath()
  g.clip()
  g.globalAlpha = twilight
  const shade = g.createLinearGradient(0, 210, 0, 877)
  shade.addColorStop(0, '#15263970')
  shade.addColorStop(0.47, '#11253b42')
  shade.addColorStop(0.89, '#16243a83')
  shade.addColorStop(1, '#16243a00')
  g.fillStyle = shade
  g.fillRect(114, 200, 670, 680)
  // A small flock banks round the left turret, its spacing gradually opening.
  for (const [delay, dy, size] of [
    [0, 6, 1.13],
    [0.38, 31, 0.74],
    [0.71, 8, 0.88],
    [1.42, 44, 0.62],
  ]) {
    const p = (phase - delay) / 2.94
    if (p < 0 || p > 1) continue
    const a = sin(p * PI),
      x = 104 + 631 * p,
      y = 470 - 149 * p - 131 * a + dy + 9 * sin(10 * p + size * 2)
    const angle = -0.26 - 0.53 * cos(p * PI)
    const flap = sin(2 * PI * (p * 5.2 + size))
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.scale(size * (1.12 - 0.48 * p), size * (1.12 - 0.48 * p))
    g.globalAlpha = pulse(p, 0, 0.1, 0.73, 0.24)
    g.fillStyle = '#152736'
    for (const side of [-1, 1]) {
      g.save()
      g.scale(side, 1)
      const tip = 12 * flap - 4 + side * 3 * sin(p * 8)
      g.beginPath()
      g.moveTo(-1, 0)
      g.quadraticCurveTo(9, tip * 0.74 - 6, 14, tip * 0.84 - 1)
      g.lineTo(22, tip)
      g.lineTo(14, tip * 0.77 + 2)
      g.quadraticCurveTo(9, tip * 0.9 + 1, 1, 3)
      g.closePath()
      g.fill()
      g.restore()
    }
    g.beginPath()
    g.ellipse(0.2, 1, 2.8, 5, -0.29, 0, 2 * PI)
    g.fill()
    g.restore()
  }
  g.restore()
}

function entrance(g: Ink, t: number) {
  // A strip of lamplight falls over the doorstep as the door opens.
  const door = pulse(t % 6.1, 0.87, 0.99, 3.68, 1.3)
  if (door <= 0) return
  g.save()
  g.globalAlpha = door * 0.89
  const w = 29 * door
  const glow = g.createRadialGradient(494, 813, 2, 494, 813, 86)
  glow.addColorStop(0, '#ffd0808c')
  glow.addColorStop(1, '#f1bc5600')
  g.fillStyle = glow
  g.fillRect(402, 723, 184, 179)
  g.beginPath()
  g.moveTo(479, 794)
  g.quadraticCurveTo(483, 787, 479 + w, 791)
  g.lineTo(479 + w, 822)
  g.lineTo(479, 822)
  g.closePath()
  g.fillStyle = '#ffe1a2'
  g.fill()
  for (let j = 0; j <= 7; j++) {
    const x = 479
    line(g, '#dcb778', 1, x, 796 + 3.4 * j, 480 + w * 0.6, 795 + 3.4 * j, 479 + w, 796 + 3.4 * j)
  }
  for (let i = 0; i < 19; i++) {
    const d = i / 18,
      x = 478 - 80 * d
    g.globalAlpha = door * (1 - d) * 0.92
    line(
      g,
      '#ffe5aa',
      2.25,
      x + 4 * sin(10 * i),
      824 + 3 * i,
      x + w * 0.5,
      824 + 3.15 * i,
      x + w * (1 + 2 * d),
      824 + 3.2 * i,
    )
  }
  g.restore()
}

// The engine and lamp advance on a common perspective axis. Exhaust and
// cylinder steam have independent motion relative to the stationery.
function locomotive(g: Ink, t: number, print?: Print) {
  if (!print) return
  const phase = t % 6.1
  const approach = pulse(phase, 0, 1.84, 4.65, 1.45)
  const alive = pulse(phase, 0, 0.31, 5.68, 0.42)
  g.save()
  g.beginPath()
  g.moveTo(131, 573)
  g.bezierCurveTo(136, 140, 730, 102, 777, 529)
  g.lineTo(777, 828)
  g.lineTo(676, 888)
  g.lineTo(633, 910)
  g.lineTo(256, 909)
  g.lineTo(213, 891)
  g.lineTo(131, 829)
  g.closePath()
  g.clip()
  const k = 1 + 0.039 * approach + 0.0024 * sin(15 * t) * alive
  const dx = (sin(11 * t) * 1.8 + sin(6 * t)) * alive
  const dy = 1.48 * cos(13 * t) * alive - 5 * approach
  g.save()
  g.translate(448 + dx, 579 + dy)
  g.scale(k, k)
  g.translate(-448, -579)
  // Trace the boiler, stack, cab and cowcatcher, leaving the sky untouched.
  g.beginPath()
  g.moveTo(419, 282)
  g.lineTo(476, 278)
  g.lineTo(510, 284)
  g.lineTo(512, 305)
  g.lineTo(501, 328)
  g.lineTo(501, 360)
  g.lineTo(526, 377)
  g.lineTo(522, 409)
  g.lineTo(650, 434)
  g.lineTo(635, 467)
  g.lineTo(668, 477)
  g.lineTo(637, 516)
  g.lineTo(637, 640)
  g.lineTo(697, 696)
  g.lineTo(689, 785)
  g.lineTo(661, 798)
  g.lineTo(662, 936)
  g.lineTo(222, 936)
  g.lineTo(222, 801)
  g.lineTo(197, 777)
  g.lineTo(204, 668)
  g.lineTo(256, 641)
  g.lineTo(270, 439)
  g.lineTo(250, 424)
  g.lineTo(377, 404)
  g.lineTo(379, 372)
  g.lineTo(400, 360)
  g.lineTo(400, 322)
  g.lineTo(385, 290)
  g.closePath()
  g.save()
  g.clip()
  g.globalAlpha = alive
  g.drawImage(print.paper, 910 + 185, 267, 525, 674, 185, 267, 525, 674)
  g.restore()
  const intensity = (0.72 + 0.22 * approach + 0.06 * sin(t * 8)) * alive
  g.globalAlpha = intensity
  const lamp = g.createRadialGradient(451, 435, 3, 451, 435, 110)
  lamp.addColorStop(0, '#fff8d9')
  lamp.addColorStop(0.18, '#ffe7adf5')
  lamp.addColorStop(0.4, '#ffcc7a88')
  lamp.addColorStop(0.41, '#ffba642c')
  lamp.addColorStop(1, '#ffcc8000')
  g.fillStyle = lamp
  g.fillRect(333, 325, 232, 220)
  g.lineWidth = 1
  for (let j = 0; j < 4; j++) {
    g.strokeStyle = '#9b3e252e'
    g.beginPath()
    g.arc(450, 435, 12 + 7 * j, t + j, t + j + 4)
    g.stroke()
  }
  g.restore()
  // Coarse plumes roll out at axle level. Each curl is made up of small
  // groups of parallel lines interrupted by the previous impression.
  for (let side of [-1, 1])
    for (let j = 0; j < 3; j++) {
      const a = (t * 0.54 + j / 3 + (side === 1 ? 0.16 : 0)) % 1
      const d = 234 + 76 * a,
        y = 712 - 170 * a * a + 8 * sin(10 * a + j)
      const x = 447 + side * d
      g.globalAlpha = alive * pulse(a, 0, 0.18, 0.41, 0.59) * 0.93
      g.drawImage(print.vapour, x - 55 - a * 37, y - 37 - 45 * a, 110 + 74 * a, 74 + 90 * a)
    }
  g.restore()
  g.save()
  g.globalAlpha = alive
  steam(g, t * 1.35, print, alive)
  g.restore()
}

function ship(g: Ink, t: number, print?: Print) {
  if (!print) return
  const phase = t % 6.1,
    sail = pulse(phase, 0, 0.36, 5.74, 0.36)
  const swell = (t * PI * 4) / 6.1
  const dx = sin(swell * 0.5) * 17,
    dy = 5 * sin(swell)
  const k = 1 + 0.18 * (0.5 - 0.5 * cos(swell * 0.5))
  g.save()
  g.globalAlpha = sail
  // A clean patch of adjoining cliff, under the mast and rigging.
  g.drawImage(print.fjord, 375, 525)
  g.save()
  g.beginPath()
  g.rect(346, 495, 246, 262 + dy)
  g.clip()
  g.translate(471 + dx, 755 + dy)
  g.rotate(0.115 * sin(swell) + 0.019 * sin(swell * 2))
  g.scale(k, k)
  g.translate(-471, -755)
  g.drawImage(print.vessel, 396, 542)
  g.restore()
  // The dark column of reflected rigging breaks up on the swell.
  for (let j = 0; j < 17; j++) {
    const u = j / 17
    g.globalAlpha = sail * (1 - u) * 0.63
    const wobble = dx + (6 + u * 7) * sin(swell * 2 + u * 16)
    g.drawImage(print.vessel, 14, 210 - j * 4, 123, 4, 410 + wobble, 755 + dy + 4 * j, 123, 4.26)
  }
  for (let j = 0; j < 10; j++) {
    const y = 754 + dy + j * 2.95
    g.globalAlpha = sail * (1 - j / 11) * (0.42 + 0.16 * sin(j * 11 + swell))
    const offset = dx + sin(13 * j + swell) * 12
    const x = 443 + offset + 24 * sin(j * 8 + swell),
      span = 26 - j * 1.2
    line(g, '#dfba98', 1.7, x - span, y, x, y + sin(t + j), x + span, y - 0.75)
    line(g, '#f7d79d', 1.4, 489 + offset, y + 1, 496 + offset, y + 2, 517 + offset - j, y)
  }
  g.restore()
}

function castle(g: Ink, time: number) {
  evening(g, time)
  entrance(g, time)
  // One lamplighter, different floors. The narrow unlit bars are the mullions.
  const t = time % 6.1
  for (const [x, y, w, h, start, end] of [
    [249, 478, 8, 24, 0.85, 3.6],
    [352, 476, 14, 23, 0.03, 2.8],
    [322, 683, 26, 49, 0.3, 4.85],
    [482, 641, 10, 24, 0.71, 4.73],
    [629, 622, 10, 24, 1.61, 5.44],
    [682, 367, 9, 22, 2.14, 4.61],
    [439, 455, 11, 26, 0.46, 3.1],
    [439, 393, 10, 23, 1.13, 4.7],
    [440, 326, 11, 21, 2.16, 4.4],
    [623, 432, 10, 31, 1.24, 5.1],
  ]) {
    const flame = pulse(t, start, 0.34, end, 0.48)
    if (flame <= 0) continue
    g.save()
    g.translate(x, y)
    g.transform(1, -0.055, -0.035, 1, 0, 0)
    g.globalAlpha = flame * (0.91 + 0.031 * sin(12 * t + x) + 0.043 * sin(6 * t + y))
    const spill = g.createRadialGradient(
      w / 2,
      h * 0.55,
      2,
      w / 2,
      h * 0.55,
      Math.min(39, h * 1.63),
    )
    spill.addColorStop(0, '#ffd98ea0')
    spill.addColorStop(0.52, '#ffc16832')
    spill.addColorStop(1, '#fadd8f00')
    g.fillStyle = spill
    g.fillRect(-36, -32, 86, 89)
    const light = g.createLinearGradient(0, 0, 0, h)
    light.addColorStop(0, '#c2884c')
    light.addColorStop(0.42, '#ffe8a8')
    light.addColorStop(0.83, '#fff2c9')
    light.addColorStop(1, '#db984e')
    g.fillStyle = light
    for (const col of [0, 1]) {
      const l = col * (w * 0.5 + 0.75)
      g.fillRect(l, 0, w * 0.5 - 0.75, h * 0.32)
      g.fillRect(l, h * 0.32 + 1.8, w * 0.5 - 0.75, h * 0.68 - 1.8)
    }
    for (let j = 1; j < h; j += 3.8) line(g, '#793c2a65', 0.8, 0, j, w * 0.45, j - 0.3, w, j + 0.18)
    g.restore()
  }
}

// Use three soft-edged impressions of the actual engraved steam for
// successive billows. No filters or deformation of the underlying plate.
function prepare(paper: HTMLImageElement) {
  function cut(n: number, x: number, y: number, w: number, h: number, inner: number) {
    const c = create(w, h),
      g = context(c)
    g.drawImage(paper, 910 + x, (n >> 1) * 1120 + y, w, h, 0, 0, w, h)
    g.globalCompositeOperation = 'destination-in'
    g.scale(w / 2, h / 2)
    const mask = g.createRadialGradient(1, 1, inner, 1, 1, 1)
    mask.addColorStop(0, 'black')
    mask.addColorStop(1, 'transparent')
    g.fillStyle = mask
    g.fillRect(0, 0, 2, 2)
    return c
  }
  const vapour = create(142, 110),
    v = context(vapour)
  v.drawImage(paper, 910 + 120, 586, 132, 110, 0, 0, 142, 110)
  v.fillStyle = '#fce6c070'
  v.fillRect(0, 0, 142, 110)
  for (let i = 0; i < 18; i++) {
    const y = 44 + i * 3
    line(v, '#fbe2bb', 2.6, 12, y, 41, y - 44, 105, y - 20)
    line(v, '#ac574177', 1.3, 12, y + 2, 39, y - 41, 98, y - 16)
  }
  function soften(c: Ink, w: number, h: number, r: number) {
    c.save()
    c.globalCompositeOperation = 'destination-in'
    c.scale(w * 0.5, h * 0.5)
    const grad = c.createRadialGradient(1, 1, r, 1, 1, 1)
    grad.addColorStop(0, 'black')
    grad.addColorStop(1, 'transparent')
    c.fillStyle = grad
    c.fillRect(0, 0, 2, 2)
    c.restore()
  }
  soften(v, 142, 110, 0.18)
  const fjord = create(194, 264),
    f = context(fjord)
  // Rebuild the distant shadow behind the ship from the surrounding ink.
  for (let i = 0; i < 10; i++) {
    f.save()
    f.translate(20 * (i + (i % 2)), 0)
    f.scale(i % 2 ? -1 : 1, 1)
    f.drawImage(paper, 910 + 396, 1120 + 525, 20, 235, 0, 0, 20, 264)
    f.restore()
  }
  f.fillStyle = '#44183745'
  f.fillRect(0, 0, 194, 264)
  soften(f, 194, 264, 0.81)
  const vessel = create(156, 227),
    b = context(vessel)
  b.translate(-396, -542)
  b.beginPath()
  b.moveTo(463, 550)
  b.lineTo(481, 550)
  b.lineTo(482, 576)
  b.lineTo(492, 579)
  b.lineTo(486, 598)
  b.lineTo(508, 603)
  b.lineTo(505, 623)
  b.lineTo(535, 639)
  b.lineTo(510, 658)
  b.lineTo(530, 674)
  b.lineTo(506, 703)
  b.lineTo(509, 755)
  b.lineTo(433, 755)
  b.lineTo(438, 699)
  b.lineTo(413, 673)
  b.lineTo(436, 660)
  b.lineTo(412, 635)
  b.lineTo(440, 624)
  b.lineTo(439, 601)
  b.lineTo(459, 597)
  b.lineTo(452, 578)
  b.lineTo(462, 577)
  b.closePath()
  b.clip()
  b.drawImage(paper, 910 + 396, 1120 + 542, 156, 227, 396, 542, 156, 227)

  return {
    paper,
    vapour,
    vessel,
    fjord,
    owl: prepareOwl(paper),
    puffs: [
      cut(1, 462, 254, 96, 62, 0.26),
      cut(1, 510, 282, 104, 84, 0.37),
      cut(1, 546, 291, 126, 90, 0.27),
    ],
    cliff: cut(3, 420, 428, 96, 23, 0.76),
  }
}

function steam(g: Ink, time: number, print: Print, alive: number) {
  if (!print) return
  g.save()
  g.beginPath()
  g.moveTo(402, 277)
  g.quadraticCurveTo(486, 267, 501, 303)
  g.lineTo(501, 383)
  g.lineTo(735, 422)
  g.lineTo(750, 393)
  g.bezierCurveTo(678, 290, 574, 242, 458, 242)
  g.quadraticCurveTo(426, 245, 402, 267)
  g.clip()
  for (let i = 0; i < 4; i++) {
    const p = ((time + i * 0.95) % 3.8) / 3.8
    const x = 450 + 272 * p,
      y = 275 + 109 * p - 11 * sin(PI * p) - 23 * sin(8 * p + i * 2)
    const opacity = alive * pulse(p, 0, 0.1, 0.65, 0.35)
    const width = 120 + 64 * p,
      h = 82 + 76 * p
    g.globalAlpha = 0.96 * opacity
    g.drawImage(print.puffs[i % 3], x - width / 2, y - h * 0.5, width, h)
    g.globalAlpha = 0.67 * opacity
    g.drawImage(
      print.puffs[2],
      x - width * 0.38,
      y - h * 0.19 + 6 * sin(17 * p),
      width * 0.92,
      h * 0.72,
    )
    // A few broken, pale strokes peel away from the upper margin of each puff.
    for (let j = -1; j < 3; j++) {
      const a = x - 30 + sin(2 * j) * 5,
        b = y - h * 0.24 + j * 3.7
      g.globalAlpha = 0.59 * opacity * (0.75 + 0.25 * cos(j))
      line(g, '#f8dfbb', 1.65, a, b, x, b - 11 + 6 * sin(14 * p), x + 32 - j * 4, b + 9)
      line(g, '#772023', 1.8, a + 5, b + 2, x, b - 9 + 6 * sin(14 * p), x + 31 - j * 4, b + 11)
    }
  }
  g.restore()
}
function owl(g: Ink, t: number, print?: Print) {
  if (print) print.owl(g, t, blink)
}
function blink(g: Ink, time: number) {
  // A short closing stroke, a pause, a slower return. Keep the two eyes
  // just out of phase. The hatch marks disappear under the rim of the eye.
  for (const [x, y, angle, lag] of [
    [410.6, 581, -0.13, 0],
    [479.6, 580, -0.27, 0.022],
  ]) {
    const t = (time + 6.1 - lag) % 6.1
    const shut =
      pulse(t, 0.19, 0.115, 0.39, 0.185) +
      pulse(t, 2.87, 0.13, 3.11, 0.22) +
      0.72 * pulse(t, 3.5, 0.1, 3.61, 0.16)
    if (shut <= 0) continue
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.beginPath()
    g.ellipse(0, 0, 13.65, 13.3, 0, 0, PI * 2)
    g.clip()
    // Both lids meet at the same slightly bowed seam.
    for (const side of [-1, 1]) {
      const rim = side * 14.6 * (1 - shut) - 1.3 * shut
      const curve = shut * 5.7
      g.save()
      g.beginPath()
      g.moveTo(-15, rim)
      g.quadraticCurveTo(0, rim + curve, 15, rim)
      g.lineTo(15, side * 16)
      g.lineTo(-15, side * 16)
      g.closePath()
      g.clip()
      g.fillStyle = side < 0 ? '#345443' : '#506249'
      g.fillRect(-16, -16, 32, 32)
      for (let i = -16; i < 18; i += 2.45) {
        const y0 = rim + curve * 0.48 * (1 - (i / 15) ** 2)
        line(
          g,
          '#e8dcb86d',
          1.17,
          i,
          y0 + side * (1.6 + sin(i)),
          i - 1,
          y0 + side * 5,
          i * 0.88 - 3,
          side * (10 + 3 * sin(i * 5)),
        )
        line(g, '#102e2798', 0.9, i + 1, y0, i + 1.1, y0 + side * 6, i * 0.87 - 2, side * 13)
      }
      g.restore()
      line(g, '#13372d', 2.6, -15, rim, 0, rim + curve, 15, rim)
      if (side < 0) line(g, '#c3c39b9c', 1, -14, rim - 2, 0, rim + curve - 2, 14, rim - 2)
    }
    g.restore()
  }
}

function voyage(g: Ink, time: number, paper?: Print) {
  // Reuse neighbouring cliff hatching behind the gull as it lifts.
  const t = time % 6.1,
    air = pulse(t, 0, 0.35, 5.4, 0.7)
  ship(g, t, paper)
  if (paper && air > 0) {
    g.save()
    g.globalAlpha = air
    g.drawImage(paper.cliff, 420, 410)
    g.restore()
    const phase = (2 * PI * t) / 6.1
    const lift = sin(phase * 0.5) ** 2
    const beat = sin(phase * 4) * (0.77 + 0.23 * cos(phase))
    g.save()
    g.globalAlpha = air * 0.96
    g.translate(466 + 92 * sin(phase) * lift, 423 - 57 * lift + beat * 4)
    g.rotate(-0.21 * sin(phase))
    g.scale(1 + 0.26 * lift, 1 + 0.26 * lift)
    for (const k of [-1, 1]) {
      g.save()
      g.scale(k, 1)
      const tip = -6 - 17 * beat + k * 1.2
      const joint = -6 - 7 * beat
      g.fillStyle = '#f2d4aa'
      g.beginPath()
      g.moveTo(-1, -2.2)
      g.bezierCurveTo(9, -2, 13, joint - 3, 22, joint - 1)
      g.quadraticCurveTo(29, joint + beat, 35, tip)
      g.quadraticCurveTo(30, joint + 4 + beat, 22, joint + 2)
      g.bezierCurveTo(15, joint + 1, 10, 3, 0, 4)
      g.closePath()
      g.fill()
      line(g, '#6a395584', 0.78, 3, 1, 12, joint + 2, 23, joint + 0.3)
      g.restore()
    }
    g.fillStyle = '#f6ddba'
    g.beginPath()
    g.ellipse(0, 2, 3.5, 4, 0, 0, 2 * PI)
    g.fill()
    g.restore()
  }
  // Small, broken reflections, confined to the water below the ship.
  for (let i = 0; i < 27; i++) {
    const p = (t / 1.525 + i * 0.38197) % 1
    const y = 766 + i * 3.72 + 3 * p + sin(8 * i) * 2
    const x = 466 + sin(i * 23) * 61 + 32 * cos(p * PI)
    const w = ((i % 5) + 1) * 8.5 * (0.15 + 0.56 * sin(PI * p))
    g.globalAlpha = air * sin(PI * p) ** 2 * (i % 4 === 0 ? 0.82 : 0.43)
    line(g, '#ecd1ac', 1.25 + (i % 3) * 0.57, x - w, y, x + 2, y + sin(i) * 1.5, x + w, y - 0.52)
    line(g, '#431f39', 1.8, x - w - 6, y + 2, x - 9, y + 3, x + 4, y + 2)
  }
  g.globalAlpha = 1
}

const draw = [castle, locomotive, owl, voyage]

// A stamp may be under the pointer, focused by keyboard, or briefly playing
// after a selection. Replacing the impression always discards its old ink.
export function bindLivingPost(canPlay: () => boolean) {
  const players = new Map<Element, Player>()
  const controller = new AbortController()
  const { signal } = controller
  const sheet = new Image()
  let print: Print | undefined
  const big = document.getElementById('big')
  const reverse = document.querySelector<HTMLElement>('.story')
  const art = big ? getComputedStyle(big).backgroundImage : 'none'
  const oldMask = reverse?.style.maskImage ?? ''
  const oldWebkitMask = reverse?.style.webkitMaskImage ?? ''
  if (art !== 'none') {
    if (reverse) reverse.style.maskImage = reverse.style.webkitMaskImage = art
    sheet.onload = () => {
      if (!signal.aborted && create(1, 1).getContext('2d')) print = prepare(sheet)
    }
    sheet.src = art.slice(4, -1).replace(/^["']|["']$/g, '')
  }
  for (const face of document.querySelectorAll<HTMLElement>('.stamp')) {
    const host = face.closest<HTMLElement>('.plate,.tray button') || face
    const key = host.closest('button')
    let canvas: HTMLCanvasElement | null = null,
      raf = 0,
      timer = 0,
      hovered = false,
      focused = false,
      until = 0
    const canStart = () =>
      !signal.aborted &&
      canPlay() &&
      !document.hidden &&
      !face.closest('[hidden],.plate.read,#home.play')
    const held = () => hovered || focused
    function stop() {
      window.clearTimeout(timer)
      cancelAnimationFrame(raf)
      canvas?.remove()
      canvas = null
      until = 0
    }
    function start() {
      if (canvas || !canStart()) return
      const n = Number(face.dataset.n || 0)
      if (!boxes[n]) return
      const [x, y, w, h] = boxes[n]
      const scale = face.id === 'big' ? 1 : 0.5
      const layer = create(Math.ceil(w * scale), Math.ceil(h * scale))
      const g = layer.getContext('2d')
      if (!g) return
      canvas = layer
      layer.setAttribute('aria-hidden', 'true')
      layer.className = 'moving-ink'
      Object.assign(layer.style, {
        left: (x / 910) * 100 + '%',
        top: (y / 1120) * 100 + '%',
        width: (w / 910) * 100 + '%',
        height: (h / 1120) * 100 + '%',
      })
      face.append(layer)
      g.scale(layer.width / w, layer.height / h)
      g.translate(-x, -y)
      const first = performance.now()
      let last = -Infinity,
        fade: number | null = null
      const paint = (now: number) => {
        if (!canStart()) return stop()
        if (held() || now < until) fade = null
        else if (fade == null) fade = now
        if (fade != null && now - fade >= 350) return stop()
        if (now - last >= 1000 / 35) {
          last = now
          g.clearRect(x, y, w, h)
          draw[n](g, Math.max(0, (now - first) / 1000), print)
          layer.style.opacity = fade == null ? '1' : String(1 - (now - fade) / 350)
        }
        raf = requestAnimationFrame(paint)
      }
      raf = requestAnimationFrame(paint)
    }
    function play(ms = 0) {
      stop()
      if (!canStart()) return
      const begin = () => {
        if (!canStart()) return
        until = performance.now() + 5950
        start()
      }
      if (ms) timer = window.setTimeout(begin, ms)
      else begin()
    }
    host.addEventListener(
      'pointerenter',
      (e) => {
        if (e.pointerType === 'touch') return
        hovered = true
        until = 0
        start()
      },
      { signal },
    )
    const leave = () => {
      hovered = false
    }
    host.addEventListener('pointerleave', leave, { signal })
    host.addEventListener('pointercancel', leave, { signal })
    key?.addEventListener(
      'focus',
      () => {
        if (key.matches(':focus-visible')) {
          focused = true
          start()
        }
      },
      { signal },
    )
    key?.addEventListener(
      'blur',
      () => {
        focused = false
      },
      { signal },
    )
    players.set(face, {
      play,
      stop,
      reset() {
        hovered = focused = false
        stop()
      },
    })
  }
  function reset() {
    players.forEach((p) => p.reset())
  }
  document.addEventListener('visibilitychange', reset, { signal })
  window.addEventListener('pagehide', reset, { signal })
  function dispose() {
    if (signal.aborted) return
    controller.abort()
    sheet.onload = null
    reset()
    print = undefined
    players.clear()
    if (reverse) {
      reverse.style.maskImage = oldMask
      reverse.style.webkitMaskImage = oldWebkitMask
    }
  }
  return {
    reset,
    play(face: Element | null, delay?: number) {
      if (face) players.get(face)?.play(delay)
    },
    stop(face: Element | null) {
      if (face) players.get(face)?.stop()
    },
    dispose,
  }
}

export type LivingPost = ReturnType<typeof bindLivingPost>
