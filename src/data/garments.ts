import type { SizeLabel } from '@/types'

/**
 * Finished garment measurements, per product and size, in cm.
 *
 * SAMPLE DATA. These figures are invented for the demo and do not describe
 * real clothes; pages that use them say so while SAMPLE_MEASUREMENTS is true.
 * A brand's own spec sheet replaces them: one number per size per part.
 */
export const SAMPLE_MEASUREMENTS = true

/** The sizes every garment is made in; each `cm` array follows this order. */
export const GARMENT_SIZES: SizeLabel[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL']

export type Part = 'chest' | 'waist' | 'hips' | 'sleeve' | 'inseam'

/** A straight measuring line on the picture, x1 y1 x2 y2, in a 400 × 500 box. */
export type Mark = [number, number, number, number]
export type Marks = Partial<Record<Part, Mark>>

export interface PartSpec {
  /** Measurement of the garment itself at each size. */
  cm: number[]
  /** How much larger than the body it is meant to be; negative for stretch or a cropped leg. */
  room: number
}

export interface GarmentSpec {
  parts: Partial<Record<Part, PartSpec>>
  /** How far the cloth stretches in comfort: 0.1 is 10%. */
  stretch?: number
  /** True when a tailor can shorten sleeves and hems. */
  hem?: boolean
  /** The waist pulls in, so extra width there is not a fault. */
  drawstring?: boolean
}

/** Body the size M is drafted for, and the step to each other size. */
const BLOCK: Record<Part, { m: number; steps: number[] }> = {
  chest:  { m: 95,  steps: [-12, -6, 0, 7, 15, 24] },
  waist:  { m: 77,  steps: [-12, -6, 0, 7, 16, 26] },
  hips:   { m: 101, steps: [-12, -6, 0, 7, 16, 26] },
  sleeve: { m: 60,  steps: [-2, -1, 0, 1, 2, 3] },
  inseam: { m: 78,  steps: [-1, -1, 0, 0, 1, 1] },
}

/** Bodies to try a garment on: one per size, plus short and long proportions. */
export const SAMPLE_BODIES: { name: string; cm: Record<Part, number> }[] = [
  ...GARMENT_SIZES.map((size, i) => ({
    name: `Usually ${size}`,
    cm: Object.fromEntries((Object.keys(BLOCK) as Part[]).map((p) => [p, BLOCK[p].m + BLOCK[p].steps[i]])) as Record<Part, number>,
  })),
  { name: 'Usually S, petite', cm: { chest: 89, waist: 71, hips: 95, sleeve: 54, inseam: 70 } },
  { name: 'Usually M, tall', cm: { chest: 95, waist: 77, hips: 101, sleeve: 66, inseam: 86 } },
]

/** `off` is how far the finished piece strays from its design: -3 runs small. */
const part = (p: Part, room: number, off = 0): PartSpec => ({
  room,
  cm: BLOCK[p].steps.map((s) => BLOCK[p].m + s + room + off),
})

const garments: Record<string, GarmentSpec> = {
  // Tops
  'maison-verre-silk-charmeuse-blouse': { hem: true, parts: { chest: part('chest', 10), sleeve: part('sleeve', 1) } },
  'atelier-nord-fine-gauge-merino-crew': { stretch: 0.12, parts: { chest: part('chest', 4), sleeve: part('sleeve', 0) } },
  'studio-lin-poplin-oversized-shirt': { hem: true, parts: { chest: part('chest', 22), sleeve: part('sleeve', 2) } },
  'maison-verre-ribbed-cashmere-tank': { stretch: 0.2, parts: { chest: part('chest', -6) } },
  'c-te-atelier-striped-breton-tee': { stretch: 0.05, parts: { chest: part('chest', 8, -4), sleeve: part('sleeve', 0) } },
  'atelier-nord-draped-jersey-turtleneck': { stretch: 0.2, parts: { chest: part('chest', 0), sleeve: part('sleeve', 1) } },

  // Bottoms
  'atelier-nord-wide-leg-wool-trouser': { hem: true, parts: { waist: part('waist', 1), hips: part('hips', 10), inseam: part('inseam', 3) } },
  'c-te-atelier-straight-selvedge-denim': { hem: true, parts: { waist: part('waist', 1, -3), hips: part('hips', 5, -1), inseam: part('inseam', 2) } },
  'maison-verre-pleated-midi-skirt': { parts: { waist: part('waist', 1), hips: part('hips', 16) } },
  'studio-lin-tailored-cigarette-pant': { stretch: 0.04, hem: true, parts: { waist: part('waist', 1), hips: part('hips', 3), inseam: part('inseam', -6) } },
  'c-te-atelier-linen-drawstring-trouser': { drawstring: true, hem: true, parts: { waist: part('waist', 8), hips: part('hips', 12), inseam: part('inseam', 0) } },

  // Dresses
  'maison-verre-bias-cut-slip-dress': { parts: { chest: part('chest', 4), hips: part('hips', 4) } },
  'studio-lin-poplin-shirt-dress': { hem: true, parts: { chest: part('chest', 14), hips: part('hips', 14), sleeve: part('sleeve', 1) } },
  'atelier-nord-knitted-column-dress': { stretch: 0.15, parts: { chest: part('chest', 0), waist: part('waist', 4), hips: part('hips', 0), sleeve: part('sleeve', 0) } },

  // Outerwear
  'atelier-nord-double-breasted-wool-coat': { hem: true, parts: { chest: part('chest', 14), sleeve: part('sleeve', 2) } },
  'studio-lin-relaxed-trench': { hem: true, parts: { chest: part('chest', 22), sleeve: part('sleeve', 2) } },
  'c-te-atelier-cropped-leather-jacket': { parts: { chest: part('chest', 9, -4), sleeve: part('sleeve', 1) } },
  'maison-verre-boiled-wool-cardigan': { stretch: 0.05, parts: { chest: part('chest', 16), sleeve: part('sleeve', 1) } },
}

/** Measurements for a product, or undefined when the brand has not given any. */
export const garmentSpec = (productId: string): GarmentSpec | undefined => garments[productId]
