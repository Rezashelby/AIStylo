import { GARMENT_SIZES } from '@/data/garments'
import { SHOES, usRange } from '@/data/us-sizes'
import { bodyCm, checkFit, listWords, toCm } from './fit'
import type { FitPreference, Product, SizeLabel, StyleProfile, Slot } from '@/types'

/**
 * Size derivation.
 *
 * Maps measurements to a garment size, adjusted for stated fit preference.
 * Bands are approximate industry ranges — real sizing is per-brand, so this
 * always returns a confidence alongside the size and says what it used.
 */

const ORDER: SizeLabel[] = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']

const toKg = (v: number, units: StyleProfile['units']) => (units === 'imperial' ? v * 0.4536 : v)

/** Upper-body bands by chest circumference in cm. */
const CHEST_BANDS: [number, SizeLabel][] = [
  [80, 'XXS'], [86, 'XS'], [92, 'S'], [98, 'M'], [106, 'L'], [114, 'XL'], [124, 'XXL'], [Infinity, '3XL'],
]

/** Lower-body bands by waist circumference in cm. */
const WAIST_BANDS: [number, SizeLabel][] = [
  [62, 'XXS'], [68, 'XS'], [74, 'S'], [80, 'M'], [88, 'L'], [98, 'XL'], [108, 'XXL'], [Infinity, '3XL'],
]

/** Fallback bands by BMI, used only when no measurements exist. */
const BMI_BANDS: [number, SizeLabel][] = [
  [17.5, 'XS'], [20, 'S'], [23.5, 'M'], [27, 'L'], [31, 'XL'], [35, 'XXL'], [Infinity, '3XL'],
]

const band = (value: number, bands: [number, SizeLabel][]): SizeLabel =>
  bands.find(([limit]) => value < limit)?.[1] ?? '3XL'

const shift = (size: SizeLabel, steps: number): SizeLabel =>
  ORDER[Math.max(0, Math.min(ORDER.length - 1, ORDER.indexOf(size) + steps))]

/** How a fit preference moves the recommended size. */
const FIT_SHIFT: Record<FitPreference, number> = {
  fitted: -1, true: 0, relaxed: 1, oversized: 2,
}

export interface SizeSuggestion {
  size: SizeLabel
  /** 'high' when derived from a direct measurement, 'low' from BMI alone. */
  confidence: 'high' | 'medium' | 'low'
  /** Plain-language account of what produced this. */
  basis: string
}

/**
 * Recommend a size for a garment slot.
 * Returns null when the profile holds nothing usable.
 */
export function suggestSize(profile: StyleProfile, slot: Slot): SizeSuggestion | null {
  const { units } = profile
  const lower = slot === 'bottom'
  const fitShift = profile.fit ? FIT_SHIFT[profile.fit] : 0

  // Direct measurement is always preferred.
  const cm = bodyCm(profile, lower ? 'waist' : 'chest')
  if (cm) {
    const base = band(cm, lower ? WAIST_BANDS : CHEST_BANDS)
    return {
      size: shift(base, fitShift),
      confidence: 'high',
      basis: `${lower ? 'waist' : 'chest'} ${Math.round(cm)}cm${profile.fit ? `, ${profile.fit} fit` : ''}`,
    }
  }

  // Hips can stand in for waist on bottoms.
  const hips = lower ? bodyCm(profile, 'hips') : null
  if (hips) {
    const base = band(hips - 8, WAIST_BANDS)
    return {
      size: shift(base, fitShift),
      confidence: 'medium',
      basis: `estimated from hips ${Math.round(hips)}cm`,
    }
  }

  // Better than a guess from height and weight, but every brand's M differs.
  // How they like things to fit is already in it.
  if (profile.usualSize) return { size: profile.usualSize, confidence: 'low', basis: 'the usual size' }

  // Height and weight give a rough BMI-based estimate — better than nothing,
  // but flagged clearly as an estimate so it is never presented as certain.
  if (profile.height && profile.weight) {
    const m = toCm(profile.height, units) / 100
    const kg = toKg(profile.weight, units)
    const bmi = kg / (m * m)
    const base = band(bmi, BMI_BANDS)
    return {
      size: shift(base, fitShift),
      confidence: 'low',
      basis: `estimated from height and weight (BMI ${bmi.toFixed(1)})`,
    }
  }

  return null
}

/**
 * Size-guide rows for a slot, built from the same bands the suggestion uses,
 * so the guide and the suggestion can never disagree. Ranges are in cm.
 */
export function sizeChart(slot: Slot): { measure: 'chest' | 'waist'; rows: { size: SizeLabel; from: number; to: number }[] } | null {
  if (!needsSize(slot) || slot === 'shoes') return null
  const lower = slot === 'bottom'
  const bands = lower ? WAIST_BANDS : CHEST_BANDS
  const rows = bands.flatMap(([to, size], i) => {
    const from = i ? bands[i - 1][0] : to - 6
    return GARMENT_SIZES.includes(size) ? [{ size, from, to: Number.isFinite(to) ? to : from + 10 }] : []
  })
  return { measure: lower ? 'waist' : 'chest', rows }
}

// ── What a product is sold in ────────────────────────────────────────────

const EU_SHOES = [36, 37, 38, 39, 40, 41, 42]

/**
 * Which system a shopper's shoe size is in. The number says so by itself: US
 * and Canadian sizes stop well below 20, EU ones start well above it. Not tied
 * to cm or inches, because Canadians often use cm and US shoe sizes.
 */
export const shoeSystem = (profile: StyleProfile): 'US' | 'EU' => ((profile.shoeSize ?? 0) >= 20 ? 'EU' : 'US')

/** A suggestion for a specific product: a garment size or a shoe size. */
export type ProductSize = Omit<SizeSuggestion, 'size'> & { size: string }

/** Bags and accessories are one size. */
export const needsSize = (slot: Slot) => slot !== 'bag' && slot !== 'accessory'

/**
 * The sizes a product is offered in, as the labels stored on a cart line.
 * Shoes come in US/Canada sizes unless the shopper gave an EU one; null means one size.
 */
export function sizeOptions(slot: Slot, shoes: 'US' | 'EU' = 'US'): string[] | null {
  if (!needsSize(slot)) return null
  if (slot === 'shoes') {
    return shoes === 'US' ? SHOES.map((s) => `US ${s.us}`) : EU_SHOES.map((n) => `EU ${n}`)
  }
  return GARMENT_SIZES
}

/**
 * The size to suggest for one product, or null when the profile cannot say.
 * The one place this is decided: product pages, looks and the bag all use it.
 *
 * The garment's own measurements win when we have them. If they show that no
 * size fits, this says nothing rather than falling back to a generic guess.
 */
export function suggestFor(profile: StyleProfile, p: Product): ProductSize | null {
  if (!needsSize(p.slot)) return null
  if (p.slot === 'shoes') {
    const s = shoeSize(profile)
    return s ? { size: s, confidence: 'high', basis: 'the shoe size given' } : null
  }
  const fit = checkFit(profile, p)
  if (!fit) return suggestSize(profile, p.slot)
  if (!fit.best) return null
  return {
    size: fit.best,
    confidence: fit.unchecked.length ? 'medium' : 'high',
    basis: `this piece's ${listWords(fit.sizes[0].checks.map((c) => c.part))} measurements`,
  }
}

/** Shoe size passthrough — no derivation is honest here. */
export function shoeSize(profile: StyleProfile): string | null {
  if (!profile.shoeSize) return null
  return `${shoeSystem(profile)} ${profile.shoeSize}`
}

/** True when the profile carries enough to size confidently. */
export function hasSizing(p: StyleProfile): boolean {
  return Boolean(p.chest || p.waist || p.hips || p.usualSize || (p.height && p.weight))
}

/** Letter sizes to choose a usual size from, with the US and Canadian numbers. */
export const USUAL_SIZES = sizeChart('top')!.rows.map(({ size, from, to }) => {
  const us = usRange('chest', from, to)
  return { value: size, label: us ? `${size} (US/Canada ${us})` : size }
})

// ── Is it still right? ───────────────────────────────────────────────────

/** What changes when a body does. Height, arms and feet stay as they are. */
export const CHANGES = ['chest', 'waist', 'hips', 'weight', 'usualSize'] as const
const SIZING: (keyof StyleProfile)[] = [...CHANGES, 'height', 'inseam', 'arm', 'shoeSize']

/** Whether a change to the profile says something new about the body. Changing units does not. */
export const resizes = (patch: Partial<StyleProfile>) => !('units' in patch) && SIZING.some((f) => f in patch)

const MONTH = 30.4 * 24 * 60 * 60 * 1000
const since = (iso: string | undefined) => (iso ? Date.now() - Date.parse(iso) : Infinity)

/**
 * Whether to ask if the measurements are still right: after six months, and
 * two weeks after being told "later". Never on a guess about the person.
 */
export function sizesMayBeOld(p: StyleProfile): boolean {
  return CHANGES.some((f) => p[f]) && !(since(p.sizedAt ?? p.updatedAt) < 6 * MONTH) && !(since(p.sizeAskedAt) < MONTH / 2)
}

/** Rough completeness, for the profile UI's progress meter. */
export function completeness(p: StyleProfile): number {
  const fields: (keyof StyleProfile)[] = [
    'height', 'weight', 'chest', 'waist', 'hips', 'shoeSize', 'fit', 'bodyShape', 'budgetPerItem',
  ]
  const filled = fields.filter((f) => p[f] !== undefined && p[f] !== null).length
  return Math.round((filled / fields.length) * 100)
}
