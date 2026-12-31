import { GARMENT_SIZES, garmentSpec, type GarmentSpec, type Part } from '@/data/garments'
import type { FitPreference, Product, SizeLabel, Slot, StyleProfile, Units } from '@/types'

/**
 * Fit check.
 *
 * Compares the garment's own measurements with the shopper's body, part by
 * part and size by size. Plain arithmetic on purpose: the same body and
 * garment always give the same answer, and every answer can be explained.
 * It is allowed to conclude that no size fits.
 */

export const toCm = (v: number, units: Units) => (units === 'imperial' ? v * 2.54 : v)

/** A garment measurement in the shopper's units. */
export const measured = (cm: number, units: Units) =>
  units === 'imperial' ? `${Math.round((cm / 2.54) * 2) / 2} in` : `${Math.round(cm)} cm`

export interface PartCheck {
  part: Part
  /** 'bad' rules the size out; 'note' is wearable but worth knowing. */
  tone: 'good' | 'note' | 'bad'
  text: string
  /** The same in a word or two, for labels on the garment. */
  short: string
  /** Distance in cm from how the piece should sit. */
  off: number
}

export interface SizeFit<S extends string = SizeLabel> {
  size: S
  fits: boolean
  checks: PartCheck[]
}

export interface FitResult<S extends string = SizeLabel> {
  sizes: SizeFit<S>[]
  /** The size to buy, or null when none of them fit. */
  best: S | null
  /** The least wrong size; the same as `best` when there is one. */
  closest: S
  /** Parts of the garment we could not compare, for want of a measurement. */
  unchecked: Part[]
}

/** Which profile field each part is compared with, and its believable range in cm. */
export const BODY: Record<Part, { field: 'chest' | 'waist' | 'hips' | 'arm' | 'inseam'; min: number; max: number }> = {
  chest:  { field: 'chest',  min: 60, max: 180 },
  waist:  { field: 'waist',  min: 45, max: 180 },
  hips:   { field: 'hips',   min: 60, max: 190 },
  sleeve: { field: 'arm',    min: 40, max: 85 },
  inseam: { field: 'inseam', min: 50, max: 110 },
}

/** The shopper's measurement in cm. Half-typed or impossible numbers count as missing. */
export function bodyCm(profile: StyleProfile, part: Part): number | null {
  const { field, min, max } = BODY[part]
  const v = profile[field]
  if (!v) return null
  const cm = toCm(v, profile.units)
  return cm >= min && cm <= max ? cm : null
}

/** Extra room wanted, in cm, on top of what the design intends. */
const PREFERENCE: Record<FitPreference, number> = { fitted: -4, true: 0, relaxed: 5, oversized: 10 }

/** Within this many cm of the intended room, a width sits as designed. */
const WIDTH_TOLERANCE = 4

const length = (cm: number, units: Units) =>
  units === 'imperial'
    ? `${Math.max(0.5, Math.round((cm / 2.54) * 2) / 2)} in`
    : `${Math.max(1, Math.round(cm))} cm`

function checkWidth(
  part: Part, garment: number, body: number, spec: GarmentSpec, slot: Slot, profile: StyleProfile,
): PartCheck {
  const { units, fit = 'true' } = profile
  // Trousers hang from the waist: a looser fit must not make them fall down.
  const hangs = part === 'waist' && slot === 'bottom'
  const target = spec.parts[part]!.room + (hangs ? 0 : PREFERENCE[fit])
  const off = garment - body - target

  // Woven cloth needs a little air to move in, and coats go over other layers.
  const air = spec.stretch || part === 'waist' ? 0 : part === 'chest' && slot === 'outerwear' ? 6 : 2
  const short = body + air - garment * (1 + (spec.stretch ?? 0))
  if (short > 0.5) return { part, tone: 'bad', off: -short, text: `about ${length(short, units)} too tight`, short: `${length(short, units)} tight` }

  if (off > WIDTH_TOLERANCE && hangs && spec.drawstring) {
    return { part, tone: 'good', off: 0, text: 'pulls in with the drawstring', short: 'good' }
  }
  // 9 cm covers the widest step between trouser sizes, so nobody falls between two.
  if (off > (hangs ? 9 : 14)) return { part, tone: 'bad', off, text: `about ${length(off, units)} too loose`, short: `${length(off, units)} loose` }
  if (off > WIDTH_TOLERANCE) {
    const text = `loose by about ${length(off, units)}`
    return { part, tone: 'note', off, short: `${length(off, units)} loose`, text: hangs ? `${text}; wear a belt or have it taken in` : text }
  }
  if (off < -WIDTH_TOLERANCE) return { part, tone: 'note', off, short: 'close', text: `fits, but closer than ${fit === 'true' ? 'designed' : 'preferred'}` }
  return { part, tone: 'good', off, short: 'good', text: fit === 'true' || hangs ? 'sits as designed' : 'sits as preferred' }
}

function checkLength(part: Part, garment: number, body: number, spec: GarmentSpec, units: Units): PartCheck {
  const off = garment - body - spec.parts[part]!.room
  const leg = part === 'inseam'
  if (off < -2) {
    return { part, tone: off < (leg ? -5 : -4) ? 'bad' : 'note', off, text: `${length(-off, units)} too short`, short: `${length(-off, units)} short` }
  }
  if (off > 2) {
    const text = `${length(off, units)} too long`
    const short = `${length(off, units)} long`
    // Past this, taking it up would lose the shape of the piece.
    if (off > (spec.hem ? (leg ? 12 : 8) : 6)) return { part, tone: 'bad', off, text, short }
    return { part, tone: 'note', off, text: spec.hem ? `${text}; a tailor can shorten it` : text, short }
  }
  return { part, tone: 'good', off, text: 'the right length', short: 'good' }
}

export const isLength = (p: Part) => p === 'sleeve' || p === 'inseam'

/** How wrong a size is overall. Width matters more: length can often be altered. */
const penalty = (s: SizeFit<string>) =>
  s.checks.reduce((a, c) => a + Math.abs(c.off) * (isLength(c.part) ? 0.5 : 1) + (c.tone === 'bad' ? 100 : 0), 0)

/**
 * Check every size of a product against the shopper.
 *
 * Null when there is nothing to compare: no garment measurements, or no body
 * measurement for the part that decides the size.
 */
export function checkFit(profile: StyleProfile, p: Product): FitResult | null {
  const spec = garmentSpec(p.id)
  return spec ? fitSpec(profile, p.slot, spec, GARMENT_SIZES) : null
}

/** The same check for any measured garment, in whatever sizes its brand uses. */
export function fitSpec<S extends string>(profile: StyleProfile, slot: Slot, spec: GarmentSpec, names: S[]): FitResult<S> | null {
  const parts = Object.keys(spec.parts) as Part[]
  const known = parts.filter((x) => bodyCm(profile, x) !== null)
  const decisive: Part[] = slot === 'bottom' ? ['waist', 'hips'] : ['chest']
  if (!known.some((x) => decisive.includes(x))) return null

  const sizes = names.map((size, i): SizeFit<S> => {
    const checks = known.map((x) => {
      const garment = spec.parts[x]!.cm[i]
      const body = bodyCm(profile, x)!
      return isLength(x)
        ? checkLength(x, garment, body, spec, profile.units)
        : checkWidth(x, garment, body, spec, slot, profile)
    })
    return { size, checks, fits: checks.every((c) => c.tone !== 'bad') }
  })

  const closest = sizes.reduce((a, b) => (penalty(b) < penalty(a) ? b : a))
  return {
    sizes,
    best: closest.fits ? closest.size : null,
    closest: closest.size,
    unchecked: parts.filter((x) => !known.includes(x)),
  }
}

export interface PartShape {
  /** The garment on the body at this size, relative to its drawing (a size M laid flat). */
  worn: number
  /** The shopper on the same scale, when we know the measurement. */
  body?: number
  /** The garment's own measurement at this size, in cm. */
  cm: number
}
export type Shape = Partial<Record<Part, PartShape>>

/** The size every garment is drawn in. */
const DRAWN = GARMENT_SIZES.indexOf('M')

/** What a size does to each part of a garment, so a drawing can show it to scale. */
export function garmentShape(p: Product, size: string | null, profile: StyleProfile): Shape | null {
  const spec = garmentSpec(p.id)
  if (!spec) return null
  const at = GARMENT_SIZES.indexOf(size as SizeLabel)
  const i = at < 0 ? DRAWN : at
  const shape: Shape = {}
  for (const x of Object.keys(spec.parts) as Part[]) {
    const { cm } = spec.parts[x]!
    const body = bodyCm(profile, x)
    let worn = cm[i]
    if (body && !isLength(x)) {
      // Stretch cloth opens up to the body, as far as it comfortably goes.
      if (body > worn) worn = Math.min(body, worn * (1 + (spec.stretch ?? 0)))
      else if (x === 'waist' && spec.drawstring) worn = body
    }
    shape[x] = { worn: worn / cm[DRAWN], cm: cm[i], ...(body ? { body: body / cm[DRAWN] } : {}) }
  }
  return shape
}

/** True only when we checked and every size was wrong; never for "don't know". */
export function nothingFits(profile: StyleProfile | undefined, p: Product): boolean {
  const fit = profile && checkFit(profile, p)
  return Boolean(fit && !fit.best)
}

/** What the shopper would measure to have a part checked. */
export const MEASUREMENT_NAME: Record<Part, string> = {
  chest: 'chest', waist: 'waist', hips: 'hip', sleeve: 'arm length', inseam: 'inseam',
}

/** "a", "a and b", "a, b and c" */
export const listWords = (w: string[]) =>
  w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`
