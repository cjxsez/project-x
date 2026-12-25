/* Fine suspended gold. Water currents are sampled on a coarse grid, grains move
   independently in that current. The small points are splatted at subpixel
   coordinates to avoid flicker and stepping on large / low-DPI displays. */

type Jet = {
  x: number
  y: number
  r: number
  start: number
  life: number
  rot: number
  pop: number
  dx: number
  dy: number
}
type Eddy = [x: number, y: number, radius: number, phase: number, spin: number]

// There is one background per page. The envelope can be opened before
// a canvas is available, or with canvas rendering disabled.
let onTurn: ((bounds: DOMRect) => void) | undefined

export function goldTurn(bounds: DOMRect): void {
  onTurn?.(bounds)
}

export function setupGold(glass: HTMLCanvasElement): () => void {
  const context = glass.getContext('2d', { alpha: false })
  if (!context) return () => {}
  const ctx = context
  const controller = new AbortController()
  const { signal } = controller
  const touch = window.matchMedia('(pointer: coarse)')
  let interval = 15.7
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
  let motion = !preference.matches,
    frame = 0,
    last = 0,
    time = 0,
    seed = 0
  // Field dimensions are simulation units. Canvas dimensions are raster pixels.
  let fieldWidth: number,
    fieldHeight: number,
    width: number,
    height: number,
    cssWidth: number,
    cssHeight: number,
    pixelScale: number,
    energy: number,
    grainRadius: number,
    compact: boolean,
    count: number
  let px: Float32Array, py: Float32Array, homeX: Float32Array, homeY: Float32Array
  let phase: Float32Array,
    power: Float32Array,
    depth: Float32Array,
    age: Float32Array,
    life: Float32Array
  let film: ImageData, rgba: Uint8ClampedArray, bg: Uint8ClampedArray
  let gridX: Float32Array, gridY: Float32Array, columns: number, rows: number
  let eddy: Eddy[]
  const jets: Jet[] = [],
    cell = 15,
    TAU = Math.PI * 2
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const normal = () => random() + random() + random() + random() - 2
  function setup() {
    const box = glass.getBoundingClientRect()
    const w = box.width || innerWidth
    const h = box.height || innerHeight
    const shortEdge = Math.min(w, h)
    compact = shortEdge <= 560
    interval = compact || touch.matches ? 30 : 15.7

    // Match the panel on phones, including 3x screens. Bound the two pixel
    // buffers on tablets and desktop monitors, where native can exceed 10 MP.
    const budget = compact || touch.matches ? 4_200_000 : 2_300_000
    const d = Math.min(Math.max(1, window.devicePixelRatio || 1), Math.sqrt(budget / (w * h)))
    const nextWidth = Math.round(w * d)
    const nextHeight = Math.round(h * d)
    if (width === nextWidth && height === nextHeight && cssWidth === w && cssHeight === h) return
    cssWidth = w
    cssHeight = h
    width = glass.width = nextWidth
    height = glass.height = nextHeight
    fieldWidth = Math.max(530, Math.min(1950, (900 * width) / height))
    if (compact) fieldWidth = Math.min(1950, (530 * w) / shortEdge)
    fieldHeight = (fieldWidth * height) / width
    pixelScale = width / fieldWidth
    energy = Math.min(3.2, Math.max(0.87, pixelScale * (1.32 + 0.27 * Math.max(pixelScale - 1, 0))))
    // Keep a fleck about two thirds of a CSS pixel wide, with a crisp
    // core even on Retina screens. Its area spans at most 3 x 3 pixels.
    grainRadius = compact ? Math.min(1, Math.max(0.5, d * 0.34)) : 0.5
    if (compact) energy = 1.16 * Math.min(d, 3) ** 1.55
    columns = Math.ceil(fieldWidth / cell) + 2
    rows = Math.ceil(fieldHeight / cell) + 2
    gridX = new Float32Array(columns * rows)
    gridY = new Float32Array(columns * rows)
    film = ctx.createImageData(width, height)
    rgba = film.data
    bg = new Uint8ClampedArray(rgba.length)
    seed = 1906
    const falloffX = new Float32Array(width)
    for (let i = 0; i < width; i++) falloffX[i] = 5.75 * Math.exp(-7 * (i / width - 0.48) ** 2)
    for (let j = 0, k = 0; j < height; j++) {
      const falloffY = Math.exp(-7 * (j / height - 0.5) ** 2)
      for (let i = 0; i < width; i++) {
        const c = 13.05 + falloffX[i] * falloffY + random() * 0.85
        bg[k++] = c
        bg[k++] = c + 0.01
        bg[k++] = c + 2.06
        bg[k++] = 255
      }
    }
    seed = 77
    count = Math.round(Math.min(40600, Math.max(11700, fieldWidth * fieldHeight * 0.027)))
    px = new Float32Array(count)
    py = new Float32Array(count)
    homeX = new Float32Array(count)
    homeY = new Float32Array(count)
    phase = new Float32Array(count)
    power = new Float32Array(count)
    age = new Float32Array(count)
    life = new Float32Array(count)
    depth = new Float32Array(count)
    eddy = []
    for (let i = 0; i < 23; i++)
      eddy.push([
        fieldWidth * random(),
        fieldHeight * random(),
        86 + random() * 145,
        random() * TAU,
        (i % 2 ? 1 : -1) * (0.18 + 0.53 * random()),
      ])
    const bands = [
      [0.025, 0.77, 0.47, 0.37, -0.4, 0.095],
      [0.192, 0.53, 0.38, 0.16, -0.8, 0.085],
      [0.177, 0.22, 0.49, 0.125, 0.36, 0.06],
      [0.84, 0.31, 0.2, 0.48, 0.52, 0.105],
      [0.937, 0.47, 0.345, 0.12, -0.65, 0.116],
      [0.83, 0.75, 0.445, 0.235, -1.38, 0.105],
      [0.61, 0.85, 0.52, 0.16, 0.18, 0.06],
      [0.51, 0.16, 0.61, 0.12, -0.42, 0.04],
      [0.07, 0.94, 0.46, 0.105, 0.17, 0.041],
      [0.43, 0.53, 0.69, 0.62, -1.5, 0.075],
    ]
    const portrait = compact && h > w
    const span = portrait ? fieldWidth * 1.38 : fieldHeight
    const spin = [
      [0.16, 0.52, 0.195, 3.6],
      [0.81, 0.33, 0.218, -3.6],
      [0.892, 0.7, 0.171, 3.8],
      [0.27, 0.18, 0.13, -2],
      [0.19, 0.82, 0.21, -2.9],
      [0.62, 0.84, 0.167, -2.7],
    ]
    for (let i = 0; i < 13; i++)
      spin.push([
        random(),
        random(),
        0.048 + 0.119 * random(),
        (i % 2 ? 1 : -1) * (random() * 2.8 + 1.2),
      ])
    for (let i = 0; i < count; i++) {
      const pick = random()
      let x = fieldWidth * random(),
        y = fieldHeight * random(),
        strength = 326
      if (pick > 0.055) {
        const band = bands[Math.floor(random() * bands.length)]
        strength = (0.62 + band[5] * 5.6) * 259
        const a = normal() * band[2] * 0.43 * span,
          b = normal() * band[3] * 0.64 * span * (0.23 + random() ** 2)
        x = band[0] * fieldWidth + a * Math.cos(band[4]) - b * Math.sin(band[4])
        y = band[1] * fieldHeight + a * Math.sin(band[4]) + b * Math.cos(band[4])
        if (pick < 0.46) {
          const side = pick < 0.23
          const t = random() * 1.83 - 0.89,
            dir = side ? 1 : -1
          const blur = 0.02 + 0.02 * Math.sin(t * 8) + 0.018 * random()
          if (portrait) {
            // Follow the exposed space above and below the envelope.
            x = fieldWidth * ((side ? 0.38 : 0.62) + 0.6 * t + blur * normal())
            y =
              fieldHeight * ((side ? 0.79 : 0.21) - 0.11 * t) +
              span * (dir * 0.065 * Math.sin(4 * t) + blur * normal())
          } else {
            x =
              fieldWidth * (side ? 0.135 : 0.865) +
              (dir * 0.04 * t + blur * normal() + 0.072 * Math.sin(3.7 * t)) * fieldHeight
            y = fieldHeight * ((side ? 0.6 : 0.45) + 0.35 * t + 0.65 * blur * normal())
          }
        }
        for (let l = 0; l < spin.length; l++) {
          let e = spin[l],
            dx = x - fieldWidth * e[0],
            dy = y - fieldHeight * e[1],
            r = e[2] * span
          let t = e[3] * Math.exp(-(dx * dx + dy * dy) / (r * r))
          x += dx * (Math.cos(t) - 1) - dy * Math.sin(t)
          y += dy * (Math.cos(t) - 1) + dx * Math.sin(t)
        }
      }
      homeX[i] = px[i] = ((x % fieldWidth) + fieldWidth) % fieldWidth
      homeY[i] = py[i] = ((y % fieldHeight) + fieldHeight) % fieldHeight
      depth[i] = 0.82 + 0.26 * random()
      phase[i] = TAU * random()
      life[i] = 6.8 + (i % 4) * 0.32 + 0.006 * random()
      age[i] = ((i % 4) + 0.31 + random() * 0.32) * 0.25 * life[i]
      power[i] = strength * (0.12 + random() ** 3) * (0.67 + 0.59 * random())
    }
    jets.length = 0
    draw(0)
  }
  function currents() {
    for (let j = 0, k = 0; j < rows; j++) {
      let y = j * cell
      for (let i = 0; i < columns; i++, k++) {
        let x = i * cell
        gridX[k] =
          4 * Math.sin(0.54 * time + y * 0.047 + x * 0.019) +
          7 * Math.cos(y * 0.029 - 0.5 * time) +
          4 * Math.sin(x * 0.061 - y * 0.052 - 0.45 * time)
        gridY[k] =
          -2 * Math.sin(0.54 * time + y * 0.047 + x * 0.019) +
          6 * Math.sin(x * 0.03 - 0.38 * time) +
          4.7 * Math.sin(x * 0.061 - y * 0.052 - 0.45 * time) -
          2.9
      }
    }
    for (const e of eddy) {
      let p = e[3] + time * 0.23
      vortex(
        e[0] + Math.sin(p) * 63,
        e[1] + Math.cos(p) * 80,
        e[2],
        e[4] * (0.7 + 0.58 * Math.sin(p * 2)),
        0,
        0,
        0,
      )
    }
    for (let i = jets.length - 1; i >= 0; i--) {
      let q = jets[i],
        t = time - q.start
      if (t > q.life) {
        jets.splice(i, 1)
        continue
      }
      const f = Math.exp((-t * 3.6) / q.life)
      vortex(
        q.x,
        q.y,
        q.r * (1 + t * 0.47),
        q.rot * f,
        q.dx * f,
        q.dy * f,
        q.pop * f * Math.exp(-t * 7.2),
      )
    }
  }
  function vortex(
    x: number,
    y: number,
    r: number,
    rot: number,
    vx: number,
    vy: number,
    expand: number,
  ) {
    let b = r * 2.52,
      x0 = Math.max(0, Math.floor((x - b) / cell)),
      x1 = Math.min(columns, Math.ceil((x + b) / cell))
    let y0 = Math.max(0, Math.floor((y - b) / cell)),
      y1 = Math.min(rows, Math.ceil((y + b) / cell))
    let r2 = 1 / (r * r)
    for (let j = y0; j < y1; j++) {
      let dy = j * cell - y
      for (let i = x0, k = j * columns + i; i < x1; i++, k++) {
        let dx = i * cell - x,
          a = Math.exp(-(dx * dx + dy * dy) * r2)
        gridX[k] += a * (vx - rot * dy + dx * expand)
        gridY[k] += a * (vy + rot * dx + dy * expand)
      }
    }
  }
  function spot(pos: number, brightness: number) {
    rgba[pos] += brightness
    rgba[pos + 1] += brightness * 0.851
    rgba[pos + 2] += brightness * 0.598
  }
  // Weight by the exact overlap of the grain with each physical pixel.
  // This avoids both soft enlarged dots and the shimmer of rounded positions.
  function grain(x: number, y: number, strength: number) {
    const ix = Math.round(x),
      iy = Math.round(y)
    const edge = grainRadius - 0.5
    const left = Math.max(0, edge - (x - ix))
    const right = Math.max(0, edge + (x - ix))
    const middle = 2 * grainRadius - left - right
    const top = Math.max(0, edge - (y - iy))
    const bottom = Math.max(0, edge + (y - iy))
    const center = 2 * grainRadius - top - bottom
    const level = strength / (4 * grainRadius * grainRadius)
    const row = width * 4
    const p = (ix + iy * width) * 4
    spot(p - row - 4, left * top * level)
    spot(p - row, middle * top * level)
    spot(p - row + 4, right * top * level)
    spot(p - 4, left * center * level)
    spot(p, middle * center * level)
    spot(p + 4, right * center * level)
    spot(p + row - 4, left * bottom * level)
    spot(p + row, middle * bottom * level)
    spot(p + row + 4, right * bottom * level)
  }
  function draw(dt: number) {
    time += dt
    currents()
    rgba.set(bg)
    const drift = 1 / cell
    for (let i = 0; i < count; i++) {
      let x = px[i],
        y = py[i],
        a = (age[i] += dt)
      if (a > life[i] || x < 0 || y < 0 || x >= fieldWidth || y >= fieldHeight) {
        age[i] = 0
        px[i] = homeX[i]
        py[i] = homeY[i]
        continue
      }
      let u = x * drift,
        v = y * drift,
        j = (u | 0) + (v | 0) * columns
      u -= u | 0
      v -= v | 0
      const l = (1 - u) * (1 - v),
        m = u * (1 - v),
        n = (1 - u) * v,
        k = u * v
      const dx =
        (l * gridX[j] + m * gridX[j + 1] + n * gridX[j + columns] + k * gridX[j + columns + 1]) *
        depth[i]
      const dy =
        (l * gridY[j] + m * gridY[j + 1] + n * gridY[j + columns] + k * gridY[j + columns + 1]) *
        depth[i]
      px[i] += dx * dt
      py[i] += dy * dt
      x *= pixelScale
      y *= pixelScale
      if (x < 1 || x > width - 2 || y < 1 || y > height - 2) continue
      const fade = Math.min(1, a * 0.93, (life[i] - a) * 0.74)
      const glint = Math.sin(phase[i] + time * 1.1 + dx * 0.019 + dy * 0.013)
      const strength =
        fade *
        power[i] *
        energy *
        (0.57 + 0.31 * glint + 0.32 * (glint * glint) * (glint * glint) * (glint * glint))
      if (grainRadius > 0.5) {
        grain(x, y, strength)
        continue
      }
      const j0 = ((x | 0) + (y | 0) * width) * 4
      x -= x | 0
      y -= y | 0
      if (compact) {
        x *= x * (3 - 2 * x)
        y *= y * (3 - 2 * y)
      }
      spot(j0, (1 - x) * (1 - y) * strength)
      spot(j0 + 4, x * (1 - y) * strength)
      spot(j0 + width * 4, (1 - x) * y * strength)
      spot(j0 + width * 4 + 4, x * y * strength)
    }
    ctx.putImageData(film, 0, 0)
  }
  function play(t: number) {
    frame = 0
    if (!motion || document.hidden) return
    if (!last || t - last > interval) {
      draw(last ? Math.min(0.05, (t - last) * 0.001) : 0)
      last = t
    }
    frame = requestAnimationFrame(play)
  }
  function set(on: boolean) {
    motion = !!on
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    last = 0
    if (motion && !document.hidden) frame = requestAnimationFrame(play)
  }
  let mx = 0,
    my = 0,
    when = 0
  function disturb(e: PointerEvent) {
    if (!motion) return
    const x = (e.clientX / cssWidth) * fieldWidth,
      y = (e.clientY / cssHeight) * fieldHeight,
      click = e.type === 'pointerdown'
    if (!click && e.timeStamp - when < 29) return
    if (!click && (!when || e.timeStamp - when > 275)) {
      mx = x
      my = y
      when = e.timeStamp
      return
    }
    let dx = x - mx,
      dy = y - my,
      v = Math.hypot(dx, dy) || 1
    let impulse = Math.min(12, 176 / v)
    if (click) {
      jets.push({
        x,
        y,
        r: 95,
        start: time,
        life: 2.6,
        rot: (random() < 0.5 ? 1 : -1) * 6,
        pop: 5,
        dx: 0,
        dy: 0,
      })
      for (let i = 0; i < Math.min(1950, count * 0.072); i++) {
        const j = Math.floor(random() * count),
          t = random() * TAU,
          d = (0.15 + random() ** 2) * 42
        px[j] = x + d * Math.sin(t) + normal() * 8
        py[j] = y + d * Math.cos(t) + normal() * 8
        age[j] = 1.8
      }
    } else if (v > 1) {
      jets.push({
        x,
        y,
        r: 76,
        start: time,
        life: 1.1,
        rot: Math.sin(time * 2) * 1.43,
        pop: 0,
        dx: dx * impulse,
        dy: dy * impulse,
      })
    }
    if (jets.length > 18) jets.shift()
    mx = x
    my = y
    when = e.timeStamp
  }
  // When paper moves, displace grains along the two edges of the envelope.
  function turn(box: DOMRect) {
    if (!motion) return
    for (const side of [-1, 1]) {
      const x = ((box.left + box.width * (side === 1 ? 0.98 : 0.02)) / cssWidth) * fieldWidth
      const y = ((box.top + box.height * 0.58) / cssHeight) * fieldHeight
      jets.push({
        x,
        y,
        r: 114,
        start: time,
        life: 2.55,
        rot: side * 3.8,
        pop: 1.6,
        dx: side * 92,
        dy: -84,
      })
      for (let i = 0; i < Math.floor(count * 0.038); i++) {
        const j = Math.floor(random() * count),
          u = random() - 0.5
        px[j] = x + normal() * 19 + side * 14 * Math.cos(5 * u)
        py[j] = y + ((u * box.height) / cssHeight) * fieldHeight
        age[j] = life[j] - 2.25
      }
    }
  }
  window.addEventListener('pointermove', disturb, { passive: true, signal })
  window.addEventListener('pointerdown', disturb, { passive: true, signal })
  // Observe the canvas itself. A keyboard or browser toolbar changing
  // the visual viewport must not reset the simulation or stretch the image.
  const observer = new ResizeObserver(setup)
  observer.observe(glass)
  window.addEventListener('resize', setup, { signal })
  document.addEventListener('visibilitychange', () => set(motion), { signal })
  preference.addEventListener('change', (e) => set(!e.matches), { signal })
  setup()
  set(motion)
  onTurn = turn

  return () => {
    controller.abort()
    observer.disconnect()
    cancelAnimationFrame(frame)
    if (onTurn === turn) onTurn = undefined
  }
}
