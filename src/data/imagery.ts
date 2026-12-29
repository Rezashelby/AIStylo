/**
 * Garment drawings, generated as inline SVG rather than fetched, so the
 * catalogue renders offline and nothing depends on a CDN.
 *
 * Every product has its own drawing on a clear background: cards supply the
 * plate behind it, and looks lay several pieces out together. `marks` says
 * where to measure the garment, so the fit check can draw on it.
 *
 * Coordinates: a 400 × 500 box. Symmetric shapes are written as their right
 * half, with x as the distance from the centre line.
 */
import type { Part } from './garments'

/** A straight measuring line, x1 y1 x2 y2. */
export type Mark = [number, number, number, number]
export type Marks = Partial<Record<Part, Mark>>

interface Drawing { body: string; marks?: Marks }
interface Ink { base: string; seam: string; dark: string; light: string }

// ── Colour ────────────────────────────────────────────────────────────────

const channels = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
/** Blend a colour toward black (t < 0) or white (t > 0). */
const blend = (hex: string, t: number) =>
  `#${channels(hex)
    .map((v) => Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t))
    .map((v) => v.toString(16).padStart(2, '0')).join('')}`

function inkFor(base: string): Ink {
  const [r, g, b] = channels(base)
  const lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255
  return {
    base,
    // Seams need to show: lighter on dark cloth, darker on pale cloth.
    seam: lum < 0.3 ? blend(base, 0.34) : blend(base, lum > 0.8 ? -0.3 : -0.36),
    dark: blend(base, -0.34),
    light: blend(base, 0.2),
  }
}

// ── Drawing helpers ───────────────────────────────────────────────────────

const CX = 200
type Seg = ['L', number, number] | ['Q', number, number, number, number] | ['C', number, number, number, number, number, number]

/** A closed shape from its right half, top centre to bottom centre. */
function sym(start: [number, number], segs: Seg[]): string {
  let d = `M${CX + start[0]} ${start[1]}`
  const ends: [number, number][] = [start]
  for (const s of segs) {
    const n = s.slice(1) as number[]
    d += s[0] + n.map((v, i) => (i % 2 ? v : CX + v)).join(' ')
    ends.push([n[n.length - 2], n[n.length - 1]])
  }
  const last = ends[ends.length - 1]
  if (last[0]) d += `L${CX - last[0]} ${last[1]}`
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i], to = ends[i]
    const ctrl: number[] = s[0] === 'C' ? [s[3], s[4], s[1], s[2]] : s[0] === 'Q' ? [s[1], s[2]] : []
    d += s[0] + [...ctrl, ...to].map((v, k) => (k % 2 ? v : CX - v)).join(' ')
  }
  return `${d}Z`
}

/** The same art on both sides of the centre line. */
const both = (s: string) => `${s}<g transform="matrix(-1 0 0 1 400 0)">${s}</g>`

const line = (d: string, stroke: string, w = 1.6, extra = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
const stitch = (d: string, c: string, w = 1.2) => line(d, c, w, 'stroke-dasharray="4 3" opacity=".8"')
const dot = (x: number, y: number, r: number, fill: string, stroke = 'none') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}"/>`

type Cloth = 'plain' | 'rib' | 'knit' | 'twill' | 'stripe' | 'linen' | 'boucle'

const PATTERNS: Record<Exclude<Cloth, 'plain'>, (i: Ink) => string> = {
  rib: (i) => `<pattern id="t" width="7" height="8" patternUnits="userSpaceOnUse"><path d="M1.5 0V8" stroke="${i.dark}" stroke-width="2" opacity=".32"/><path d="M4.6 0V8" stroke="${i.light}" stroke-width="1.4" opacity=".4"/></pattern>`,
  knit: (i) => `<pattern id="t" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 1L3 4L6 1" fill="none" stroke="${i.light}" stroke-width="1" opacity=".3"/></pattern>`,
  twill: (i) => `<pattern id="t" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M-1 6L6 -1M-1 1L1 -1M4 6L6 4" stroke="${i.light}" stroke-width=".9" opacity=".34"/></pattern>`,
  stripe: () => `<pattern id="t" width="20" height="21" patternUnits="userSpaceOnUse"><rect width="20" height="7" y="7" fill="#F4F2EC"/></pattern>`,
  linen: (i) => `<pattern id="t" width="9" height="7" patternUnits="userSpaceOnUse"><path d="M0 2H6M3 5H9" stroke="${i.dark}" stroke-width=".8" opacity=".25"/><path d="M2 0V5M7 2V7" stroke="${i.light}" stroke-width=".8" opacity=".55"/></pattern>`,
  boucle: (i) => `<pattern id="t" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="${i.light}" opacity=".36"/><circle cx="6" cy="6" r="1.2" fill="${i.dark}" opacity=".26"/></pattern>`,
}

let clip = 0
/**
 * One panel of cloth: colour, weave, light across it, then folds that stay
 * inside its edge.
 */
function panel(d: string, i: Ink, opts: { cloth?: Cloth; folds?: string; fill?: string } = {}): string {
  const id = `c${clip++}`
  const { cloth = 'plain', folds = '', fill = i.base } = opts
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>
    <path d="${d}" fill="${fill}"/>
    ${cloth === 'plain' ? '' : `<path d="${d}" fill="url(#t)"/>`}
    <path d="${d}" fill="url(#lit)"/>
    ${folds ? `<g clip-path="url(#${id})"><g filter="url(#soft)" fill="none" stroke-linecap="round">${folds}</g></g>` : ''}
    <path d="${d}" fill="none" stroke="${i.seam}" stroke-width="1.3" stroke-linejoin="round" opacity=".75"/>`
}
const fold = (d: string, w = 9, o = 0.2) => `<path d="${d}" stroke="#000" stroke-width="${w}" opacity="${o}"/>`
const shine = (d: string, w = 9, o = 0.2) => `<path d="${d}" stroke="#fff" stroke-width="${w}" opacity="${o}"/>`

/** Right sleeve, hanging down; mirrored for the left. */
interface Arm { sh: number; y: number; pit: number; pitY: number; out: number; end: number; w: number; puff?: number }
const armPath = ({ sh, y, pit, pitY, out, end, w, puff = 0 }: Arm) =>
  `M${CX + sh - 10} ${y - 3}C${CX + sh + 16} ${y + 8} ${CX + sh + 26} ${y + 50} ${CX + out - 8 + puff} ${end - 110}L${CX + out} ${end}L${CX + out - w} ${end + 5}C${CX + out - w - 6 - puff} ${end - 90} ${CX + pit + 8} ${pitY + 40} ${CX + pit - 6} ${pitY}Z`

function sleeves(a: Arm, i: Ink, cloth: Cloth, cuff: 'rib' | 'shirt' | 'plain' = 'plain') {
  const folds = fold(`M${CX + a.sh + 6} ${a.y + 60}Q${CX + a.out - 26} ${a.end - 130} ${CX + a.out - a.w / 2 - 4} ${a.end - 30}`, 9, 0.16)
    + shine(`M${CX + a.sh + 14} ${a.y + 40}Q${CX + a.out - 12} ${a.end - 150} ${CX + a.out - 8} ${a.end - 40}`, 7, 0.13)
  const c = cuff === 'plain' ? ''
    : line(`M${CX + a.out + 1 - (cuff === 'rib' ? 1 : 2)} ${a.end - 20}L${CX + a.out - a.w} ${a.end - 15}`, i.seam, 1.5)
      + (cuff === 'shirt' ? dot(CX + a.out - 9, a.end - 8, 2.4, i.light, i.seam) : '')
  // Drawn as one flipped group so both sleeves share the same clip.
  return both(panel(armPath(a), i, { cloth, folds }) + c)
}
const armMark = (a: Arm): Mark => [CX + a.sh, a.y, CX + a.out - a.w / 2, a.end]

interface Body { neck: number; neckY: number; dip: number; sh: number; shY: number; pit: number; pitY: number; waist: number; waistY: number; hem: number; hemY: number; curve?: number }
const bodyPath = (b: Body) => sym([0, b.dip], [
  ['C', b.neck * 0.7, b.dip, b.neck, b.neckY + 14, b.neck, b.neckY],
  ['L', b.sh, b.shY],
  ['C', b.sh - 5, b.shY + 22, b.pit - 8, b.pitY - 18, b.pit, b.pitY],
  ['C', b.pit - 1, b.pitY + 40, b.waist, b.waistY - 30, b.waist, b.waistY],
  ['C', b.waist, b.waistY + 34, b.hem, b.hemY - 50, b.hem, b.hemY],
  ['Q', b.hem * 0.6, b.hemY + (b.curve ?? 5), 0, b.hemY + (b.curve ?? 5)],
])
const chestMark = (b: Body): Mark => [CX - b.pit + 3, b.pitY + 10, CX + b.pit - 3, b.pitY + 10]

const bodyFolds = (b: Body) =>
  fold(`M${CX - b.pit + 12} ${b.pitY + 8}Q${CX - 34} ${b.pitY + 70} ${CX - 40} ${b.hemY}`, 11, 0.13)
  + fold(`M${CX + b.pit - 10} ${b.pitY + 4}Q${CX + 44} ${b.pitY + 90} ${CX + 52} ${b.hemY}`, 12, 0.16)
  + shine(`M${CX - 12} ${b.pitY + 20}Q${CX - 20} ${b.waistY} ${CX - 10} ${b.hemY}`, 14, 0.1)

/** Inside of the garment, seen through the neck opening. */
const neckBack = (b: Body, i: Ink, rise = 8) =>
  `<path d="M${CX - b.neck} ${b.neckY}Q${CX} ${b.neckY - rise} ${CX + b.neck} ${b.neckY}Q${CX + b.neck} ${b.dip} ${CX} ${b.dip}Q${CX - b.neck} ${b.dip} ${CX - b.neck} ${b.neckY}Z" fill="${i.dark}"/>`

const buttons = (x: number, from: number, to: number, n: number, i: Ink, r = 3) =>
  Array.from({ length: n }, (_, k) => dot(x, from + ((to - from) * k) / (n - 1), r, i.light, i.seam)).join('')

/** Shirt collar with its stand, sitting on a neckline. */
const shirtCollar = (b: Body, i: Ink, drop = 34) =>
  neckBack(b, i, 14)
  + both(panel(`M${CX} ${b.dip + 3}L${CX + b.neck - 1} ${b.neckY - 13}Q${CX + b.neck + 9} ${b.neckY - 6} ${CX + b.neck + 14} ${b.neckY + 8}L${CX + 27} ${b.dip + drop - 6}Z`, i, { fill: blend(i.base, 0.05) }))

const ribNeck = (b: Body, i: Ink, w = 11) =>
  neckBack(b, i)
  + line(`M${CX - b.neck - 3} ${b.neckY + 1}C${CX - b.neck - 3} ${b.neckY + 20} ${CX - b.neck * 0.7} ${b.dip + 3} ${CX} ${b.dip + 3}S${CX + b.neck + 3} ${b.neckY + 20} ${CX + b.neck + 3} ${b.neckY + 1}`, i.seam, w)
  + line(`M${CX - b.neck - 3} ${b.neckY + 1}C${CX - b.neck - 3} ${b.neckY + 20} ${CX - b.neck * 0.7} ${b.dip + 3} ${CX} ${b.dip + 3}S${CX + b.neck + 3} ${b.neckY + 20} ${CX + b.neck + 3} ${b.neckY + 1}`, i.base, w - 2.4)

/** Coat or jacket front: overlap edge, lapels, and the lining behind. */
function lapels(b: Body, i: Ink, meet: number, wide: number, over = 0) {
  const lap = `M${CX + b.neck} ${b.neckY - 6}L${CX + b.neck + 14} ${b.neckY + 14}L${CX + wide - 8} ${b.neckY + 40}L${CX + wide - 14} ${b.neckY + 48}L${CX + wide + 2} ${b.neckY + 56}Q${CX + wide - 8} ${meet - 46} ${CX + over} ${meet}Z`
  const v = `M${CX - b.neck} ${b.neckY - 4}Q${CX} ${b.neckY - 16} ${CX + b.neck} ${b.neckY - 4}L${CX} ${meet}Z`
  return `<path d="${v}" fill="${i.dark}"/><path d="M${CX - b.neck} ${b.neckY - 4}Q${CX} ${b.neckY - 16} ${CX + b.neck} ${b.neckY - 4}Q${CX} ${b.neckY + 14} ${CX - b.neck} ${b.neckY - 4}Z" fill="${i.base}" stroke="${i.seam}" stroke-width="1"/>`
    + both(panel(lap, i, { fill: blend(i.base, 0.06) }))
}

// ── Tops ──────────────────────────────────────────────────────────────────

const TOP: Body = { neck: 34, neckY: 74, dip: 104, sh: 82, shY: 92, pit: 88, pitY: 168, waist: 84, waistY: 290, hem: 88, hemY: 408 }
const ARM: Arm = { sh: 82, y: 92, pit: 88, pitY: 168, out: 142, end: 392, w: 32 }

const blouse = (i: Ink): Drawing => {
  const b = { ...TOP, waist: 86, hem: 98, hemY: 418, dip: 128, curve: 12 }
  const a = { ...ARM, out: 150, end: 384, w: 36, puff: 9 }
  return {
    marks: { chest: chestMark(b), sleeve: armMark(a) },
    body: sleeves(a, i, 'plain', 'shirt')
      + panel(bodyPath(b), i, { folds: bodyFolds(b) + fold(`M172 190Q150 300 146 420`, 8, 0.12) + shine('M236 180Q256 300 250 420', 12, 0.24) })
      + line(`M200 130V428`, i.seam) + buttons(206, 160, 400, 6, i, 2.6)
      + shirtCollar(b, i, 40),
  }
}
const knitCrew = (i: Ink): Drawing => ({
  marks: { chest: chestMark(TOP), sleeve: armMark(ARM) },
  body: sleeves(ARM, i, 'knit', 'rib') + panel(bodyPath(TOP), i, { cloth: 'knit', folds: bodyFolds(TOP) })
    + line('M112 388Q200 396 288 388', i.seam) + ribNeck(TOP, i),
})
const bigShirt = (i: Ink): Drawing => {
  const b = { ...TOP, sh: 100, shY: 100, pit: 106, pitY: 190, waist: 106, hem: 108, hemY: 410, curve: 26, dip: 122 }
  const a = { ...ARM, sh: 100, y: 100, pit: 106, pitY: 190, out: 160, end: 382, w: 42 }
  return {
    marks: { chest: chestMark(b), sleeve: armMark(a) },
    body: sleeves(a, i, 'plain', 'shirt') + panel(bodyPath(b), i, { folds: bodyFolds(b) })
      + line('M193 124V434M208 124V434', i.seam, 1.2) + buttons(200.5, 152, 408, 6, i, 2.8)
      + line('M232 186H276V228L254 240L232 228Z', i.seam, 1.4) + line('M100 120Q200 138 300 120', i.seam, 1, 'opacity=".5"')
      + shirtCollar(b, i, 42),
  }
}
const tank = (i: Ink): Drawing => {
  const d = sym([0, 150], [
    ['C', 34, 150, 42, 122, 44, 78], ['L', 62, 78], ['C', 62, 128, 66, 150, 84, 172],
    ['C', 80, 230, 72, 260, 74, 300], ['C', 76, 340, 82, 370, 82, 412], ['Q', 40, 418, 0, 418],
  ])
  return {
    marks: { chest: [119, 184, 281, 184] },
    body: `<path d="M156 78Q200 112 244 78Q242 156 200 156Q158 156 156 78Z" fill="${i.dark}" opacity=".85"/>`
      + panel(d, i, { cloth: 'rib', folds: fold('M130 190Q142 300 134 420', 12, 0.14) + shine('M190 170Q180 300 190 420', 16, 0.12) })
      + line('M156 80C158 122 166 156 200 156S242 122 244 80', i.seam, 1.4) + line('M120 402Q200 410 280 402', i.seam),
  }
}
const breton = (i: Ink): Drawing => {
  const b = { ...TOP, neck: 48, neckY: 80, dip: 98 }
  return {
    marks: { chest: chestMark(b), sleeve: armMark(ARM) },
    body: sleeves(ARM, i, 'stripe') + panel(bodyPath(b), i, { cloth: 'stripe', folds: bodyFolds(b) }) + ribNeck(b, i, 8),
  }
}
const turtleneck = (i: Ink): Drawing => {
  const b = { ...TOP, neck: 30, neckY: 84, dip: 92, pit: 84, waist: 78, hem: 82 }
  const a = { ...ARM, pit: 84 }
  return {
    marks: { chest: chestMark(b), sleeve: armMark(a) },
    body: sleeves(a, i, 'plain') + panel(bodyPath(b), i, { folds: bodyFolds(b) })
      + panel('M168 48Q200 40 232 48Q236 72 238 92Q200 112 162 92Q164 72 168 48Z', i, {
        folds: fold('M160 66Q200 82 240 62', 5, 0.3) + fold('M160 84Q200 100 240 80', 5, 0.3) + shine('M164 74Q200 90 236 71', 4, 0.2),
      }),
  }
}

// ── Bottoms ───────────────────────────────────────────────────────────────

interface Legs { waist: number; top: number; hip: number; hipY: number; crotch: number; knee: number; hem: number; hemIn: number; end: number }
const legPath = (l: Legs) => sym([0, l.top], [
  ['L', l.waist, l.top - 3],
  ['C', l.waist + 8, l.top + 40, l.hip, l.hipY - 30, l.hip, l.hipY],
  ['C', l.hip, l.hipY + 60, l.knee, 300, l.hem, l.end],
  ['L', l.hemIn, l.end + 3],
  ['C', l.hemIn - 1, 340, 9, l.crotch + 50, 0, l.crotch],
])
const legMarks = (l: Legs): Marks => ({
  waist: [CX - l.waist, l.top + 8, CX + l.waist, l.top + 8],
  hips: [CX - l.hip + 1, l.hipY, CX + l.hip - 1, l.hipY],
  inseam: [CX + 6, l.crotch + 8, CX + l.hemIn + 5, l.end],
})
const legFolds = (l: Legs) =>
  fold(`M${CX - 14} ${l.crotch}Q${CX - 40} ${l.crotch + 50} ${CX - (l.hem + l.hemIn) / 2 - 8} ${l.end}`, 10, 0.14)
  + fold(`M${CX + 16} ${l.crotch}Q${CX + 34} ${l.crotch + 70} ${CX + l.hemIn + 12} ${l.end}`, 12, 0.2)
  + shine(`M${CX - l.hip + 22} ${l.hipY}Q${CX - l.knee + 12} 320 ${CX - l.hem + 14} ${l.end}`, 9, 0.12)
  + shine(`M${CX + l.hip - 24} ${l.hipY}Q${CX + l.knee - 16} 320 ${CX + l.hem - 18} ${l.end}`, 9, 0.12)
const waistband = (l: Legs, i: Ink, h = 18) =>
  line(`M${CX - l.waist - 3} ${l.top + h - 3}Q${CX} ${l.top + h + 3} ${CX + l.waist + 3} ${l.top + h - 3}`, i.seam, 1.6)
const fly = (l: Legs, i: Ink) => line(`M${CX} ${l.top + 18}V${l.crotch}`, i.seam) + line(`M${CX + 13} ${l.top + 18}Q${CX + 15} ${l.crotch - 34} ${CX} ${l.crotch - 20}`, i.seam, 1.2)

const wideLeg = (i: Ink): Drawing => {
  const l = { waist: 58, top: 46, hip: 84, hipY: 140, crotch: 178, knee: 96, hem: 112, hemIn: 14, end: 462 }
  return {
    marks: legMarks(l),
    body: panel(legPath(l), i, { cloth: 'twill', folds: legFolds(l) }) + waistband(l, i) + fly(l, i)
      + both(line('M226 65L240 160', i.seam, 1.3) + line('M242 65L252 130', i.seam, 1.3) + line('M240 160Q262 320 266 462', i.seam, 1.1, 'opacity=".7"') + line('M254 66L274 112', i.seam)),
  }
}
const denim = (i: Ink): Drawing => {
  const l = { waist: 60, top: 46, hip: 80, hipY: 138, crotch: 182, knee: 76, hem: 74, hemIn: 20, end: 460 }
  const g = '#C99A5B'
  return {
    marks: legMarks(l),
    body: panel(legPath(l), i, { cloth: 'twill', folds: legFolds(l) + shine('M164 230Q150 290 158 340', 26, 0.13) + shine('M238 230Q252 290 244 340', 26, 0.13) })
      + waistband(l, i, 20) + stitch('M141 50Q200 55 259 50', g) + stitch('M138 61Q200 67 262 61', g)
      + fly(l, i) + stitch('M211 66Q214 146 203 160', g)
      + both(line('M222 66Q228 102 270 100', i.seam) + stitch('M219 67Q226 106 271 104', g) + `<rect x="236" y="43" width="7" height="24" rx="1" fill="${i.base}" stroke="${g}" stroke-width=".9"/>` + stitch('M222 452L274 450', g))
      + dot(204, 56, 4, '#B98A4E', '#7d5a2c'),
  }
}
const midiSkirt = (i: Ink): Drawing => {
  const d = sym([0, 62], [['L', 56, 59], ['C', 62, 100, 76, 140, 88, 190], ['L', 128, 438], ['Q', 64, 452, 0, 452]])
  const pleats = [-104, -78, -52, -26, 0, 26, 52, 78, 104]
  return {
    marks: { waist: [144, 71, 256, 71], hips: [120, 160, 280, 160] },
    body: panel(d, i, {
      folds: pleats.map((x) => fold(`M${CX + x * 0.48 + 3} 84L${CX + x + 8} 452`, 8, 0.2) + shine(`M${CX + x * 0.48 - 5} 84L${CX + x - 8} 452`, 6, 0.2)).join(''),
    })
      + pleats.map((x) => line(`M${CX + x * 0.48} 84L${CX + x * 0.985} ${449 - Math.abs(x) * 0.09}`, i.seam, 1.1, 'opacity=".75"')).join('')
      + panel('M144 59Q200 66 256 59L258 82Q200 89 142 82Z', i),
  }
}
const cigarette = (i: Ink): Drawing => {
  const l = { waist: 56, top: 60, hip: 74, hipY: 148, crotch: 188, knee: 60, hem: 50, hemIn: 14, end: 430 }
  return {
    marks: legMarks(l),
    body: panel(legPath(l), i, { cloth: 'twill', folds: legFolds(l) }) + waistband(l, i, 16) + fly(l, i)
      + both(line('M232 78Q242 270 232 430', i.seam, 1.2) + line('M240 78L262 116', i.seam)),
  }
}
const drawstring = (i: Ink): Drawing => {
  const l = { waist: 60, top: 56, hip: 86, hipY: 144, crotch: 188, knee: 86, hem: 82, hemIn: 16, end: 452 }
  return {
    marks: legMarks(l),
    body: panel(legPath(l), i, { cloth: 'linen', folds: legFolds(l) + fold('M150 260Q170 276 186 262', 6, 0.16) + fold('M222 310Q246 326 272 308', 6, 0.16) })
      + waistband(l, i, 22) + Array.from({ length: 15 }, (_, k) => line(`M${146 + k * 7.7} 57V74`, i.seam, 1, 'opacity=".55"')).join('')
      + both(line('M246 80L272 126', i.seam)) + line('M200 78V188', i.seam, 1.2)
      + line('M196 68Q178 100 186 134M204 68Q224 98 214 140', '#F7F3EA', 3.4) + line('M196 68Q178 100 186 134M204 68Q224 98 214 140', i.seam, 0.8),
  }
}

// ── Dresses ───────────────────────────────────────────────────────────────

const slip = (i: Ink): Drawing => {
  const d = sym([0, 122], [
    ['Q', 26, 118, 50, 88], ['Q', 58, 118, 66, 138], ['C', 62, 180, 54, 200, 54, 222],
    ['C', 60, 262, 80, 290, 86, 340], ['L', 100, 464], ['Q', 50, 474, 0, 474],
  ])
  return {
    marks: { chest: [136, 146, 264, 146], hips: [120, 292, 280, 292] },
    body: both(line('M249 90Q242 56 226 34', i.base, 3) + line('M249 90Q242 56 226 34', i.seam, 0.8))
      + `<path d="M150 88Q200 112 250 88Q226 118 200 122Q174 118 150 88Z" fill="${i.dark}"/>`
      + panel(d, i, {
        folds: fold('M156 104Q200 156 244 104', 6, 0.22) + shine('M162 122Q200 170 238 122', 5, 0.24)
          + fold('M150 210Q190 320 156 470', 12, 0.18) + shine('M170 200Q214 320 190 470', 13, 0.22) + fold('M246 200Q222 330 246 470', 13, 0.2) + shine('M262 280Q258 380 274 460', 7, 0.18),
      }),
  }
}
const shirtDress = (i: Ink): Drawing => {
  const b: Body = { neck: 28, neckY: 40, dip: 78, sh: 66, shY: 54, pit: 70, pitY: 118, waist: 58, waistY: 210, hem: 104, hemY: 462, curve: 12 }
  const a: Arm = { sh: 66, y: 54, pit: 70, pitY: 118, out: 122, end: 262, w: 30 }
  return {
    marks: { chest: chestMark(b), hips: [122, 284, 278, 284], sleeve: armMark(a) },
    body: sleeves(a, i, 'plain', 'shirt')
      + panel(bodyPath(b), i, { folds: bodyFolds(b) + fold('M170 224Q150 340 136 470', 9, 0.18) + fold('M226 224Q240 340 258 470', 9, 0.18) + shine('M184 224Q176 350 166 470', 9, 0.3) })
      + line('M194 80V472M208 80V472', i.seam, 1.1) + buttons(201, 104, 190, 4, i, 2.4) + buttons(201, 246, 440, 6, i, 2.4)
      + panel('M141 202Q200 210 259 202L260 220Q200 228 140 220Z', i, { fill: blend(i.base, -0.05) })
      + panel('M190 206L208 206L206 224L192 224ZM204 222Q222 260 216 300L204 298Q208 260 196 224Z', i)
      + shirtCollar(b, i, 34),
  }
}
const columnDress = (i: Ink): Drawing => {
  const b: Body = { neck: 32, neckY: 34, dip: 54, sh: 60, shY: 46, pit: 62, pitY: 108, waist: 54, waistY: 200, hem: 68, hemY: 470 }
  const a: Arm = { sh: 60, y: 46, pit: 62, pitY: 108, out: 106, end: 278, w: 24 }
  return {
    marks: { chest: chestMark(b), waist: [148, 200, 252, 200], hips: [139, 288, 261, 288], sleeve: armMark(a) },
    body: sleeves(a, i, 'rib', 'rib') + panel(bodyPath(b), i, { cloth: 'rib', folds: bodyFolds(b) })
      + line('M132 456Q200 464 268 456', i.seam) + ribNeck(b, i, 9),
  }
}

// ── Outerwear ─────────────────────────────────────────────────────────────

const LONG: Body = { neck: 32, neckY: 44, dip: 60, sh: 82, shY: 60, pit: 90, pitY: 136, waist: 84, waistY: 236, hem: 106, hemY: 464 }
const LONG_ARM: Arm = { sh: 82, y: 60, pit: 90, pitY: 136, out: 146, end: 330, w: 38 }

const woolCoat = (i: Ink): Drawing => ({
  marks: { chest: chestMark(LONG), sleeve: armMark(LONG_ARM) },
  body: sleeves(LONG_ARM, i, 'twill') + panel(bodyPath(LONG), i, { cloth: 'twill', folds: bodyFolds(LONG) })
    + line('M170 206Q168 330 166 468', i.seam, 1.8)
    + both(line('M240 292L278 286', i.seam, 5) + line('M240 292L278 286', i.base, 2.4))
    + lapels(LONG, i, 206, 66, -14)
    + [214, 252, 290].map((y) => dot(182, y, 5, i.dark, i.seam) + dot(230, y - 1, 5, i.dark, i.seam)).join(''),
})
const trench = (i: Ink): Drawing => {
  const b = { ...LONG, sh: 90, pit: 98, waist: 80, hem: 112 }
  const a = { ...LONG_ARM, sh: 90, pit: 98, out: 154 }
  return {
    marks: { chest: chestMark(b), sleeve: armMark(a) },
    body: sleeves(a, i, 'twill') + both(line('M307 300L343 296M308 308L344 304', i.seam, 1.3))
      + panel(bodyPath(b), i, { cloth: 'twill', folds: bodyFolds(b) + fold('M160 252Q142 350 134 466', 10, 0.18) + fold('M244 252Q262 350 270 466', 10, 0.18) })
      + line('M168 200Q166 330 162 470', i.seam, 1.8)
      + `<path d="M232 88Q280 100 284 160L238 150Z" fill="${blend(i.base, -0.06)}" stroke="${i.seam}" stroke-width="1.2"/>`
      + lapels(b, i, 196, 64, -14) + both(panel('M242 52L288 66L285 77L240 62Z', i) + dot(246, 59, 2.4, i.dark))
      + [176, 212].map((y) => dot(184, y, 4.4, i.dark, i.seam) + dot(230, y, 4.4, i.dark, i.seam)).join('')
      + panel('M119 230Q200 240 281 230L282 250Q200 260 118 250Z', i, { fill: blend(i.base, -0.08) })
      + `<rect x="186" y="230" width="30" height="28" rx="3" fill="none" stroke="${i.dark}" stroke-width="5"/>`
      + panel('M216 236L262 262L256 306L244 302L246 270L214 252Z', i, { fill: blend(i.base, -0.05) })
      + both(line('M250 300L266 344', i.seam, 1.8)),
  }
}
const leather = (i: Ink): Drawing => {
  const b: Body = { ...TOP, neckY: 96, dip: 112, shY: 112, sh: 84, pit: 90, pitY: 186, waist: 82, waistY: 290, hem: 80, hemY: 366 }
  const a: Arm = { sh: 84, y: 112, pit: 90, pitY: 186, out: 148, end: 392, w: 34 }
  const zip = '#C9CDD3'
  return {
    marks: { chest: chestMark(b), sleeve: armMark(a) },
    body: sleeves(a, i, 'plain') + both(line('M318 392L336 330', zip, 2, 'stroke-dasharray="2 2"') + shine('M312 200Q328 270 326 330', 5, 0.3))
      + panel(bodyPath(b), i, { folds: bodyFolds(b) + shine('M140 210Q136 280 142 350', 9, 0.3) + shine('M252 200Q262 270 256 350', 8, 0.28) })
      + line('M118 346Q200 354 282 346', i.seam, 1.6) + lapels(b, i, 236, 70, 0)
      + line('M202 236L178 368', '#4b4542', 6) + line('M202 236L178 368', zip, 2.4, 'stroke-dasharray="2.4 2.4"')
      + both(line('M236 306L268 288', '#4b4542', 5) + line('M236 306L268 288', zip, 2, 'stroke-dasharray="2 2"'))
      + dot(258, 150, 2.6, zip) + dot(142, 150, 2.6, zip)
      + panel('M116 348Q200 356 284 348L283 368Q200 376 117 368Z', i) + `<rect x="222" y="350" width="22" height="20" rx="2" fill="none" stroke="${zip}" stroke-width="3"/>`,
  }
}
const cardigan = (i: Ink): Drawing => {
  const b: Body = { ...TOP, neckY: 66, dip: 80, sh: 94, shY: 88, pit: 104, pitY: 182, waist: 108, waistY: 300, hem: 94, hemY: 420 }
  const a: Arm = { ...ARM, sh: 94, y: 88, pit: 104, pitY: 182, out: 162, end: 374, w: 44 }
  const band = `M${CX - 34} 62Q200 50 ${CX + 34} 62Q232 160 ${CX + 9} 224V424H${CX - 9}V224Q168 160 ${CX - 34} 62Z`
  return {
    marks: { chest: chestMark(b), sleeve: armMark(a) },
    body: sleeves(a, i, 'boucle', 'rib') + panel(bodyPath(b), i, { cloth: 'boucle', folds: bodyFolds(b) })
      + `<path d="M168 63Q200 54 232 63Q226 150 200 212Q174 150 168 63Z" fill="${i.dark}"/>`
      + line(band.replace(`V424H${CX - 9}V224`, `V424M${CX - 9} 424V224`).replace('Z', ''), i.seam, 1.2)
      + line(`M166 63Q172 156 200 218M234 63Q228 156 200 218M200 218V424`, i.seam, 13) + line(`M166 63Q172 156 200 218M234 63Q228 156 200 218M200 218V424`, i.base, 10.6)
      + buttons(200, 238, 402, 5, { ...i, light: i.dark }, 4.4)
      + both(panel('M226 306H282V368Q254 374 226 368Z', i, { cloth: 'boucle' }) + line('M226 318H282', i.seam)),
  }
}

// ── Shoes: a pair, the far one behind ─────────────────────────────────────

const pair = (one: string, dx = 34, dy = -62) =>
  `<g transform="translate(${dx} ${dy})">${one}<g opacity=".16"><path d="M40 290H330V420H40Z" fill="none"/></g></g>${one}`

const loafer = (i: Ink): Drawing => ({
  body: pair(
    panel('M60 262Q66 244 92 248Q120 258 158 262Q186 266 216 284Q258 300 304 308Q334 314 334 336V344H56Q50 300 60 262Z', i, {
      folds: shine('M230 304Q280 312 316 326', 8, 0.32) + fold('M66 310Q180 330 320 338', 10, 0.2),
    })
    + `<path d="M72 256Q110 268 158 266Q176 268 190 276Q150 286 96 274Q78 270 72 256Z" fill="${blend(i.base, -0.55)}"/>`
    + panel('M158 264Q186 262 216 284Q210 306 188 316Q160 300 150 276Z', i, { fill: blend(i.base, 0.05) })
    + line('M190 316Q232 322 262 300', i.seam, 2) + stitch('M196 320Q238 326 268 303', i.seam)
    + `<path d="M54 343H336Q340 356 322 357H150V357H118V364H56Q52 354 54 343Z" fill="${blend(i.base, -0.6)}"/>`,
  ),
})
const pump = (i: Ink): Drawing => ({
  body: pair(
    `<path d="M66 268L78 372H88L98 300Z" fill="${blend(i.base, -0.3)}" stroke="${i.seam}" stroke-width="1"/>`
    + panel('M62 262Q70 222 92 226Q104 250 130 276Q160 308 206 316Q240 318 254 324Q300 342 344 362Q348 370 336 371H238Q196 364 160 332Q126 300 96 300Q66 296 62 262Z', i, {
      folds: shine('M220 330Q280 344 328 364', 7, 0.36) + shine('M80 240Q84 270 110 288', 6, 0.26) + fold('M96 296Q150 306 190 350', 9, 0.24),
    })
    + `<path d="M92 228Q106 252 132 277Q162 308 206 316Q226 317 238 320Q190 322 152 298Q112 270 92 228Z" fill="${blend(i.base, -0.45)}"/>`
    + line('M98 302Q128 304 160 334Q196 366 238 373H338', '#8C3B34', 3), 30, -78,
  ),
})
const sneaker = (i: Ink): Drawing => ({
  body: pair(
    panel('M58 250Q62 226 90 232Q112 244 142 234L168 226Q190 250 220 276Q256 296 300 302Q338 310 338 338H54Q48 290 58 250Z', i, {
      folds: shine('M250 302Q300 310 326 326', 9, 0.4) + fold('M60 326Q200 336 330 334', 9, 0.14),
    })
    + `<path d="M66 240Q100 256 142 240L166 230L172 240Q130 264 92 258Q72 254 66 240Z" fill="${blend(i.base, -0.4)}"/>`
    + line('M250 294Q240 316 256 338', i.seam, 1.8) + line('M150 338Q166 296 214 278', i.seam, 1.8) + line('M58 290Q90 292 104 338', i.seam, 1.8)
    + [0, 1, 2, 3].map((k) => line(`M${174 + k * 14} ${250 + k * 11}L${190 + k * 14} ${238 + k * 13}`, '#fff', 5) + line(`M${174 + k * 14} ${250 + k * 11}L${190 + k * 14} ${238 + k * 13}`, i.seam, 1)).join('')
    + `<path d="M50 334H340Q348 352 336 362H58Q46 356 50 334Z" fill="#FBFAF7" stroke="${i.seam}" stroke-width="1.3"/>` + stitch('M58 344H338', i.seam),
  ),
})
const ankleBoot = (i: Ink): Drawing => ({
  body: pair(
    `<path d="M62 330H122V382H70Q62 356 62 330Z" fill="${blend(i.base, -0.45)}" stroke="${i.seam}" stroke-width="1"/>`
    + panel('M70 150Q112 160 158 150Q160 206 174 244Q206 276 262 294Q318 306 324 340V352H62Q56 300 66 252Q74 200 70 150Z', i, {
      folds: shine('M88 170Q92 240 82 300', 10, 0.26) + shine('M210 288Q270 300 306 326', 9, 0.3) + fold('M160 236Q130 262 92 262', 7, 0.3) + fold('M172 252Q140 284 100 286', 6, 0.22),
    })
    + line('M136 157Q132 230 148 300', i.seam, 1.6) + line('M66 316Q150 300 222 352', i.seam, 1.5, 'opacity=".7"')
    + `<path d="M58 350H326Q330 364 316 365H196Q160 366 122 361H60Z" fill="${blend(i.base, -0.6)}"/>`, 40, -46,
  ),
})

// ── Bags ──────────────────────────────────────────────────────────────────

const GOLD = '#C6A15A'
const topHandle = (i: Ink): Drawing => ({
  body: line('M142 208Q138 96 200 96T258 208', i.seam, 15) + line('M142 208Q138 96 200 96T258 208', i.base, 12) + line('M146 200Q144 101 200 101', i.light, 2, 'opacity=".5"')
    + panel('M86 206Q200 196 314 206L334 396Q200 410 66 396Z', i, { cloth: 'twill', folds: shine('M120 220Q110 310 104 390', 14, 0.16) + fold('M300 214Q314 310 318 390', 16, 0.18) })
    + panel('M84 206Q200 196 316 206L306 290Q200 322 94 290Z', i, { cloth: 'twill', fill: blend(i.base, 0.05) }) + stitch('M92 214L101 285Q200 314 299 285L308 214', i.seam)
    + dot(142, 212, 6, GOLD, '#8d6f35') + dot(258, 212, 6, GOLD, '#8d6f35')
    + `<rect x="184" y="288" width="32" height="34" rx="4" fill="${GOLD}" stroke="#8d6f35"/><rect x="195" y="298" width="10" height="13" rx="4" fill="${i.dark}"/>`,
})
const tote = (i: Ink): Drawing => ({
  body: both(line('M236 200Q242 70 212 66', i.seam, 10)) + both(line('M236 200Q242 70 212 66', i.base, 7.4)) + line('M188 66Q200 62 212 66', i.base, 7.4)
    + `<path d="M84 190Q200 214 316 190Q200 176 84 190Z" fill="${blend(i.base, -0.5)}"/>`
    + panel('M82 190Q140 212 200 205T318 190Q326 290 340 372Q344 408 310 412Q200 424 90 412Q56 408 60 372Q74 290 82 190Z', i, {
      folds: fold('M120 210Q140 300 108 404', 14, 0.22) + shine('M156 214Q170 300 150 404', 16, 0.14) + fold('M282 208Q256 300 292 404', 14, 0.22) + fold('M170 330Q210 350 250 326', 9, 0.16),
    })
    + stitch('M84 200Q142 222 200 215T318 200', i.seam) + both(stitch('M228 208H246V236H228Z', i.seam)),
})
const clutch = (i: Ink): Drawing => ({
  body: panel('M62 200H338Q346 200 346 210V330Q346 342 334 342H66Q54 342 54 330V210Q54 200 62 200Z', i, { folds: shine('M80 226Q200 206 320 230', 14, 0.2) + fold('M70 326H330', 12, 0.2) })
    + panel('M56 200H344L206 288Q200 292 194 288Z', i, { fill: blend(i.base, 0.07), folds: shine('M100 206Q180 214 240 208', 10, 0.22) })
    + `<rect x="188" y="272" width="24" height="24" rx="12" fill="${GOLD}" stroke="#8d6f35"/>`,
})

// ── Accessories ───────────────────────────────────────────────────────────

const scarf = (i: Ink): Drawing => {
  const fringe = (x: number, y: number) =>
    Array.from({ length: 11 }, (_, k) => line(`M${x + k * 8.6} ${y}l${k % 2 ? 2 : -2} 24`, i.base, 3)).join('')
  const folds = (x: number) => fold(`M${x} 110Q${x + 8} 260 ${x - 2} 420`, 11, 0.18) + shine(`M${x - 26} 120Q${x - 20} 260 ${x - 28} 420`, 9, 0.16)
  return {
    body: fringe(208, 418)
      + panel('M168 84Q212 62 262 80Q290 92 292 130L298 420H204L200 130Z', i, { cloth: 'boucle', folds: folds(262) })
      + fringe(106, 386)
      + panel('M106 132Q108 88 168 76Q214 68 240 82Q206 96 202 140L198 388H102Z', i, { cloth: 'boucle', folds: folds(164) + fold('M120 130Q150 96 214 88', 9, 0.2) }),
  }
}
const ring = (i: Ink): Drawing => ({
  body: `<ellipse cx="200" cy="292" rx="92" ry="104" fill="none" stroke="${i.dark}" stroke-width="27"/><ellipse cx="200" cy="290" rx="92" ry="104" fill="none" stroke="${i.base}" stroke-width="22"/>`
    + line('M116 330Q100 260 138 214', '#fff', 5, 'opacity=".6"') + line('M284 330Q296 270 272 226', '#fff', 3, 'opacity=".35"')
    + panel('M142 172Q200 140 258 172Q266 200 246 218Q200 234 154 218Q134 200 142 172Z', i, { fill: i.light, folds: shine('M156 184Q190 164 226 170', 9, 0.6) + fold('M160 214Q200 226 242 210', 8, 0.24) }),
})
const belt = (i: Ink): Drawing => ({
  body: `<ellipse cx="206" cy="250" rx="126" ry="112" fill="none" stroke="${i.seam}" stroke-width="37"/><ellipse cx="206" cy="250" rx="126" ry="112" fill="none" stroke="${i.dark}" stroke-width="34"/>`
    + `<ellipse cx="206" cy="246" rx="126" ry="112" fill="none" stroke="${i.base}" stroke-width="29"/><ellipse cx="206" cy="246" rx="116" ry="102" fill="none" stroke="${i.seam}" stroke-width="1" stroke-dasharray="4 3"/><ellipse cx="206" cy="246" rx="136" ry="122" fill="none" stroke="${i.seam}" stroke-width="1" stroke-dasharray="4 3"/>`
    + panel('M178 338Q250 352 330 318L342 332Q340 344 332 350Q250 382 178 372Z', i, { folds: shine('M190 350Q260 360 326 332', 6, 0.2) })
    + [258, 280, 302].map((x, k) => dot(x, 354 - k * 5, 2.6, blend(i.base, -0.6))).join('')
    + `<rect x="160" y="326" width="44" height="58" rx="7" fill="none" stroke="#8d6f35" stroke-width="9"/><rect x="160" y="326" width="44" height="58" rx="7" fill="none" stroke="${GOLD}" stroke-width="6.5"/>` + line('M162 355H214', GOLD, 5),
})
const sunglasses = (i: Ink): Drawing => {
  const lens = 'M214 214Q262 196 330 208Q344 214 340 244Q334 300 290 304Q236 306 222 266Q214 240 214 214Z'
  return {
    body: both(line('M334 218Q352 180 340 150Q334 138 322 146', i.seam, 11) + line('M334 218Q352 180 340 150Q334 138 322 146', i.base, 8))
      + line('M188 226Q200 214 212 226', i.base, 10)
      + both(`<path d="${lens}" fill="#262A30" stroke="${i.dark}" stroke-width="15" stroke-linejoin="round"/><path d="${lens}" fill="url(#glass)" stroke="${i.base}" stroke-width="12" stroke-linejoin="round"/>` + line('M222 208Q270 196 326 206', i.light, 2.4, 'opacity=".7"') + line('M330 214Q336 222 334 238', '#B98147', 4, 'opacity=".7"')),
  }
}

// ── The catalogue's drawings ──────────────────────────────────────────────

const DRAW: Record<string, [draw: (i: Ink) => Drawing, cloth?: Exclude<Cloth, 'plain'>]> = {
  'Silk Charmeuse Blouse': [blouse], 'Fine-Gauge Merino Crew': [knitCrew, 'knit'], 'Poplin Oversized Shirt': [bigShirt],
  'Ribbed Cashmere Tank': [tank, 'rib'], 'Striped Breton Tee': [breton, 'stripe'], 'Draped Jersey Turtleneck': [turtleneck],
  'Wide-Leg Wool Trouser': [wideLeg, 'twill'], 'Straight Selvedge Denim': [denim, 'twill'], 'Pleated Midi Skirt': [midiSkirt],
  'Tailored Cigarette Pant': [cigarette, 'twill'], 'Linen Drawstring Trouser': [drawstring, 'linen'],
  'Bias-Cut Slip Dress': [slip], 'Poplin Shirt Dress': [shirtDress], 'Knitted Column Dress': [columnDress, 'rib'],
  'Double-Breasted Wool Coat': [woolCoat, 'twill'], 'Relaxed Trench': [trench, 'twill'], 'Cropped Leather Jacket': [leather], 'Boiled Wool Cardigan': [cardigan, 'boucle'],
  'Leather Loafer': [loafer], 'Sculpted Heel Pump': [pump], 'Minimal Leather Sneaker': [sneaker], 'Ankle Boot': [ankleBoot],
  'Structured Top-Handle': [topHandle, 'twill'], 'Soft Leather Tote': [tote], 'Evening Clutch': [clutch],
  'Cashmere Scarf': [scarf, 'boucle'], 'Gold Signet Ring': [ring], 'Leather Belt': [belt], 'Oversized Sunglasses': [sunglasses],
}

/** A product's picture as a data URI, and where to measure it. */
export function garmentImage(name: string, color: string): { image: string; marks?: Marks } {
  const entry = DRAW[name]
  if (!entry) throw new Error(`No drawing for "${name}"`)
  const [draw, cloth] = entry
  const ink = inkFor(color)
  clip = 0
  const { body, marks } = draw(ink)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="800" height="1000"><defs>
    <linearGradient id="lit"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".22" stop-color="#000" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity=".12"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1C2026"/><stop offset="1" stop-color="#6B6258"/></linearGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="ground" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="7" stdDeviation="7" flood-color="#10151c" flood-opacity=".2"/></filter>
    ${cloth ? PATTERNS[cloth](ink) : ''}</defs><g filter="url(#ground)">${body}</g></svg>`
  return { image: `data:image/svg+xml,${encodeURIComponent(svg.replace(/\s*\n\s*/g, ''))}`, marks }
}
