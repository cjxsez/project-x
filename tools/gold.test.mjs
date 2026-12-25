import assert from 'node:assert/strict'
import test from 'node:test'
import { setupGold } from '../src/gold.ts'

test('gold stays at phone pixel density across rotation and address bar changes', (t) => {
  // Exercise the actual rasterizer in reduced motion mode, with one frame per layout.
  const bounds = { width: 390, height: 844 }
  const screen = Object.assign(new EventTarget(), {
    devicePixelRatio: 3,
    matchMedia: () => Object.assign(new EventTarget(), { matches: true }),
  })
  let observe
  let painted = 0
  let pixels
  const canvas = {
    getBoundingClientRect: () => bounds,
    getContext: () => ({
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }),
      putImageData: ({ data }) => {
        painted++
        pixels = data
      },
    }),
  }
  const env = {
    window: screen,
    document: new EventTarget(),
    cancelAnimationFrame() {},
    ResizeObserver: class {
      constructor(callback) {
        observe = callback
      }
      observe() {}
      disconnect() {
        observe = undefined
      }
    },
  }
  for (const [key, value] of Object.entries(env)) {
    const prev = Object.getOwnPropertyDescriptor(globalThis, key)
    globalThis[key] = value
    t.after(() => {
      if (prev) Object.defineProperty(globalThis, key, prev)
      else delete globalThis[key]
    })
  }
  const stop = setupGold(canvas)
  const extent = () => [canvas.width, canvas.height]
  assert.deepEqual(extent(), [1170, 2532])
  let glints = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] > 140 && pixels[i] > pixels[i + 2]) glints++
  }
  assert.ok(glints > 100, 'a still frame should contain distinct gold grains')

  screen.dispatchEvent(new Event('resize'))
  observe()
  assert.equal(painted, 1, 'a resizing browser toolbar must leave the current frame intact')
  Object.assign(bounds, { width: 844, height: 390 })
  observe()
  assert.deepEqual(extent(), [2532, 1170])
  Object.assign(bounds, { width: 430, height: 932 })
  screen.dispatchEvent(new Event('resize'))
  assert.deepEqual(extent(), [1290, 2796])
  screen.devicePixelRatio = 4
  observe()
  assert.ok(canvas.width * canvas.height <= 4_205_000, 'keep large buffers bounded')
  screen.devicePixelRatio = 2
  Object.assign(bounds, { width: 320, height: 568 })
  observe()
  assert.deepEqual(extent(), [640, 1136])
  stop()
  assert.equal(observe, undefined)
  screen.dispatchEvent(new Event('resize'))
  assert.equal(painted, 5)
})
