import type { GarmentSpec, Part } from '@/data/garments'
import { tagGroupsFor } from '@/data/tags'
import { BODY, isLength } from '@/lib/fit'
import type { Formality, Occasion, Season, Slot } from '@/types'

/**
 * A product while a brand is filling it in, and the rules it has to pass.
 *
 * Numbers stay as typed until they are used, so a half-written "48," is not
 * lost. Widths are entered flat, across the garment, and doubled here: asking
 * for one kind of number is the only way to know which kind we were given.
 */

export type ProductStatus = 'draft' | 'review' | 'returned' | 'live'
export type LengthUnit = 'cm' | 'in'

export interface SizeRow {
  size: string
  stock: string
  /** As measured: widths flat, lengths end to end. */
  parts: Partial<Record<Part, string>>
}

export interface Photo {
  src: string
  /** Something about it that will look poor in the shop. */
  warn: string | null
}

export interface Draft {
  id: string
  brandId: string
  name: string
  slot: Slot
  price: string
  color: string
  colorName: string
  material: string
  description: string
  occasions: Occasion[]
  seasons: Season[]
  formality: Formality
  /** Ids from data/tags.ts. */
  tags: string[]
  /** The first is the one shoppers see on cards. */
  photos: Photo[]
  rows: SizeRow[]
  /** The brand has no measurements; the product sells without size advice. */
  unmeasured: boolean
  unit: LengthUnit
  /** Which of the optional parts this piece has. */
  extras: Part[]
  /** The body one of the sizes was designed for. */
  madeFor: { size: string; parts: Partial<Record<Part, string>> }
  stretch: number
  hem: boolean
  drawstring: boolean
  status: ProductStatus
  /** What the AIStylo team asked to be changed. */
  note: string
  updatedAt: string
  updatedBy: string
}

/** What is measured on each kind of piece. Others get no size advice. */
export const MEASURED: Partial<Record<Slot, { always: Part[]; maybe: Part[] }>> = {
  top:       { always: ['chest'], maybe: ['sleeve'] },
  outerwear: { always: ['chest'], maybe: ['sleeve'] },
  dress:     { always: ['chest'], maybe: ['waist', 'hips', 'sleeve'] },
  bottom:    { always: ['waist', 'hips'], maybe: ['inseam'] },
}

const ORDER: Part[] = ['chest', 'waist', 'hips', 'sleeve', 'inseam']

export const partsOf = (d: Pick<Draft, 'slot' | 'extras'>): Part[] => {
  const m = MEASURED[d.slot]
  return m ? ORDER.filter((p) => m.always.includes(p) || (m.maybe.includes(p) && d.extras.includes(p))) : []
}

export const PART_LABEL: Record<Part, string> = { chest: 'Chest', waist: 'Waist', hips: 'Hips', sleeve: 'Sleeve', inseam: 'Inside leg' }

/** A typed number; null when empty, NaN when it is not a number. Accepts "48,5". */
export const num = (s: string | undefined): number | null => {
  const t = (s ?? '').trim().replace(',', '.')
  if (!t) return null
  return /^\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : NaN
}

const cm = (n: number, unit: LengthUnit) => (unit === 'in' ? n * 2.54 : n)
const usable = (n: number | null): n is number => n !== null && !Number.isNaN(n) && n > 0

/** The garment's real measurement in cm: right round it for widths. */
function garmentCm(d: Draft, row: SizeRow, part: Part): number | null {
  const n = num(row.parts[part])
  return usable(n) ? cm(n, d.unit) * (isLength(part) ? 1 : 2) : null
}
function bodyCm(d: Draft, part: Part): number | null {
  const n = num(d.madeFor.parts[part])
  return usable(n) ? cm(n, d.unit) : null
}

export interface Issue {
  /** Id of the field to look at. */
  field: string
  text: string
  /** 'fix' stops the product being sent; 'look' only asks for a second look. */
  level: 'fix' | 'look'
  /** Simply not filled in yet, so not worth mentioning until they try to send it. */
  empty?: boolean
}

export const cellId = (row: number, what: Part | 'stock' | 'size') => `cell-${row}-${what}`

export function check(d: Draft): Issue[] {
  const out: Issue[] = []
  const need = (ok: unknown, field: string, text: string) => { if (!ok) out.push({ field, text, level: 'fix', empty: true }) }
  const fix = (field: string, text: string) => out.push({ field, text, level: 'fix' })
  const look = (field: string, text: string) => out.push({ field, text, level: 'look' })

  need(d.photos.length, 'photos', 'Add a main photo.')
  need(d.brandId, 'brand', 'Choose a brand.')
  need(d.name.trim(), 'name', 'Give the product a name.')
  const price = num(d.price)
  if (price === null) need(false, 'price', 'Enter a price.')
  else if (!usable(price)) fix('price', 'Enter the price as a number above zero.')
  need(d.colorName.trim(), 'colorName', 'Name the colour.')
  need(d.color, 'color', 'Pick the closest colour.')
  need(d.description.trim(), 'description', 'Describe the product.')
  need(d.occasions.length, 'occasions', 'Choose at least one occasion.')
  need(d.seasons.length, 'seasons', 'Choose at least one season.')

  for (const g of tagGroupsFor(d.slot)) {
    need(!g.required || g.tags.some((t) => d.tags.includes(t.id)), `tags-${g.id}`, 'Choose at least one.')
  }
  // Tags that argue with another answer. Sometimes right, so only a question.
  const has = (t: string) => d.tags.includes(t)
  if (has('beach holiday') && d.seasons.length && !d.seasons.includes('summer')) look('tags-events', 'For a beach holiday, but not for summer. Is that right?')
  else if (has('gala') && d.formality < 4) look('tags-events', 'For a gala, but the dress code isn’t smart or formal. Is that right?')
  if ((has('fitted') || has('slim')) && (has('oversized') || has('relaxed'))) look('tags-cut', 'Both close and loose. Is that right?')
  if (has('warm') && d.seasons.length === 1 && d.seasons[0] === 'summer') look('tags-practical', 'Warm, but only for summer. Is that right?')

  // Sizes and stock
  need(d.rows.length, 'sizes', 'Add at least one size.')
  d.rows.forEach((r, i) => {
    const name = r.size.trim()
    need(name, cellId(i, 'size'), 'Name this size.')
    if (name && d.rows.some((x, j) => j < i && x.size.trim().toLowerCase() === name.toLowerCase())) fix(cellId(i, 'size'), `${name} is listed twice.`)
    const stock = num(r.stock)
    if (stock === null) need(false, cellId(i, 'stock'), `Enter the stock for ${name || 'this size'}; 0 is fine.`)
    else if (!Number.isInteger(stock)) fix(cellId(i, 'stock'), 'Stock is a whole number.')
  })

  const parts = partsOf(d)
  if (!parts.length || d.unmeasured) return out

  // The body it was made for
  need(d.rows.some((r) => r.size === d.madeFor.size), 'madeFor', 'Choose which size the body measurements are for.')
  for (const p of parts) {
    const label = PART_LABEL[p]
    const typed = num(d.madeFor.parts[p])
    const body = bodyCm(d, p)
    const { min, max } = BODY[p]
    const field = `body-${p}`
    if (typed === null) need(false, field, `Enter the ${p === 'sleeve' ? 'arm length' : label.toLowerCase()} of the body it’s made for.`)
    else if (body === null) fix(field, `${label} must be a number.`)
    else if (body < min || body > max) {
      const wrongUnit = d.unit === 'cm' ? typed * 2.54 >= min && typed * 2.54 <= max : typed >= min && typed <= max
      fix(field, wrongUnit ? `That looks like ${d.unit === 'cm' ? 'inches' : 'centimetres'}. Check the unit above.`
        : `${label} of a body should be ${show(min, d.unit)} to ${show(max, d.unit)}, measured ${isLength(p) ? 'end to end' : 'all the way round'}.`)
    }
  }

  // The garment
  for (const p of parts) {
    const label = PART_LABEL[p]
    const body = bodyCm(d, p)
    const plausibleBody = body !== null && body >= BODY[p].min && body <= BODY[p].max
    let before: { size: string; cm: number } | null = null
    d.rows.forEach((r, i) => {
      const field = cellId(i, p)
      const typed = num(r.parts[p])
      const here = garmentCm(d, r, p)
      if (typed === null) return need(false, field, `Enter the ${label.toLowerCase()} for ${r.size || 'this size'}.`)
      if (here === null) return fix(field, `${label} must be a number.`)

      const [low, high] = isLength(p) ? [25, 105] : [44, 230]
      if (here < low) {
        const inInches = d.unit === 'cm' && here * 2.54 >= low
        return fix(field, inInches ? 'Too small for centimetres. Are these inches?' : `${label} is too small to be right.`)
      }
      if (here > high) {
        return fix(field, d.unit === 'in' && here / 2.54 <= high ? 'Too large for inches. Are these centimetres?'
          : isLength(p) ? `${label} is too long to be right.` : 'Too wide. Enter the flat width, not all the way round.')
      }

      if (before) {
        const step = here - before.cm
        if (step < 0 && !isLength(p)) return fix(field, `Smaller than ${before.size}. Each size should be wider than the one before.`)
        if (step < 0) look(field, `Shorter than ${before.size}. Is that right?`)
        else if (step === 0 && !isLength(p)) look(field, `The same as ${before.size}. Is that right?`)
        else if (step > (isLength(p) ? 6 : 14)) look(field, `A big jump from ${before.size}. Is that right?`)
      }
      before = { size: r.size, cm: here }

      if (r.size === d.madeFor.size && plausibleBody && !isLength(p)) {
        const room = here - body
        if (room > 50) fix(field, `${show(room, d.unit)} wider than the body. Enter the flat width, not all the way round.`)
        else if (here * (1 + d.stretch) < body - 0.5) {
          fix(field, `Smaller than the body it’s made for${d.stretch ? ', even when stretched' : ''}. Check both numbers${d.stretch ? '' : ', or set the stretch'}.`)
        }
      }
    })
  }
  return out
}

const show = (n: number, unit: LengthUnit) => (unit === 'in' ? `${Math.round(n / 2.54)} in` : `${Math.round(n)} cm`)

/**
 * The measurements the fit check works from, or null until they are complete
 * and pass every check.
 */
export function toSpec(d: Draft): GarmentSpec | null {
  const parts = partsOf(d)
  if (d.unmeasured || !parts.length || !d.rows.length) return null
  const blocking = check(d).some((i) => i.level === 'fix' && (/^(cell-\d+-(?!stock)|body-|madeFor)/.test(i.field)))
  const made = d.rows.find((r) => r.size === d.madeFor.size)
  if (blocking || !made) return null
  return {
    stretch: d.stretch || undefined,
    hem: d.hem,
    drawstring: d.drawstring && d.slot === 'bottom',
    parts: Object.fromEntries(parts.map((p) => [p, {
      cm: d.rows.map((r) => garmentCm(d, r, p)!),
      // How much larger than the body it is meant to be, from the size they gave us.
      room: garmentCm(d, made, p)! - bodyCm(d, p)!,
    }])),
  }
}
