// Generates the PWA/app icon PNGs from scratch (no image dependencies): a small raster
// painter + a hand-rolled PNG encoder using Node's built-in zlib (deflate + crc32).
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outDir = join(__dirname, '..', 'public', 'icons')
mkdirSync(outDir, { recursive: true })

const BG = [11, 15, 20] // #0b0f14
const ACCENT = [61, 214, 192] // #3dd6c0
const ACCENT_DIM = [42, 184, 164] // #2ab8a4

class Canvas {
  constructor(size) {
    this.size = size
    this.data = new Uint8ClampedArray(size * size * 4)
  }
  set(x, y, [r, g, b, a = 255]) {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return
    const i = (y * this.size + x) * 4
    const existingA = this.data[i + 3] / 255
    const srcA = a / 255
    const outA = srcA + existingA * (1 - srcA)
    if (outA === 0) return
    for (let c = 0; c < 3; c++) {
      const src = [r, g, b][c]
      const dst = this.data[i + c]
      this.data[i + c] = (src * srcA + dst * existingA * (1 - srcA)) / outA
    }
    this.data[i + 3] = outA * 255
  }
  fill(color) {
    for (let y = 0; y < this.size; y++) for (let x = 0; x < this.size; x++) this.set(x, y, color)
  }
}

function distToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax
  const aby = by - ay
  const apx = px - ax
  const apy = py - ay
  const lenSq = abx * abx + aby * aby
  let t = lenSq > 0 ? (apx * abx + apy * aby) / lenSq : 0
  t = Math.max(0, Math.min(1, t))
  const cx = ax + t * abx
  const cy = ay + t * aby
  return Math.hypot(px - cx, py - cy)
}

function strokePolyline(canvas, points, thickness, color) {
  const size = canvas.size
  let minX = size, minY = size, maxX = 0, maxY = 0
  for (const [x, y] of points) {
    minX = Math.min(minX, x - thickness)
    minY = Math.min(minY, y - thickness)
    maxX = Math.max(maxX, x + thickness)
    maxY = Math.max(maxY, y + thickness)
  }
  for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(size - 1, Math.ceil(maxY)); y++) {
    for (let x = Math.max(0, Math.floor(minX)); x <= Math.min(size - 1, Math.ceil(maxX)); x++) {
      let best = Infinity
      for (let i = 0; i < points.length - 1; i++) {
        const [ax, ay] = points[i]
        const [bx, by] = points[i + 1]
        best = Math.min(best, distToSegment(x + 0.5, y + 0.5, ax, ay, bx, by))
      }
      if (best <= thickness / 2) {
        const edge = thickness / 2 - best
        const alpha = Math.min(1, edge + 0.5) // soft 1px antialias
        canvas.set(x, y, [...color, Math.round(alpha * 255)])
      }
    }
  }
}

function fillCircle(canvas, cx, cy, r, color) {
  const size = canvas.size
  for (let y = Math.max(0, Math.floor(cy - r - 1)); y <= Math.min(size - 1, Math.ceil(cy + r + 1)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r - 1)); x <= Math.min(size - 1, Math.ceil(cx + r + 1)); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
      if (d <= r) {
        const alpha = d > r - 1 ? Math.max(0, r - d) : 1
        canvas.set(x, y, [...color, Math.round(alpha * 255)])
      }
    }
  }
}

function strokeCircle(canvas, cx, cy, r, thickness, color) {
  const size = canvas.size
  for (let y = Math.max(0, Math.floor(cy - r - thickness)); y <= Math.min(size - 1, Math.ceil(cy + r + thickness)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r - thickness)); x <= Math.min(size - 1, Math.ceil(cx + r + thickness)); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
      if (Math.abs(d - r) <= thickness / 2) {
        canvas.set(x, y, [...color, 255])
      }
    }
  }
}

/** Draws the PacketScope mark (a radar sweep arc + a packet "pulse" waveform) scaled to fit a `contentFraction` of the canvas. */
function drawMark(canvas, contentFraction) {
  const size = canvas.size
  const cx = size / 2
  const cy = size / 2
  const R = (size * contentFraction) / 2

  strokeCircle(canvas, cx, cy, R, Math.max(2, size * 0.018), ACCENT_DIM)

  // Packet pulse waveform across the middle, like an oscilloscope trace.
  const w = R * 1.5
  const h = R * 0.55
  const left = cx - w / 2
  const points = [
    [left, cy],
    [left + w * 0.18, cy],
    [left + w * 0.3, cy - h],
    [left + w * 0.42, cy + h],
    [left + w * 0.54, cy - h * 0.5],
    [left + w * 0.64, cy],
    [left + w, cy],
  ]
  strokePolyline(canvas, points, Math.max(3, size * 0.045), ACCENT)

  // A node dot at each end, like packet endpoints.
  fillCircle(canvas, left, cy, size * 0.028, ACCENT)
  fillCircle(canvas, left + w, cy, size * 0.028, ACCENT)
}

function encodePNG(canvas) {
  const { size, data } = canvas
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0 // filter: none
    raw.set(Buffer.from(data.buffer, y * stride, stride), y * (stride + 1) + 1)
  }
  const idatData = deflateSync(raw, { level: 9 })

  function chunk(type, body) {
    const typeBuf = Buffer.from(type, 'ascii')
    const len = Buffer.alloc(4)
    len.writeUInt32BE(body.length, 0)
    const crcInput = Buffer.concat([typeBuf, body])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(crcInput) >>> 0, 0)
    return Buffer.concat([len, typeBuf, body, crc])
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idatData), chunk('IEND', Buffer.alloc(0))])
}

function makeIcon(size, { maskable = false } = {}) {
  const canvas = new Canvas(size)
  canvas.fill(BG)
  drawMark(canvas, maskable ? 0.52 : 0.72)
  return encodePNG(canvas)
}

for (const size of [192, 512]) {
  writeFileSync(join(outDir, `icon-${size}.png`), makeIcon(size))
  writeFileSync(join(outDir, `icon-maskable-${size}.png`), makeIcon(size, { maskable: true }))
}
console.log('Generated icons in', outDir)
