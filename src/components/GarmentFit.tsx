import { useEffect, useRef, useState } from 'react'
import type { Mark, Marks, Part } from '@/data/garments'
import { garmentShape, isLength, measured, type PartCheck, type Shape } from '@/lib/fit'
import type { Product, StyleProfile } from '@/types'
import './garment-fit.css'

const NAME = { chest: 'Chest', waist: 'Waist', hips: 'Hips', sleeve: 'Sleeve', inseam: 'Inseam' }

/** The drawings' own box, and how finely the resized one is painted. */
const W = 400, H = 500, CX = 200
const RES = 2.5
/** Height of each painted row, in canvas pixels. */
const ROW = 5
const TWEEN_MS = 320

type Scales = Partial<Record<Part, number>>

/** Eases each part from the size on screen to the one just chosen. */
function useTween(target: Scales): Scales {
  const [now, setNow] = useState<Scales>(() =>
    Object.fromEntries(Object.keys(target).map((k) => [k, 1])))
  const at = useRef(now)
  const key = JSON.stringify(target)
  useEffect(() => {
    const to: Scales = JSON.parse(key)
    const from = at.current
    const parts = Object.keys(to) as Part[]
    const show = (t: number) => {
      const e = 1 - (1 - t) ** 3
      at.current = Object.fromEntries(parts.map((k) => [k, (from[k] ?? 1) + (to[k]! - (from[k] ?? 1)) * e]))
      setNow(at.current)
    }
    if (parts.every((k) => from[k] === to[k])) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { show(1); return }
    let frame = 0
    let start: number | undefined
    const step = (ms: number) => {
      start ??= ms
      const t = Math.min(1, (ms - start) / TWEEN_MS)
      show(t)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [key])
  return now
}

/** How the drawing stretches: sideways by an amount that varies down the garment, and downward. */
function warpFor(marks: Marks, scales: Scales) {
  const parts = Object.keys(scales) as Part[]
  const widths = parts.filter((p) => marks[p] && !isLength(p))
    .map((p) => ({ y: marks[p]![1], k: scales[p]! })).sort((a, b) => a.y - b.y)
  const long = parts.find((p) => marks[p] && isLength(p))
  const top = long ? marks[long]![1] : 0
  const ky = long ? scales[long]! : 1

  /** Sideways scale at a height of the original drawing. */
  const kx = (y: number) => {
    if (!widths.length) return 1
    const i = widths.findIndex((w) => w.y >= y)
    if (i === 0) return widths[0].k
    if (i < 0) return widths[widths.length - 1].k
    const [a, b] = [widths[i - 1], widths[i]]
    return a.k + ((b.k - a.k) * (y - a.y)) / (b.y - a.y)
  }
  const down = (y: number) => (y > top ? top + (y - top) * ky : y)
  const up = (y: number) => (y > top ? top + (y - top) / ky : y)
  const line = ([x1, y1, x2, y2]: Mark): Mark =>
    [CX + (x1 - CX) * kx(y1), down(y1), CX + (x2 - CX) * kx(y2), down(y2)]
  return { kx, down, up, line }
}
type Warp = ReturnType<typeof warpFor>

function paint(canvas: HTMLCanvasElement, art: HTMLCanvasElement, warp: Warp) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (let y = 0; y < canvas.height; y += ROW) {
    const from = warp.up(y / RES) * RES
    const to = Math.min(art.height, warp.up((y + ROW) / RES) * RES)
    if (to <= from) break
    const w = art.width * warp.kx((from + to) / 2 / RES)
    ctx.drawImage(art, 0, from, art.width, to - from, (canvas.width - w) / 2, y, w, ROW)
  }
}

/** The shopper on the garment's scale: sides of the body, and where wrist or ankle falls. */
function bodyLines(marks: Marks, shape: Shape, warp: Warp): string {
  const known = (Object.keys(shape) as Part[]).filter((p) => marks[p] && shape[p]!.body)
  const sides = known.filter((p) => !isLength(p)).map((p) => {
    const [x1, y, x2] = marks[p]!
    return { y: warp.down(y), half: ((x2 - x1) / 2) * shape[p]!.body! }
  }).sort((a, b) => a.y - b.y)

  let d = ''
  if (sides.length) {
    const first = sides[0], last = sides[sides.length - 1]
    const pts = [{ ...first, y: first.y - 22 }, ...sides, { ...last, y: last.y + 60 }]
    for (const s of [-1, 1]) {
      d += pts.map((p, i) => {
        const x = CX + s * p.half
        if (!i) return `M${x} ${p.y}`
        const a = pts[i - 1], mid = (a.y + p.y) / 2
        return `C${CX + s * a.half} ${mid} ${x} ${mid} ${x} ${p.y}`
      }).join('')
    }
  }
  for (const p of known.filter(isLength)) {
    const [x1, y1, x2, y2] = marks[p]!
    const [a, b, c, e] = warp.line(marks[p]!)
    const len = Math.hypot(c - a, e - b)
    const [ux, uy] = [(c - a) / len, (e - b) / len]
    const reach = Math.hypot(x2 - x1, y2 - y1) * shape[p]!.body!
    const [x, y] = [a + ux * reach, b + uy * reach]
    d += `M${x + uy * 26} ${y - ux * 26}L${x - uy * 26} ${y + ux * 26}`
  }
  return d
}

/**
 * A garment at the chosen size, with its fit chalked on. The cloth is resized
 * from its own measurements and the shopper is drawn on the same scale, so the
 * picture always agrees with the fit check. The same facts are given in words
 * beside it, so the lines are hidden from screen readers.
 */
export default function GarmentFit({ p, size, profile, who = 'You', checks = [] }: {
  p: Product; size: string | null; profile: StyleProfile; checks?: PartCheck[]
  /** Whose outline is drawn. */
  who?: string
}) {
  const marks = p.marks
  const shape = marks ? garmentShape(p, size, profile) : null
  const scales = useTween(Object.fromEntries(
    Object.entries(shape ?? {}).map(([k, v]) => [k, v.worn])))
  const warp = warpFor(marks ?? {}, scales)

  const img = useRef<HTMLImageElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  // Painted once at full quality; every frame is then cut from this copy.
  const [art, setArt] = useState<HTMLCanvasElement | null>(null)
  const resizable = Boolean(shape)
  useEffect(() => {
    if (!resizable || !img.current) return
    const el = img.current
    let gone = false
    el.decode().then(() => {
      if (gone) return
      const copy = document.createElement('canvas')
      copy.width = W * RES
      copy.height = H * RES
      copy.getContext('2d')?.drawImage(el, 0, 0, copy.width, copy.height)
      setArt(copy)
    }).catch(() => { /* The plain picture stays. */ })
    return () => { gone = true }
  }, [resizable, p.image])
  useEffect(() => {
    if (art && canvas.current) paint(canvas.current, art, warp)
  }, [art, scales]) // eslint-disable-line react-hooks/exhaustive-deps

  // Compared with the shopper when we can; otherwise the garment's own figures.
  const labels: { part: Part; tone: string; text: string }[] = checks.length
    ? checks.map((c) => ({ part: c.part, tone: c.tone, text: c.short }))
    : shape && size
      ? (Object.keys(shape) as Part[]).map((part) => ({ part, tone: 'note', text: measured(shape[part]!.cm, profile.units) }))
      : []
  const you = checks.length && shape && marks ? bodyLines(marks, shape, warp) : ''

  return (
    <div className="gfit">
      <img ref={img} src={p.image} alt={p.name} className={art ? 'drawn' : undefined} />
      {resizable && <canvas ref={canvas} width={W * RES} height={H * RES} aria-hidden />}
      {marks && !!labels.length && (
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
          {you && <g className="you"><path className="edge" d={you} /><path d={you} /></g>}
          {labels.map((c) => {
            const m = marks[c.part]
            if (!m) return null
            const [x1, y1, x2, y2] = warp.line(m)
            const text = `${NAME[c.part]} ${c.text}`
            const w = text.length * 7.3 + 20
            // Upright lines carry their label beside them, clear of the cloth.
            const upright = Math.abs(y2 - y1) > Math.abs(x2 - x1)
            const lx = Math.min(396 - w / 2, Math.max(4 + w / 2, upright ? (x1 + x2) / 2 + 30 : 200))
            // Lower on a piece with a waist label, which would sit level with it.
            const ly = upright ? y1 + (y2 - y1) * (c.part === 'sleeve' && marks.waist ? 0.82 : 0.66) : (y1 + y2) / 2
            // End ticks at right angles to the line, like a tape held at both ends.
            const len = Math.hypot(x2 - x1, y2 - y1)
            const [nx, ny] = [(-(y2 - y1) / len) * 7, ((x2 - x1) / len) * 7]
            const line = `M${x1} ${y1}L${x2} ${y2}M${x1 - nx} ${y1 - ny}L${x1 + nx} ${y1 + ny}M${x2 - nx} ${y2 - ny}L${x2 + nx} ${y2 + ny}`
            return (
              <g key={c.part} className={c.tone}>
                <path className="edge" d={line} />
                <path d={line} />
                <rect x={lx - w / 2} y={ly - 13} width={w} height="26" rx="13" />
                <text x={lx} y={ly + 4.7}>{text}</text>
              </g>
            )
          })}
        </svg>
      )}
      {you && <p className="gfit-key" aria-hidden>{who}</p>}
    </div>
  )
}
